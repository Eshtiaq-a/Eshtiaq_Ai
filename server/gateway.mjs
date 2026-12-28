/**
 * Production-ready, zero-dependency Node 22+ HTTP Edge/API Reference Gateway.
 * Standalone process (never interferes with Vite dev/build).
 *
 * Features:
 * - Round-robin & health-checked upstream load balancer with per-upstream 3-state circuit breakers
 * - Per-IP sliding-window rate limiting (429 + Retry-After + X-RateLimit-* headers)
 * - Strict SQLi / PostgREST filter injection inspection & JSON schema validation
 * - Hardened __Host- security cookie builder
 * - Strict security headers on all responses
 * - W3C Trace Context (traceparent) OpenTelemetry propagation & structured JSON stdout logging
 * - Health diagnostics endpoint: GET /api/health
 */

import http from "node:http";
import crypto from "node:crypto";
import { pathToFileURL } from "node:url";

const SERVICE_NAME = "eshtiaq-portfolio-gateway";
const START_TIME_MS = Date.now();
const MAX_BODY_BYTES = 64 * 1024; // 64 KiB

const SENSITIVE_KEY_PATTERN =
  /password|secret|token|authorization|cookie|apikey|api_key|jwt/i;
const EMAIL_PATTERN =
  /\b([a-zA-Z0-9._%+-]{1,64})@([a-zA-Z0-9.-]+\.[a-zA-Z]{2,})\b/g;

const TRACEPARENT_PATTERN =
  /^([0-9a-f]{2})-([0-9a-f]{32})-([0-9a-f]{16})-([0-9a-f]{2})$/i;

