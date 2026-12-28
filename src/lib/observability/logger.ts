export type LogLevel = "debug" | "info" | "warn" | "error";

export interface LogEntry {
  timestamp: string;
  level: LogLevel;
  service: "eshtiaq-portfolio-web";
  event: string;
  traceId?: string;
  spanId?: string;
  durationMs?: number;
  context?: Record<string, unknown>;
}

export interface LogOptions {
  traceId?: string;
  spanId?: string;
  durationMs?: number;
  context?: Record<string, unknown>;
  [key: string]: unknown;
}

export type LogSubscriber = (logs: readonly LogEntry[]) => void;

const SERVICE_NAME = "eshtiaq-portfolio-web" as const;
const MAX_RING_BUFFER_SIZE = 100;
const TELEMETRY_CONSENT_STORAGE_KEY = "portfolio_telemetry_consent";

const SENSITIVE_KEY_PATTERN =
  /password|secret|token|authorization|cookie|apikey|api_key|jwt/i;

const EMAIL_PATTERN =
  /\b([a-zA-Z0-9._%+-]{1,64})@([a-zA-Z0-9.-]+\.[a-zA-Z]{2,})\b/g;

const BEARER_OR_JWT_PATTERN =
  /\b(?:Bearer\s+[A-Za-z0-9\-._~+/]+=*|eyJ[A-Za-z0-9_-]{8,}\.eyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,})\b/g;

const logBuffer: LogEntry[] = [];
const subscribers = new Set<LogSubscriber>();

function readInitialTelemetryConsent(): boolean {
  try {
    if (typeof window !== "undefined" && window.localStorage) {
      const stored = window.localStorage.getItem(TELEMETRY_CONSENT_STORAGE_KEY);
      if (stored === "false") return false;
      if (stored === "true") return true;
    }
  } catch {
    // Ignore storage access errors in restricted contexts
  }
  return true;
}

let telemetryConsentEnabled = readInitialTelemetryConsent();

export function getTelemetryConsent(): boolean {
  return telemetryConsentEnabled;
}

export function setTelemetryConsent(enabled: boolean): void {
  telemetryConsentEnabled = Boolean(enabled);
  try {
    if (typeof window !== "undefined" && window.localStorage) {
      window.localStorage.setItem(
        TELEMETRY_CONSENT_STORAGE_KEY,
        telemetryConsentEnabled ? "true" : "false"
      );
    }
  } catch {
    // Ignore storage errors; never transmit off-device
  }
}

export function maskEmailsInString(value: string): string {
  return value.replace(EMAIL_PATTERN, (_match, localPart: string, domain: string) => {
    const visible = localPart.length <= 2 ? localPart.slice(0, 1) : localPart.slice(0, 2);
    return `${visible}***@${domain}`;
  });
}

function sanitizeString(value: string): string {
  const maskedEmails = maskEmailsInString(value);
  return maskedEmails.replace(BEARER_OR_JWT_PATTERN, "[REDACTED_TOKEN]");
}

function redactValue(value: unknown, seen: WeakSet<object>, depth: number): unknown {
  if (depth > 8) {
    return "[TRUNCATED]";
  }
  if (value === null || value === undefined) {
    return value;
  }
  if (typeof value === "string") {
    return sanitizeString(value);
  }
  if (typeof value === "number" || typeof value === "boolean") {
    return value;
  }
  if (typeof value === "bigint") {
    return value.toString();
  }
  if (value instanceof Date) {
    return value.toISOString();
  }
  if (value instanceof Error) {
    return {
      name: value.name,
      message: sanitizeString(value.message),
      ...(value.stack ? { stack: sanitizeString(value.stack.split("\n").slice(0, 4).join("\n")) } : {}),
    };
  }
  if (Array.isArray(value)) {
    if (seen.has(value)) return "[CIRCULAR]";
    seen.add(value);
    return value.slice(0, 50).map((item) => redactValue(item, seen, depth + 1));
  }
  if (typeof value === "object") {
    if (seen.has(value)) return "[CIRCULAR]";
    seen.add(value);
    const sanitized: Record<string, unknown> = {};
    for (const [key, entryVal] of Object.entries(value as Record<string, unknown>)) {
      if (SENSITIVE_KEY_PATTERN.test(key)) {
        sanitized[key] = "[REDACTED]";
      } else {
        sanitized[key] = redactValue(entryVal, seen, depth + 1);
      }
    }
    return sanitized;
  }
  return String(value);
}

