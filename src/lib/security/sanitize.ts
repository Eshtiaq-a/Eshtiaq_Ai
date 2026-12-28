export const ALLOWED_SOURCE_TYPES = [
  "project",
  "linkedin_post",
  "credential",
  "achievement",
  "publication",
] as const;

export type AllowedSourceType = (typeof ALLOWED_SOURCE_TYPES)[number];

export const DB_SOURCE_TYPES = [
  "github",
  "manual",
  "linkedin",
  "credential",
  "achievement",
  "publication",
] as const;

export type DbSourceType = (typeof DB_SOURCE_TYPES)[number];

export const ALLOWED_CATEGORIES = [
  "project",
  "credential",
  "achievement",
  "publication",
] as const;

export type AllowedCategory = (typeof ALLOWED_CATEGORIES)[number];

export function mapUiSourceTypeToDbSourceType(sourceType: AllowedSourceType): DbSourceType {
  switch (sourceType) {
    case "project":
      return "manual";
    case "linkedin_post":
      return "linkedin";
    case "credential":
      return "credential";
    case "achievement":
      return "achievement";
    case "publication":
      return "publication";
  }
}

const SQL_INJECTION_PATTERNS: readonly RegExp[] = [
  // Classic tautologies & boolean probes: ' OR 1=1, " OR "1"="1, ' OR true
  /(?:['"`]\s*(?:or|and)\s+(?:['"`]?\w+['"`]?\s*=\s*['"`]?\w+['"`]?|true|false|1\b))/i,
  /\b(?:or|and)\s+1\s*=\s*1\b/i,
  // UNION SELECT / UNION ALL SELECT
  /\bunion\s+(?:all\s+)?select\b/i,
  // SQL block comments and line comments (avoiding normal single hyphens)
  /\/\*[\s\S]*?\*\//,
  /(?:^|[\s'";)])--(?:\s|$)/,
  // Stacked statements with DDL/DML/EXEC keywords
  /;\s*(?:drop|delete|update|insert|alter|truncate|create|grant|revoke|exec|execute|declare|shutdown)\b/i,
  // Time-based / blind SQLi functions
  /\b(?:pg_sleep|sleep|benchmark|waitfor\s+delay|pg_terminate_backend)\s*\(?/i,
  // System schema enumeration
  /\b(?:information_schema|pg_catalog|pg_tables|pg_shadow|sqlite_master|sysobjects|xp_cmdshell)\b/i,
  // PostgREST filter injection operators in values
  /(?:^|[,(])(?:or|and)\s*=\s*\(/i,
  /,\s*(?:or|and)\s*\(/i,
  /\.(?:eq|neq|gt|gte|lt|lte|like|ilike|is|in|cs|cd|ov|fts|plfts|phfts|wfts|not)\.(?:[a-z0-9_*({'"-])/i,
];

export function detectSqlInjection(input: string): boolean {
  if (typeof input !== "string" || input.length === 0) return false;
  let normalized = input;
  try {
    // Also inspect percent-decoded forms to defeat %27 / %20 obfuscation
    const decoded = decodeURIComponent(input);
    if (decoded !== input) {
      normalized = `${input}\n${decoded}`;
    }
  } catch {
    // Malformed URI sequence — inspect raw string as-is
  }
  return SQL_INJECTION_PATTERNS.some((pattern) => pattern.test(normalized));
}

const CONTROL_CHARS_PATTERN = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g;
const SCRIPT_OR_STYLE_BLOCK_PATTERN = /<(script|style|iframe|object|embed)\b[^>]*>[\s\S]*?<\/\1>/gi;
const HTML_TAG_PATTERN = /<\/?[a-z][^>]*>/gi;

export function sanitizeText(input: string, maxLength = 2000): string {
  if (typeof input !== "string") return "";
  const cleaned = input
    .replace(CONTROL_CHARS_PATTERN, "")
    .replace(SCRIPT_OR_STYLE_BLOCK_PATTERN, "")
    .replace(HTML_TAG_PATTERN, "")
    .replace(/[<>]/g, "")
    .replace(/\r\n?/g, "\n")
    .trim();

  if (maxLength <= 0) return "";
  return cleaned.length > maxLength ? cleaned.slice(0, maxLength).trim() : cleaned;
}

export type SafeUrlValidationResult =
  | { ok: true; url: string }
  | { ok: false; reason: string };

export interface ValidateUrlOptions {
  allowLocalhost?: boolean;
}

const BLOCKED_PROTOCOLS = new Set(["javascript:", "data:", "vbscript:", "file:", "blob:", "ftp:"]);
const BLOCKED_METADATA_HOSTS = new Set([
  "metadata.google.internal",
  "metadata.goog",
  "metadata",
  "instance-data",
]);

function isPrivateOrReservedIpv4(hostname: string): boolean {
  const parts = hostname.split(".");
  if (parts.length !== 4) return false;
  const nums: number[] = [];
  for (const part of parts) {
    if (!/^\d{1,3}$/.test(part)) return false;
    const n = Number(part);
    if (!Number.isInteger(n) || n < 0 || n > 255) return false;
    nums.push(n);
  }
  const [a, b] = nums;
  if (a === 0) return true; // 0.0.0.0/8
  if (a === 10) return true; // 10.0.0.0/8
  if (a === 127) return true; // 127.0.0.0/8 loopback
  if (a === 169 && b === 254) return true; // 169.254.0.0/16 link-local & cloud metadata
  if (a === 172 && b >= 16 && b <= 31) return true; // 172.16.0.0/12
  if (a === 192 && b === 168) return true; // 192.168.0.0/16
  if (a === 100 && b >= 64 && b <= 127) return true; // 100.64.0.0/10 CGNAT
  if (a >= 224) return true; // multicast / reserved
  return false;
}

function isObfuscatedNumericIp(hostname: string): boolean {
  // Blocks integer-encoded IPs (e.g. 2130706433), hex (0x7f000001), or octal dotted forms (0177.0.0.1)
  if (/^\d+$/.test(hostname) || /^0x[0-9a-f]+$/i.test(hostname)) {
    return true;
  }
  const parts = hostname.split(".");
  if (parts.length >= 2 && parts.length <= 4) {
    const allNumericLike = parts.every((p) => /^(?:0x[0-9a-f]+|0[0-7]+|\d+)$/i.test(p));
    if (allNumericLike && (parts.length < 4 || parts.some((p) => /^0x/i.test(p) || (p.length > 1 && p.startsWith("0"))))) {
      return true;
    }
  }
  return false;
}

function isPrivateOrReservedIpv6(hostname: string): boolean {
  const bare = hostname.startsWith("[") && hostname.endsWith("]")
    ? hostname.slice(1, -1).toLowerCase()
    : hostname.toLowerCase();

  if (!bare.includes(":")) return false;
  if (bare === "::1" || bare === "::" || bare === "0:0:0:0:0:0:0:1" || bare === "0:0:0:0:0:0:0:0") {
    return true;
  }
  if (/^(?:fc|fd)[0-9a-f]{2}:/.test(bare)) return true; // fc00::/7 unique local
  if (/^fe[89ab][0-9a-f]:/.test(bare)) return true; // fe80::/10 link local
  if (bare.startsWith("::ffff:")) {
    const mapped = bare.slice("::ffff:".length);
    if (isPrivateOrReservedIpv4(mapped)) return true;
    // Hex-encoded IPv4 mapped form e.g. ::ffff:7f00:1 or ::ffff:a9fe:a9fe
    const hexMatch = /^([0-9a-f]{1,4}):([0-9a-f]{1,4})$/.exec(mapped);
    if (hexMatch) {
      const hi = parseInt(hexMatch[1], 16);
      const lo = parseInt(hexMatch[2], 16);
      const dotted = `${(hi >> 8) & 255}.${hi & 255}.${(lo >> 8) & 255}.${lo & 255}`;
      if (isPrivateOrReservedIpv4(dotted)) return true;
    }
  }
  return false;
}

export function validateSafeHttpUrl(
  raw: string,
  options?: ValidateUrlOptions
): SafeUrlValidationResult {
  if (typeof raw !== "string") {
    return { ok: false, reason: "URL must be a string." };
  }
  const trimmed = raw.trim();
  if (!trimmed) {
    return { ok: false, reason: "URL is required." };
  }
  if (trimmed.length > 2048) {
    return { ok: false, reason: "URL exceeds maximum length of 2048 characters." };
  }
  if (/[\u0000-\u001F\u007F\s]/.test(trimmed)) {
    return { ok: false, reason: "URL contains invalid whitespace or control characters." };
  }

  const lowerSchemePrefix = trimmed.slice(0, 20).toLowerCase();
  for (const blocked of BLOCKED_PROTOCOLS) {
    if (lowerSchemePrefix.startsWith(blocked)) {
      return { ok: false, reason: `Blocked URL protocol "${blocked}".` };
    }
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { ok: false, reason: "URL is not a valid absolute URL." };
  }

  if (parsed.username || parsed.password) {
    return { ok: false, reason: "Credentials in URLs are not permitted." };
  }

  const hostname = parsed.hostname.toLowerCase();
  const isLocalhostHost = hostname === "localhost";
  const allowLocalhost = options?.allowLocalhost ?? true;

  if (parsed.protocol === "http:") {
    if (!(allowLocalhost && isLocalhostHost)) {
      return {
        ok: false,
        reason: "Only HTTPS URLs are allowed (HTTP is restricted to localhost).",
      };
    }
  } else if (parsed.protocol !== "https:") {
    return { ok: false, reason: `Unsupported protocol "${parsed.protocol}". Use https://.` };
  }

  if (!hostname) {
    return { ok: false, reason: "URL must include a valid hostname." };
  }

  if (isLocalhostHost && !allowLocalhost) {
    return { ok: false, reason: "Localhost URLs are not allowed for external submissions." };
  }

  if (
    BLOCKED_METADATA_HOSTS.has(hostname) ||
    hostname.endsWith(".internal") ||
    hostname.endsWith(".local")
  ) {
    return { ok: false, reason: "Internal or metadata hostnames are not permitted." };
  }

  if (
    isObfuscatedNumericIp(hostname) ||
    isPrivateOrReservedIpv4(hostname) ||
    isPrivateOrReservedIpv6(hostname)
  ) {
    return { ok: false, reason: "Private, loopback, or metadata IP addresses are blocked." };
  }

  if (!isLocalhostHost && !hostname.includes(".")) {
    return { ok: false, reason: "Hostname must be a fully qualified public domain." };
  }

  if (detectSqlInjection(parsed.pathname + parsed.search + parsed.hash)) {
    return { ok: false, reason: "URL contains disallowed injection patterns." };
  }

  return { ok: true, url: parsed.toString() };
}

export interface AdminSubmissionInput {
  title?: string;
  description?: string;
  summary?: string;
  sourceType?: string;
  category?: string;
  sourceUrl?: string;
  liveUrl?: string;
  githubUrl?: string;
  linkedinUrl?: string;
  skills?: string[] | string;
  evidence?: string[] | string;
  // Honeypot trap fields — must always remain empty for legitimate users
  honeypot?: string;
  website?: string;
  _hp?: string;
}

export type AdminSubmissionField =
  | "title"
  | "description"
  | "sourceType"
  | "category"
  | "sourceUrl"
  | "liveUrl"
  | "githubUrl"
  | "linkedinUrl"
  | "skills"
  | "evidence"
  | "honeypot";

export type AdminSubmissionErrors = Partial<Record<AdminSubmissionField, string>>;

export interface SanitizedAdminSubmission {
  title: string;
  description: string;
  sourceType: AllowedSourceType;
  dbSourceType: DbSourceType;
  category: AllowedCategory;
  sourceUrl: string;
  liveUrl?: string;
  githubUrl?: string;
  linkedinUrl?: string;
  skills: string[];
  evidence: string[];
}

export type AdminSubmissionValidationResult =
  | {
      ok: true;
      sanitized: SanitizedAdminSubmission;
      errors: AdminSubmissionErrors;
    }
  | {
      ok: false;
      errors: AdminSubmissionErrors;
    };

function normalizeStringList(
  value: string[] | string | undefined,
  maxItems: number,
  maxItemLen: number
): { items: string[]; sqlInjectionDetected: boolean } {
  if (!value) return { items: [], sqlInjectionDetected: false };
  const rawList = Array.isArray(value) ? value : value.split(",");
  const items: string[] = [];
  let sqlInjectionDetected = false;

  for (const rawItem of rawList) {
    if (typeof rawItem !== "string") continue;
    if (detectSqlInjection(rawItem)) {
      sqlInjectionDetected = true;
    }
    const clean = sanitizeText(rawItem, maxItemLen);
    if (clean && !items.includes(clean)) {
      items.push(clean);
    }
    if (items.length >= maxItems) break;
  }

  return { items, sqlInjectionDetected };
}

function isAllowedSourceType(value: string): value is AllowedSourceType {
  return (ALLOWED_SOURCE_TYPES as readonly string[]).includes(value);
}

function isAllowedCategory(value: string): value is AllowedCategory {
  return (ALLOWED_CATEGORIES as readonly string[]).includes(value);
}

function defaultCategoryForSourceType(sourceType: AllowedSourceType): AllowedCategory {
  switch (sourceType) {
    case "credential":
      return "credential";
    case "achievement":
      return "achievement";
    case "publication":
      return "publication";
    case "project":
    case "linkedin_post":
      return "project";
  }
}

export function validateAdminSubmission(
  input: AdminSubmissionInput
): AdminSubmissionValidationResult {
  const errors: AdminSubmissionErrors = {};

  // 1. Honeypot trap check
  const hpValue = [input.honeypot, input.website, input._hp]
    .filter((v): v is string => typeof v === "string")
    .join("")
    .trim();
  if (hpValue.length > 0) {
    errors.honeypot = "Automated submission rejected.";
    return { ok: false, errors };
  }

  // 2. Title
  const rawTitle = typeof input.title === "string" ? input.title : "";
  const title = sanitizeText(rawTitle, 140);
  if (detectSqlInjection(rawTitle)) {
    errors.title = "Title contains disallowed query or injection syntax.";
  } else if (title.length < 3) {
    errors.title = "Title must be at least 3 characters.";
  }

  // 3. Description / Summary
  const rawDescription =
    typeof input.description === "string"
      ? input.description
      : typeof input.summary === "string"
        ? input.summary
        : "";
  const description = sanitizeText(rawDescription, 2000);
  if (detectSqlInjection(rawDescription)) {
    errors.description = "Description contains disallowed query or injection syntax.";
  } else if (description.length < 10) {
    errors.description = "Description must be at least 10 characters.";
  }

  // 4. Source Type (strict allowlist)
  const rawSourceType = typeof input.sourceType === "string" ? input.sourceType.trim() : "";
  let validSourceType: AllowedSourceType = "project";
  if (!isAllowedSourceType(rawSourceType)) {
    errors.sourceType = `Source type must be one of: ${ALLOWED_SOURCE_TYPES.join(", ")}.`;
  } else {
    validSourceType = rawSourceType;
  }

  // 5. Category (strict allowlist; falls back to sourceType mapping if omitted)
  const rawCategory =
    typeof input.category === "string" && input.category.trim().length > 0
      ? input.category.trim()
      : defaultCategoryForSourceType(validSourceType);
  let validCategory: AllowedCategory = "project";
  if (!isAllowedCategory(rawCategory)) {
    errors.category = `Category must be one of: ${ALLOWED_CATEGORIES.join(", ")}.`;
  } else {
    validCategory = rawCategory;
  }

  // 6. Required sourceUrl (external HTTPS only)
  const sourceUrlCheck = validateSafeHttpUrl(input.sourceUrl ?? "", {
    allowLocalhost: false,
  });
  let sourceUrl = "";
  if (!sourceUrlCheck.ok) {
    errors.sourceUrl = sourceUrlCheck.reason;
  } else {
    sourceUrl = sourceUrlCheck.url;
  }

  // 7. Optional URLs (external HTTPS only)
  let liveUrl: string | undefined;
  if (typeof input.liveUrl === "string" && input.liveUrl.trim().length > 0) {
    const check = validateSafeHttpUrl(input.liveUrl, { allowLocalhost: false });
    if (!check.ok) {
      errors.liveUrl = check.reason;
    } else {
      liveUrl = check.url;
    }
  }

  let githubUrl: string | undefined;
  if (typeof input.githubUrl === "string" && input.githubUrl.trim().length > 0) {
    const check = validateSafeHttpUrl(input.githubUrl, { allowLocalhost: false });
    if (!check.ok) {
      errors.githubUrl = check.reason;
    } else {
      githubUrl = check.url;
    }
  }

  let linkedinUrl: string | undefined;
  if (typeof input.linkedinUrl === "string" && input.linkedinUrl.trim().length > 0) {
    const check = validateSafeHttpUrl(input.linkedinUrl, { allowLocalhost: false });
    if (!check.ok) {
      errors.linkedinUrl = check.reason;
    } else {
      linkedinUrl = check.url;
    }
  }

  // 8. Skills & evidence lists
  const skillsResult = normalizeStringList(input.skills, 20, 48);
  if (skillsResult.sqlInjectionDetected) {
    errors.skills = "Skills contain disallowed query or injection syntax.";
  }

  const evidenceResult = normalizeStringList(input.evidence, 10, 240);
  if (evidenceResult.sqlInjectionDetected) {
    errors.evidence = "Evidence entries contain disallowed query or injection syntax.";
  }

  if (Object.keys(errors).length > 0) {
    return { ok: false, errors };
  }

  return {
    ok: true,
    errors: {},
    sanitized: {
      title,
      description,
      sourceType: validSourceType,
      dbSourceType: mapUiSourceTypeToDbSourceType(validSourceType),
      category: validCategory,
      sourceUrl,
      ...(liveUrl ? { liveUrl } : {}),
      ...(githubUrl ? { githubUrl } : {}),
      ...(linkedinUrl ? { linkedinUrl } : {}),
      skills: skillsResult.items,
      evidence: evidenceResult.items,
    },
  };
}
