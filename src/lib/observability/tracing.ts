import { logger, redactSensitiveData } from "./logger";

export type SpanStatus = "OK" | "ERROR";
export type SpanAttributeValue = string | number | boolean | null | undefined;
export type SpanAttributes = Record<string, SpanAttributeValue>;

export interface SpanEvent {
  name: string;
  timestamp: string;
  attributes?: Record<string, unknown>;
}

export interface SpanRecord {
  name: string;
  traceId: string;
  spanId: string;
  parentSpanId?: string;
  traceparent: string;
  status: SpanStatus;
  startedAt: string;
  endedAt: string;
  durationMs: number;
  attributes: Record<string, unknown>;
  events: SpanEvent[];
  errorMessage?: string;
}

export interface ParentTraceContext {
  traceId?: string;
  spanId?: string;
  traceparent?: string;
}

export interface SpanHandle {
  readonly name: string;
  readonly traceId: string;
  readonly spanId: string;
  readonly parentSpanId?: string;
  readonly traceparent: string;
  setAttribute(key: string, value: SpanAttributeValue): SpanHandle;
  addEvent(name: string, attrs?: SpanAttributes): SpanHandle;
  recordError(err: unknown): SpanHandle;
  end(status?: SpanStatus): SpanRecord;
}

export type SpanSubscriber = (spans: readonly SpanRecord[]) => void;

const MAX_SPAN_BUFFER_SIZE = 100;
const TRACEPARENT_PATTERN = /^([0-9a-f]{2})-([0-9a-f]{32})-([0-9a-f]{16})-([0-9a-f]{2})$/i;
const ALL_ZERO_TRACE = /^0{32}$/;
const ALL_ZERO_SPAN = /^0{16}$/;

const spanBuffer: SpanRecord[] = [];
const spanSubscribers = new Set<SpanSubscriber>();

function nowMs(): number {
  if (typeof performance !== "undefined" && typeof performance.now === "function") {
    return performance.now();
  }
  return Date.now();
}

function randomHex(byteLength: number): string {
  const bytes = new Uint8Array(byteLength);
  if (typeof globalThis.crypto !== "undefined" && typeof globalThis.crypto.getRandomValues === "function") {
    globalThis.crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < byteLength; i += 1) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  let hex = "";
  for (let i = 0; i < bytes.length; i += 1) {
    hex += bytes[i].toString(16).padStart(2, "0");
  }
  return hex;
}

export function generateTraceId(): string {
  let id = randomHex(16);
  while (ALL_ZERO_TRACE.test(id)) {
    id = randomHex(16);
  }
  return id;
}

export function generateSpanId(): string {
  let id = randomHex(8);
  while (ALL_ZERO_SPAN.test(id)) {
    id = randomHex(8);
  }
  return id;
}

export function formatTraceparent(traceId: string, spanId: string, sampled = true): string {
  return `00-${traceId.toLowerCase()}-${spanId.toLowerCase()}-${sampled ? "01" : "00"}`;
}

export function parseTraceparent(header: string): {
  version: string;
  traceId: string;
  spanId: string;
  traceFlags: string;
} | null {
  const trimmed = header.trim();
  const match = TRACEPARENT_PATTERN.exec(trimmed);
  if (!match) return null;
  const [, version, traceId, spanId, traceFlags] = match;
  if (version === "ff" || ALL_ZERO_TRACE.test(traceId) || ALL_ZERO_SPAN.test(spanId)) {
    return null;
  }
  return {
    version: version.toLowerCase(),
    traceId: traceId.toLowerCase(),
    spanId: spanId.toLowerCase(),
    traceFlags: traceFlags.toLowerCase(),
  };
}

function notifySpanSubscribers(): void {
  if (spanSubscribers.size === 0) return;
  const snapshot = getRecentSpans();
  for (const cb of spanSubscribers) {
    try {
      cb(snapshot);
    } catch {
      // Protect tracer from subscriber errors
    }
  }
}

function recordCompletedSpan(record: SpanRecord): void {
  spanBuffer.push(record);
  if (spanBuffer.length > MAX_SPAN_BUFFER_SIZE) {
    spanBuffer.splice(0, spanBuffer.length - MAX_SPAN_BUFFER_SIZE);
  }
  notifySpanSubscribers();
}

function resolveParent(parentContext?: ParentTraceContext | string): {
  traceId: string;
  parentSpanId?: string;
} {
  if (typeof parentContext === "string") {
    const parsed = parseTraceparent(parentContext);
    if (parsed) {
      return { traceId: parsed.traceId, parentSpanId: parsed.spanId };
    }
  } else if (parentContext) {
    if (parentContext.traceparent) {
      const parsed = parseTraceparent(parentContext.traceparent);
      if (parsed) {
        return { traceId: parsed.traceId, parentSpanId: parsed.spanId };
      }
    }
    if (parentContext.traceId && /^[0-9a-f]{32}$/i.test(parentContext.traceId) && !ALL_ZERO_TRACE.test(parentContext.traceId)) {
      return {
        traceId: parentContext.traceId.toLowerCase(),
        ...(parentContext.spanId && /^[0-9a-f]{16}$/i.test(parentContext.spanId)
          ? { parentSpanId: parentContext.spanId.toLowerCase() }
          : {}),
      };
    }
  }
  return { traceId: generateTraceId() };
}