export function redactSensitiveData<T>(value: T): unknown {
  return redactValue(value, new WeakSet<object>(), 0);
}

function notifySubscribers(): void {
  if (subscribers.size === 0) return;
  const snapshot = getRecentLogs();
  for (const cb of subscribers) {
    try {
      cb(snapshot);
    } catch {
      // Isolate UI subscriber failures from logging path
    }
  }
}

function extractContext(options?: LogOptions): {
  traceId?: string;
  spanId?: string;
  durationMs?: number;
  context?: Record<string, unknown>;
} {
  if (!options) return {};

  const { traceId, spanId, durationMs, context, ...extra } = options;
  const merged: Record<string, unknown> = {};

  if (context && typeof context === "object") {
    Object.assign(merged, context);
  }
  for (const [key, val] of Object.entries(extra)) {
    if (val !== undefined) {
      merged[key] = val;
    }
  }

  const hasContext = Object.keys(merged).length > 0;
  return {
    ...(typeof traceId === "string" && traceId.length > 0 ? { traceId } : {}),
    ...(typeof spanId === "string" && spanId.length > 0 ? { spanId } : {}),
    ...(typeof durationMs === "number" && Number.isFinite(durationMs)
      ? { durationMs: Math.round(durationMs * 100) / 100 }
      : {}),
    ...(hasContext
      ? { context: redactSensitiveData(merged) as Record<string, unknown> }
      : {}),
  };
}

function emitConsole(entry: LogEntry): void {
  if (typeof console === "undefined") return;
  const payload = JSON.stringify(entry);
  switch (entry.level) {
    case "debug":
      console.debug(payload);
      break;
    case "info":
      console.info(payload);
      break;
    case "warn":
      console.warn(payload);
      break;
    case "error":
      console.error(payload);
      break;
  }
}

function log(level: LogLevel, event: string, options?: LogOptions): LogEntry | null {
  if (!telemetryConsentEnabled && level === "debug") {
    return null;
  }

  const extracted = extractContext(options);
  const entry: LogEntry = {
    timestamp: new Date().toISOString(),
    level,
    service: SERVICE_NAME,
    event: sanitizeString(event),
    ...extracted,
  };

  logBuffer.push(entry);
  if (logBuffer.length > MAX_RING_BUFFER_SIZE) {
    logBuffer.splice(0, logBuffer.length - MAX_RING_BUFFER_SIZE);
  }
  notifySubscribers();

  if (telemetryConsentEnabled || level === "error") {
    const maybeProcess = (
      globalThis as { process?: { env?: Record<string, string | undefined> } }
    ).process;
    if (!maybeProcess || maybeProcess.env?.NODE_ENV !== "test") {
      emitConsole(entry);
    }
  }

  return entry;
}

export function getRecentLogs(): readonly LogEntry[] {
  return [...logBuffer];
}

export function clearLogs(): void {
  logBuffer.length = 0;
  notifySubscribers();
}

export function subscribeLogs(cb: LogSubscriber): () => void {
  subscribers.add(cb);
  return () => {
    subscribers.delete(cb);
  };
}

export const logger = {
  debug(event: string, options?: LogOptions): LogEntry | null {
    return log("debug", event, options);
  },
  info(event: string, options?: LogOptions): LogEntry | null {
    return log("info", event, options);
  },
  warn(event: string, options?: LogOptions): LogEntry | null {
    return log("warn", event, options);
  },
  error(event: string, options?: LogOptions): LogEntry | null {
    return log("error", event, options);
  },
};