const SQLI_PATTERNS = [
  /(?:['"`]\s*(?:or|and)\s+(?:['"`]?\w+['"`]?\s*=\s*['"`]?\w+['"`]?|true|false|1\b))/i,
  /\b(?:or|and)\s+1\s*=\s*1\b/i,
  /\bunion\s+(?:all\s+)?select\b/i,
  /\/\*[\s\S]*?\*\//,
  /(?:^|[\s'";)])--(?:\s|$)/,
  /;\s*(?:drop|delete|update|insert|alter|truncate|create|grant|revoke|exec|execute|declare|shutdown)\b/i,
  /\b(?:pg_sleep|sleep|benchmark|waitfor\s+delay|pg_terminate_backend)\s*\(?/i,
  /\b(?:information_schema|pg_catalog|pg_tables|sqlite_master|xp_cmdshell)\b/i,
  /(?:^|[,(])(?:or|and)\s*=\s*\(/i,
  /,\s*(?:or|and)\s*\(/i,
  /\.(?:eq|neq|gt|gte|lt|lte|like|ilike|is|in|cs|cd|ov|fts|plfts|phfts|wfts|not)\.(?:[a-z0-9_*({'"-])/i,
];

const ALLOWED_SOURCE_TYPES = new Set([
  "project",
  "linkedin_post",
  "credential",
  "achievement",
  "publication",
]);
const ALLOWED_CATEGORIES = new Set([
  "project",
  "credential",
  "achievement",
  "publication",
]);

// ---------------------------------------------------------------------------
// Observability: Structured JSON logging & W3C Trace Context
// ---------------------------------------------------------------------------

export function redactForLog(value, depth = 0) {
  if (depth > 6) return "[TRUNCATED]";
  if (value === null || value === undefined) return value;
  if (typeof value === "string") {
    return value.replace(EMAIL_PATTERN, (_m, local, domain) => {
      const vis = local.length <= 2 ? local.slice(0, 1) : local.slice(0, 2);
      return `${vis}***@${domain}`;
    });
  }
  if (typeof value === "number" || typeof value === "boolean") return value;
  if (Array.isArray(value)) {
    return value.slice(0, 30).map((item) => redactForLog(item, depth + 1));
  }
  if (typeof value === "object") {
    const out = {};
    for (const [k, v] of Object.entries(value)) {
      out[k] = SENSITIVE_KEY_PATTERN.test(k) ? "[REDACTED]" : redactForLog(v, depth + 1);
    }
    return out;
  }
  return String(value);
}

export function logJson(level, event, meta = {}) {
  const { traceId, spanId, durationMs, ...rest } = meta;
  const entry = {
    timestamp: new Date().toISOString(),
    level,
    service: SERVICE_NAME,
    event,
    ...(traceId ? { traceId } : {}),
    ...(spanId ? { spanId } : {}),
    ...(typeof durationMs === "number"
      ? { durationMs: Math.round(durationMs * 100) / 100 }
      : {}),
    ...(Object.keys(rest).length > 0 ? { context: redactForLog(rest) } : {}),
  };
  process.stdout.write(`${JSON.stringify(entry)}\n`);
}

export function createTraceContext(incomingHeader) {
  const spanId = crypto.randomBytes(8).toString("hex");
  if (typeof incomingHeader === "string") {
    const match = TRACEPARENT_PATTERN.exec(incomingHeader.trim());
    if (match && match[1] !== "ff" && !/^0+$/.test(match[2]) && !/^0+$/.test(match[3])) {
      const traceId = match[2].toLowerCase();
      return {
        traceId,
        spanId,
        parentSpanId: match[3].toLowerCase(),
        traceparent: `00-${traceId}-${spanId}-01`,
      };
    }
  }
  const traceId = crypto.randomBytes(16).toString("hex");
  return {
    traceId,
    spanId,
    parentSpanId: null,
    traceparent: `00-${traceId}-${spanId}-01`,
  };
}

// ---------------------------------------------------------------------------
// Security: Headers, Hardened Cookies, SQLi & Schema Validation
// ---------------------------------------------------------------------------

export const SECURITY_HEADERS = Object.freeze({
  "Content-Security-Policy":
    "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com data:; img-src 'self' data: https:; connect-src 'self' https://api.github.com https://raw.githubusercontent.com https://*.supabase.co; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'; upgrade-insecure-requests",
  "Strict-Transport-Security": "max-age=63072000; includeSubDomains; preload",
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "Permissions-Policy":
    "camera=(), microphone=(), geolocation=(), browsing-topics=(), payment=(), usb=()",
});

/**
 * Builds a hardened Set-Cookie header enforcing __Host- prefix semantics:
 * HttpOnly, Secure, SameSite=Strict, Path=/, and Max-Age.
 */
export function buildSecureCookie(name, value, opts = {}) {
  const cleanName = String(name || "").trim();
  if (!cleanName || /[\r\n;=,\s]/.test(cleanName)) {
    throw new Error("Invalid cookie name.");
  }
  const cleanValue = String(value ?? "");
  if (/[\r\n;]/.test(cleanValue)) {
    throw new Error("Invalid cookie value.");
  }

  const hostPrefixedName = cleanName.startsWith("__Host-")
    ? cleanName
    : `__Host-${cleanName}`;

  const maxAge =
    typeof opts.maxAge === "number" && Number.isFinite(opts.maxAge)
      ? Math.max(0, Math.floor(opts.maxAge))
      : 3600;

  const sameSite = opts.sameSite === "Lax" ? "Lax" : "Strict";

  const parts = [
    `${hostPrefixedName}=${encodeURIComponent(cleanValue)}`,
    "Path=/",
    `Max-Age=${maxAge}`,
    "HttpOnly",
    "Secure",
    `SameSite=${sameSite}`,
  ];
  return parts.join("; ");
}

export function detectSqlInjection(input) {
  if (typeof input !== "string" || input.length === 0) return false;
  let candidate = input;
  try {
    const decoded = decodeURIComponent(input);
    if (decoded !== input) candidate = `${input}\n${decoded}`;
  } catch {
    // Inspect raw string
  }
  return SQLI_PATTERNS.some((pattern) => pattern.test(candidate));
}

export function payloadContainsSqlInjection(value, depth = 0) {
  if (depth > 8 || value === null || value === undefined) return false;
  if (typeof value === "string") return detectSqlInjection(value);
  if (Array.isArray(value)) {
    return value.some((item) => payloadContainsSqlInjection(item, depth + 1));
  }
  if (typeof value === "object") {
    for (const [k, v] of Object.entries(value)) {
      if (detectSqlInjection(k) || payloadContainsSqlInjection(v, depth + 1)) {
        return true;
      }
    }
  }
  return false;
}

export function isSafeExternalHttpsUrl(raw) {
  if (typeof raw !== "string" || raw.length === 0 || raw.length > 2048) return false;
  try {
    const parsed = new URL(raw.trim());
    if (parsed.protocol !== "https:") return false;
    if (parsed.username || parsed.password) return false;
    const host = parsed.hostname.toLowerCase();
    if (
      host === "localhost" ||
      host.endsWith(".internal") ||
      host.endsWith(".local") ||
      /^(?:127\.|10\.|192\.168\.|169\.254\.|0\.|172\.(?:1[6-9]|2\d|3[01])\.)/.test(host) ||
      host === "::1" ||
      host.startsWith("[::1]")
    ) {
      return false;
    }
    return host.includes(".");
  } catch {
    return false;
  }
}

export function validateAdminSubmissionPayload(body) {
  const errors = {};
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return { ok: false, errors: { body: "Request body must be a JSON object." } };
  }
  if (
    (typeof body.honeypot === "string" && body.honeypot.trim().length > 0) ||
    (typeof body.website === "string" && body.website.trim().length > 0) ||
    (typeof body._hp === "string" && body._hp.trim().length > 0)
  ) {
    return { ok: false, errors: { honeypot: "Automated submission rejected." } };
  }
  if (payloadContainsSqlInjection(body)) {
    return { ok: false, errors: { payload: "Disallowed SQL/filter injection pattern detected." } };
  }
  if (typeof body.title !== "string" || body.title.trim().length < 3 || body.title.length > 140) {
    errors.title = "Title must be between 3 and 140 characters.";
  }
  const desc = typeof body.description === "string" ? body.description : body.summary;
  if (typeof desc !== "string" || desc.trim().length < 10 || desc.length > 2000) {
    errors.description = "Description must be between 10 and 2000 characters.";
  }
  if (typeof body.sourceType !== "string" || !ALLOWED_SOURCE_TYPES.has(body.sourceType)) {
    errors.sourceType = `sourceType must be one of: ${Array.from(ALLOWED_SOURCE_TYPES).join(", ")}.`;
  }
  if (body.category !== undefined && (typeof body.category !== "string" || !ALLOWED_CATEGORIES.has(body.category))) {
    errors.category = `category must be one of: ${Array.from(ALLOWED_CATEGORIES).join(", ")}.`;
  }
  if (!isSafeExternalHttpsUrl(body.sourceUrl)) {
    errors.sourceUrl = "sourceUrl must be a valid public HTTPS URL.";
  }
  for (const optionalUrlField of ["liveUrl", "githubUrl", "linkedinUrl"]) {
    if (body[optionalUrlField] && !isSafeExternalHttpsUrl(body[optionalUrlField])) {
      errors[optionalUrlField] = `${optionalUrlField} must be a valid public HTTPS URL.`;
    }
  }
  if (Object.keys(errors).length > 0) {
    return { ok: false, errors };
  }
  return { ok: true, errors: {} };
}

// ---------------------------------------------------------------------------
// Resilience: Circuit Breaker, Sliding-Window Rate Limiter & Load Balancer
// ---------------------------------------------------------------------------

export class GatewayCircuitBreaker {
  constructor({ name, failureThreshold = 3, resetTimeoutMs = 30_000, halfOpenMaxAttempts = 1 }) {
    this.name = name;
    this.failureThreshold = failureThreshold;
    this.resetTimeoutMs = resetTimeoutMs;
    this.halfOpenMaxAttempts = halfOpenMaxAttempts;
    this.state = "CLOSED";
    this.failureCount = 0;
    this.successCount = 0;
    this.lastFailureAt = null;
    this.nextAttemptAt = null;
    this.halfOpenAttempts = 0;
  }

  #checkTimeout() {
    if (this.state === "OPEN" && this.nextAttemptAt !== null && Date.now() >= this.nextAttemptAt) {
      this.state = "HALF_OPEN";
      this.halfOpenAttempts = 0;
    }
  }

  isAvailable() {
    this.#checkTimeout();
    if (this.state === "CLOSED") return true;
    if (this.state === "HALF_OPEN") return this.halfOpenAttempts < this.halfOpenMaxAttempts;
    return false;
  }

  async execute(fn) {
    this.#checkTimeout();
    if (this.state === "OPEN") {
      const err = new Error(`Circuit "${this.name}" is OPEN.`);
      err.code = "CIRCUIT_OPEN";
      throw err;
    }
    if (this.state === "HALF_OPEN") {
      if (this.halfOpenAttempts >= this.halfOpenMaxAttempts) {
        const err = new Error(`Circuit "${this.name}" half-open limit reached.`);
        err.code = "CIRCUIT_OPEN";
        throw err;
      }
      this.halfOpenAttempts += 1;
    }

    try {
      const result = await fn();
      this.successCount += 1;
      this.failureCount = 0;
      this.nextAttemptAt = null;
      this.halfOpenAttempts = 0;
      this.state = "CLOSED";
      return result;
    } catch (err) {
      const now = Date.now();
      this.failureCount += 1;
      this.lastFailureAt = now;
      if (this.state === "HALF_OPEN" || this.failureCount >= this.failureThreshold) {
        this.state = "OPEN";
        this.nextAttemptAt = now + this.resetTimeoutMs;
        this.halfOpenAttempts = 0;
      }
      throw err;
    }
  }

  getSnapshot() {
    this.#checkTimeout();
    return {
      name: this.name,
      state: this.state,
      failureCount: this.failureCount,
      successCount: this.successCount,
      failureThreshold: this.failureThreshold,
      resetTimeoutMs: this.resetTimeoutMs,
      lastFailureAt: this.lastFailureAt ? new Date(this.lastFailureAt).toISOString() : null,
      nextAttemptAt: this.nextAttemptAt ? new Date(this.nextAttemptAt).toISOString() : null,
    };
  }
}

export class IpSlidingWindowRateLimiter {
  constructor({ maxRequests = 60, windowMs = 60_000 } = {}) {
    this.maxRequests = maxRequests;
    this.windowMs = windowMs;
    this.buckets = new Map();
  }

  consume(ip) {
    const now = Date.now();
    const cutoff = now - this.windowMs;
    const active = (this.buckets.get(ip) ?? []).filter((ts) => ts > cutoff);

    if (active.length >= this.maxRequests) {
      this.buckets.set(ip, active);
      const retryAfterMs = Math.max(1, active[0] + this.windowMs - now);
      return {
        allowed: false,
        limit: this.maxRequests,
        remaining: 0,
        retryAfterSec: Math.ceil(retryAfterMs / 1000),
        resetEpochSec: Math.ceil((active[0] + this.windowMs) / 1000),
      };
    }

    active.push(now);
    this.buckets.set(ip, active);
    const resetMs = active[0] + this.windowMs;
    return {
      allowed: true,
      limit: this.maxRequests,
      remaining: Math.max(0, this.maxRequests - active.length),
      retryAfterSec: 0,
      resetEpochSec: Math.ceil(resetMs / 1000),
    };
  }

  getStats() {
    return {
      maxRequests: this.maxRequests,
      windowMs: this.windowMs,
      trackedClients: this.buckets.size,
    };
  }
}

export class UpstreamPool {
  constructor(upstreams) {
    this.nodes = upstreams.map((u, idx) => ({
      id: u.id ?? `upstream-${idx + 1}`,
      label: u.label ?? u.url,
      url: u.url,
      weight: Math.max(1, u.weight ?? 1),
      circuit: new GatewayCircuitBreaker({
        name: `gateway:${u.id ?? idx + 1}`,
        failureThreshold: u.failureThreshold ?? 3,
        resetTimeoutMs: u.resetTimeoutMs ?? 30_000,
      }),
      requests: 0,
      failures: 0,
      totalLatencyMs: 0,
      lastUsedAt: null,
      healthy: true,
    }));
    this.cursor = 0;
  }

  #nextRoundRobinOrder() {
    if (this.nodes.length === 0) return [];
    const start = this.cursor % this.nodes.length;
    this.cursor = (this.cursor + 1) % this.nodes.length;
    const rotated = [...this.nodes.slice(start), ...this.nodes.slice(0, start)];
    const healthy = rotated.filter((n) => n.circuit.isAvailable());
    const open = rotated.filter((n) => !n.circuit.isAvailable());
    return [...healthy, ...open];
  }

  async forwardJson(path, { method = "GET", body, traceparent, timeoutMs = 6000 }) {
    const candidates = this.#nextRoundRobinOrder();
    const failures = [];

    for (const node of candidates) {
      if (!node.circuit.isAvailable()) {
        failures.push({ nodeId: node.id, reason: "circuit_open" });
        continue;
      }
      const started = performance.now();
      try {
        const responseData = await node.circuit.execute(async () => {
          const controller = new AbortController();
          const timer = setTimeout(() => controller.abort(), timeoutMs);
          try {
            const targetUrl = new URL(path, node.url);
            const res = await fetch(targetUrl, {
              method,
              headers: {
                "content-type": "application/json",
                accept: "application/json",
                traceparent,
              },
              body: body ? JSON.stringify(body) : undefined,
              signal: controller.signal,
            });
            if (!res.ok) {
              throw new Error(`Upstream ${node.id} returned HTTP ${res.status}`);
            }
            return await res.json();
          } finally {
            clearTimeout(timer);
          }
        });

        const latency = performance.now() - started;
        node.requests += 1;
        node.totalLatencyMs += latency;
        node.lastUsedAt = new Date().toISOString();
        node.healthy = true;
        return { nodeId: node.id, data: responseData, latencyMs: latency };
      } catch (err) {
        const latency = performance.now() - started;
        node.requests += 1;
        node.failures += 1;
        node.totalLatencyMs += latency;
        node.lastUsedAt = new Date().toISOString();
        node.healthy = node.circuit.isAvailable();
        failures.push({
          nodeId: node.id,
          reason: err instanceof Error ? err.message : String(err),
        });
      }
    }

    const error = new Error("All upstream nodes are unavailable.");
    error.details = failures;
    throw error;
  }

  getHealth() {
    const nodes = this.nodes.map((n) => {
      const circuit = n.circuit.getSnapshot();
      const healthy = circuit.state !== "OPEN";
      return {
        id: n.id,
        label: n.label,
        weight: n.weight,
        healthy,
        requests: n.requests,
        failures: n.failures,
        avgLatencyMs:
          n.requests > 0 ? Math.round((n.totalLatencyMs / n.requests) * 100) / 100 : 0,
        lastUsedAt: n.lastUsedAt,
        circuit,
      };
    });
    const healthyNodes = nodes.filter((n) => n.healthy).length;
    return {
      status:
        nodes.length === 0
          ? "standby"
          : healthyNodes === nodes.length
            ? "healthy"
            : healthyNodes > 0
              ? "degraded"
              : "unavailable",
      healthyNodes,
      totalNodes: nodes.length,
      nodes,
    };
  }
}

// ---------------------------------------------------------------------------
// HTTP Gateway Server
// ---------------------------------------------------------------------------

function extractClientIp(req) {
  const forwarded = req.headers["x-forwarded-for"];
  if (typeof forwarded === "string" && forwarded.trim().length > 0) {
    return forwarded.split(",")[0].trim();
  }
  return req.socket?.remoteAddress || "unknown";
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let bytes = 0;
    const chunks = [];

    req.on("data", (chunk) => {
      bytes += chunk.length;
      if (bytes > MAX_BODY_BYTES) {
        const err = new Error("Payload too large.");
        err.statusCode = 413;
        reject(err);
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });

    req.on("end", () => {
      if (chunks.length === 0) {
        resolve({});
        return;
      }
      try {
        const text = Buffer.concat(chunks).toString("utf8");
        resolve(JSON.parse(text));
      } catch {
        const err = new Error("Invalid JSON body.");
        err.statusCode = 400;
        reject(err);
      }
    });

    req.on("error", reject);
  });
}

function sendJson(res, statusCode, payload, extraHeaders = {}) {
  const body = JSON.stringify(payload);
  res.writeHead(statusCode, {
    ...SECURITY_HEADERS,
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "Content-Length": Buffer.byteLength(body),
    ...extraHeaders,
  });
  res.end(body);
}

export function createGatewayServer(options = {}) {
  const defaultUpstreams = [
    {
      id: "github-primary",
      label: "GitHub Public API",
      url: process.env.UPSTREAM_GITHUB_URL || "https://api.github.com",
      weight: 2,
    },
    ...(process.env.UPSTREAM_SUPABASE_URL
      ? [
          {
            id: "supabase-edge",
            label: "Supabase Edge API",
            url: process.env.UPSTREAM_SUPABASE_URL,
            weight: 1,
          },
        ]
      : []),
  ];

  const pool = new UpstreamPool(options.upstreams ?? defaultUpstreams);
  const globalLimiter = new IpSlidingWindowRateLimiter({
    maxRequests: options.maxRequestsPerMinute ?? 60,
    windowMs: 60_000,
  });
  const submitLimiter = new IpSlidingWindowRateLimiter({
    maxRequests: options.adminSubmitLimitPerMinute ?? 10,
    windowMs: 60_000,
  });

  const server = http.createServer(async (req, res) => {
    const startClock = performance.now();
    const trace = createTraceContext(req.headers["traceparent"]);
    const clientIp = extractClientIp(req);
    const method = req.method || "GET";
    const parsedUrl = new URL(req.url || "/", `http://${req.headers.host || "localhost"}`);
    const pathname = parsedUrl.pathname;

    const baseHeaders = {
      traceparent: trace.traceparent,
    };

    const finishLog = (statusCode, extra = {}) => {
      logJson(statusCode >= 500 ? "error" : statusCode >= 400 ? "warn" : "info", "http.request", {
        traceId: trace.traceId,
        spanId: trace.spanId,
        durationMs: performance.now() - startClock,
        method,
        path: pathname,
        statusCode,
        clientIp,
        ...extra,
      });
    };

    // 1. Per-IP sliding-window rate limit
    const limiter = pathname === "/api/admin/submit" ? submitLimiter : globalLimiter;
    const rate = limiter.consume(clientIp);
    const rateHeaders = {
      ...baseHeaders,
      "X-RateLimit-Limit": String(rate.limit),
      "X-RateLimit-Remaining": String(rate.remaining),
      "X-RateLimit-Reset": String(rate.resetEpochSec),
    };

    if (!rate.allowed) {
      sendJson(
        res,
        429,
        {
          error: "Too Many Requests",
          retryAfterSec: rate.retryAfterSec,
          traceId: trace.traceId,
        },
        {
          ...rateHeaders,
          "Retry-After": String(rate.retryAfterSec),
        }
      );
      finishLog(429, { reason: "rate_limit_exceeded" });
      return;
    }

    // 2. Query string SQLi / PostgREST filter inspection
    for (const [key, value] of parsedUrl.searchParams.entries()) {
      if (detectSqlInjection(key) || detectSqlInjection(value)) {
        sendJson(
          res,
          400,
          {
            error: "Rejected potentially malicious query parameters.",
            traceId: trace.traceId,
          },
          rateHeaders
        );
        finishLog(400, { reason: "sqli_query_blocked" });
        return;
      }
    }

    // 3. Health & circuit breaker telemetry endpoint
    if (method === "GET" && pathname === "/api/health") {
      const poolHealth = pool.getHealth();
      const statusCode = poolHealth.status === "unavailable" ? 503 : 200;
      sendJson(
        res,
        statusCode,
        {
          service: SERVICE_NAME,
          status: poolHealth.status,
          uptimeSeconds: Math.floor((Date.now() - START_TIME_MS) / 1000),
          timestamp: new Date().toISOString(),
          traceId: trace.traceId,
          upstreams: poolHealth,
          rateLimiters: {
            global: globalLimiter.getStats(),
            adminSubmit: submitLimiter.getStats(),
          },
        },
        rateHeaders
      );
      finishLog(statusCode);
      return;
    }

    // 4. Hardened admin submission validation endpoint
    if (method === "POST" && pathname === "/api/admin/submit") {
      try {
        const body = await readJsonBody(req);
        const validation = validateAdminSubmissionPayload(body);
        if (!validation.ok) {
          sendJson(
            res,
            400,
            {
              error: "Validation failed",
              errors: validation.errors,
              traceId: trace.traceId,
            },
            rateHeaders
          );
          finishLog(400, { reason: "validation_failed" });
          return;
        }

        const sessionNonce = crypto.randomBytes(16).toString("hex");
        const secureCookie = buildSecureCookie("submission_nonce", sessionNonce, {
          maxAge: 900,
          sameSite: "Strict",
        });

        sendJson(
          res,
          202,
          {
            accepted: true,
            traceId: trace.traceId,
            receivedAt: new Date().toISOString(),
          },
          {
            ...rateHeaders,
            "Set-Cookie": secureCookie,
          }
        );
        finishLog(202);
        return;
      } catch (err) {
        const statusCode = err?.statusCode || 400;
        sendJson(
          res,
          statusCode,
          {
            error: err instanceof Error ? err.message : "Bad request",
            traceId: trace.traceId,
          },
          rateHeaders
        );
        finishLog(statusCode, { error: err instanceof Error ? err.message : String(err) });
        return;
      }
    }

    // 5. Proxied load-balanced GitHub repos endpoint
    if (method === "GET" && pathname === "/api/github/repos") {
      const user = parsedUrl.searchParams.get("user") || "Eshtiaq-a";
      if (!/^[a-zA-Z0-9-]{1,39}$/.test(user)) {
        sendJson(
          res,
          400,
          { error: "Invalid GitHub username format.", traceId: trace.traceId },
          rateHeaders
        );
        finishLog(400, { reason: "invalid_username" });
        return;
      }

      try {
        const result = await pool.forwardJson(
          `/users/${encodeURIComponent(user)}/repos?per_page=100&sort=updated`,
          {
            method: "GET",
            traceparent: trace.traceparent,
          }
        );
        sendJson(
          res,
          200,
          {
            upstream: result.nodeId,
            traceId: trace.traceId,
            repos: result.data,
          },
          rateHeaders
        );
        finishLog(200, { upstream: result.nodeId });
      } catch (err) {
        sendJson(
          res,
          503,
          {
            error: "Upstream pool unavailable",
            details: err?.details ?? [],
            traceId: trace.traceId,
          },
          rateHeaders
        );
        finishLog(503, { error: err instanceof Error ? err.message : String(err) });
      }
      return;
    }

    // 6. Fallback 404
    sendJson(
      res,
      404,
      {
        error: "Not Found",
        path: pathname,
        traceId: trace.traceId,
      },
      rateHeaders
    );
    finishLog(404);
  });

  return { server, pool, globalLimiter, submitLimiter };
}

const isDirectExecution =
  typeof process.argv[1] === "string" &&
  import.meta.url === pathToFileURL(process.argv[1]).href;

if (isDirectExecution) {
  const port = Number(process.env.GATEWAY_PORT || 8787);
  const host = process.env.GATEWAY_HOST || "127.0.0.1";
  const { server } = createGatewayServer();
  server.listen(port, host, () => {
    logJson("info", "gateway.started", { host, port });
  });
}