export function startSpan(
  name: string,
  attributes?: SpanAttributes,
  parentContext?: ParentTraceContext | string
): SpanHandle {
  const { traceId, parentSpanId } = resolveParent(parentContext);
  const spanId = generateSpanId();
  const traceparent = formatTraceparent(traceId, spanId, true);
  const startedAtIso = new Date().toISOString();
  const startClock = nowMs();

  const spanAttributes: Record<string, unknown> = attributes
    ? (redactSensitiveData(attributes) as Record<string, unknown>)
    : {};
  const spanEvents: SpanEvent[] = [];
  let recordedStatus: SpanStatus = "OK";
  let recordedErrorMessage: string | undefined;
  let finishedRecord: SpanRecord | null = null;

  const handle: SpanHandle = {
    name,
    traceId,
    spanId,
    parentSpanId,
    traceparent,

    setAttribute(key: string, value: SpanAttributeValue): SpanHandle {
      if (finishedRecord) return handle;
      const sanitized = redactSensitiveData({ [key]: value }) as Record<string, unknown>;
      spanAttributes[key] = sanitized[key];
      return handle;
    },

    addEvent(eventName: string, attrs?: SpanAttributes): SpanHandle {
      if (finishedRecord) return handle;
      spanEvents.push({
        name: eventName,
        timestamp: new Date().toISOString(),
        ...(attrs
          ? { attributes: redactSensitiveData(attrs) as Record<string, unknown> }
          : {}),
      });
      return handle;
    },

    recordError(err: unknown): SpanHandle {
      if (finishedRecord) return handle;
      recordedStatus = "ERROR";
      const message = err instanceof Error ? err.message : String(err);
      recordedErrorMessage = message;
      spanEvents.push({
        name: "exception",
        timestamp: new Date().toISOString(),
        attributes: redactSensitiveData({
          "exception.type": err instanceof Error ? err.name : typeof err,
          "exception.message": message,
        }) as Record<string, unknown>,
      });
      return handle;
    },

    end(status?: SpanStatus): SpanRecord {
      if (finishedRecord) {
        return finishedRecord;
      }
      const durationMs = Math.max(0, Math.round((nowMs() - startClock) * 100) / 100);
      const finalStatus: SpanStatus = status ?? recordedStatus;
      finishedRecord = {
        name,
        traceId,
        spanId,
        ...(parentSpanId ? { parentSpanId } : {}),
        traceparent,
        status: finalStatus,
        startedAt: startedAtIso,
        endedAt: new Date().toISOString(),
        durationMs,
        attributes: { ...spanAttributes },
        events: [...spanEvents],
        ...(recordedErrorMessage ? { errorMessage: recordedErrorMessage } : {}),
      };
      recordCompletedSpan(finishedRecord);
      return finishedRecord;
    },
  };

  return handle;
}

export async function withSpan<T>(
  name: string,
  fn: (span: SpanHandle) => Promise<T> | T,
  attributes?: SpanAttributes,
  parentContext?: ParentTraceContext | string
): Promise<T> {
  const span = startSpan(name, attributes, parentContext);

  try {
    const result = await fn(span);
    const completed = span.end("OK");
    logger.info(`span.completed.${name}`, {
      traceId: completed.traceId,
      spanId: completed.spanId,
      durationMs: completed.durationMs,
      context: {
        spanName: completed.name,
        status: completed.status,
        attributes: completed.attributes,
      },
    });
    return result;
  } catch (err) {
    if ((err as { name?: string } | null)?.name === "AbortError") {
      throw err;
    }
    span.recordError(err);
    const completed = span.end("ERROR");
    logger.error(`span.failed.${name}`, {
      traceId: completed.traceId,
      spanId: completed.spanId,
      durationMs: completed.durationMs,
      context: {
        spanName: completed.name,
        status: completed.status,
        error: err instanceof Error ? { name: err.name, message: err.message } : String(err),
        attributes: completed.attributes,
      },
    });
    throw err;
  }
}

export function getRecentSpans(): readonly SpanRecord[] {
  return [...spanBuffer];
}

export function clearSpans(): void {
  spanBuffer.length = 0;
  notifySpanSubscribers();
}

export function subscribeSpans(cb: SpanSubscriber): () => void {
  spanSubscribers.add(cb);
  return () => {
    spanSubscribers.delete(cb);
  };
}
