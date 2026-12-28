import { logger } from "../observability/logger";

export type CircuitState = "CLOSED" | "OPEN" | "HALF_OPEN";

export interface CircuitBreakerOptions {
  name: string;
  failureThreshold?: number;
  resetTimeoutMs?: number;
  halfOpenMaxAttempts?: number;
}

export interface CircuitBreakerSnapshot {
  name: string;
  state: CircuitState;
  failureCount: number;
  successCount: number;
  totalFailures: number;
  failureThreshold: number;
  resetTimeoutMs: number;
  halfOpenMaxAttempts: number;
  lastFailureAt: string | null;
  nextAttemptAt: string | null;
}

export class CircuitOpenError extends Error {
  public readonly circuitName: string;
  public readonly state: CircuitState;
  public readonly nextAttemptAt: number | null;
  public readonly retryAfterMs: number;

  constructor(circuitName: string, nextAttemptAt: number | null) {
    const retryAfterMs = nextAttemptAt !== null ? Math.max(0, nextAttemptAt - Date.now()) : 0;
    super(
      `Circuit "${circuitName}" is OPEN. Retry after ${Math.ceil(retryAfterMs / 1000)}s.`
    );
    this.name = "CircuitOpenError";
    this.circuitName = circuitName;
    this.state = "OPEN";
    this.nextAttemptAt = nextAttemptAt;
    this.retryAfterMs = retryAfterMs;
  }
}

type CircuitSubscriber = (snapshots: CircuitBreakerSnapshot[]) => void;

const circuitRegistry = new Map<string, CircuitBreaker>();
const circuitSubscribers = new Set<CircuitSubscriber>();

function notifyCircuitSubscribers(): void {
  if (circuitSubscribers.size === 0) return;
  const snapshots = getAllCircuitSnapshots();
  for (const cb of circuitSubscribers) {
    try {
      cb(snapshots);
    } catch {
      // Keep breaker execution resilient to UI listener issues
    }
  }
}

export class CircuitBreaker {
  public readonly name: string;
  private readonly failureThreshold: number;
  private readonly resetTimeoutMs: number;
  private readonly halfOpenMaxAttempts: number;

  private state: CircuitState = "CLOSED";
  private failureCount = 0;
  private successCount = 0;
  private totalFailures = 0;
  private lastFailureAt: number | null = null;
  private nextAttemptAt: number | null = null;
  private halfOpenAttempts = 0;

  constructor(options: CircuitBreakerOptions) {
    this.name = options.name;
    this.failureThreshold = Math.max(1, options.failureThreshold ?? 3);
    this.resetTimeoutMs = Math.max(100, options.resetTimeoutMs ?? 30_000);
    this.halfOpenMaxAttempts = Math.max(1, options.halfOpenMaxAttempts ?? 1);

    circuitRegistry.set(this.name, this);
    notifyCircuitSubscribers();
  }

  private transitionTo(next: CircuitState, reason: string): void {
    const previous = this.state;
    if (previous === next) return;
    this.state = next;
    logger.warn("circuit_breaker.state_transition", {
      context: {
        circuit: this.name,
        from: previous,
        to: next,
        reason,
        failureCount: this.failureCount,
        nextAttemptAt: this.nextAttemptAt ? new Date(this.nextAttemptAt).toISOString() : null,
      },
    });
    notifyCircuitSubscribers();
  }

  private evaluateOpenTimeout(now: number): void {
    if (this.state === "OPEN" && this.nextAttemptAt !== null && now >= this.nextAttemptAt) {
      this.halfOpenAttempts = 0;
      this.transitionTo("HALF_OPEN", "reset_timeout_elapsed");
    }
  }

  public getState(): CircuitState {
    this.evaluateOpenTimeout(Date.now());
    return this.state;
  }

  public isAvailable(): boolean {
    const current = this.getState();
    if (current === "CLOSED") return true;
    if (current === "HALF_OPEN") {
      return this.halfOpenAttempts < this.halfOpenMaxAttempts;
    }
    return false;
  }

  public async execute<T>(fn: () => Promise<T>): Promise<T> {
    const now = Date.now();
    this.evaluateOpenTimeout(now);

    if (this.state === "OPEN") {
      throw new CircuitOpenError(this.name, this.nextAttemptAt);
    }

    if (this.state === "HALF_OPEN") {
      if (this.halfOpenAttempts >= this.halfOpenMaxAttempts) {
        throw new CircuitOpenError(this.name, this.nextAttemptAt);
      }
      this.halfOpenAttempts += 1;
    }

    try {
      const result = await fn();
      this.onSuccess();
      return result;
    } catch (err) {
      if ((err as { name?: string } | null)?.name === "AbortError") {
        throw err;
      }
      this.onFailure();
      throw err;
    }
  }

  private onSuccess(): void {
    this.successCount += 1;
    this.failureCount = 0;
    this.nextAttemptAt = null;
    this.halfOpenAttempts = 0;

    if (this.state !== "CLOSED") {
      this.transitionTo("CLOSED", "probe_succeeded");
    } else {
      notifyCircuitSubscribers();
    }
  }

  private onFailure(): void {
    const now = Date.now();
    this.failureCount += 1;
    this.totalFailures += 1;
    this.lastFailureAt = now;

    if (this.state === "HALF_OPEN") {
      this.nextAttemptAt = now + this.resetTimeoutMs;
      this.halfOpenAttempts = 0;
      this.transitionTo("OPEN", "half_open_probe_failed");
      return;
    }

    if (this.failureCount >= this.failureThreshold) {
      this.nextAttemptAt = now + this.resetTimeoutMs;
      this.transitionTo("OPEN", "failure_threshold_reached");
      return;
    }

    notifyCircuitSubscribers();
  }

  public reset(): void {
    this.failureCount = 0;
    this.nextAttemptAt = null;
    this.halfOpenAttempts = 0;
    this.transitionTo("CLOSED", "manual_reset");
    notifyCircuitSubscribers();
  }

  public trip(reason = "manual_trip"): void {
    const now = Date.now();
    this.lastFailureAt = now;
    this.nextAttemptAt = now + this.resetTimeoutMs;
    this.halfOpenAttempts = 0;
    this.transitionTo("OPEN", reason);
  }

  public getSnapshot(): CircuitBreakerSnapshot {
    this.evaluateOpenTimeout(Date.now());
    return {
      name: this.name,
      state: this.state,
      failureCount: this.failureCount,
      successCount: this.successCount,
      totalFailures: this.totalFailures,
      failureThreshold: this.failureThreshold,
      resetTimeoutMs: this.resetTimeoutMs,
      halfOpenMaxAttempts: this.halfOpenMaxAttempts,
      lastFailureAt: this.lastFailureAt !== null ? new Date(this.lastFailureAt).toISOString() : null,
      nextAttemptAt: this.nextAttemptAt !== null ? new Date(this.nextAttemptAt).toISOString() : null,
    };
  }
}

export function getAllCircuitSnapshots(): CircuitBreakerSnapshot[] {
  return Array.from(circuitRegistry.values()).map((cb) => cb.getSnapshot());
}

export function subscribeCircuitSnapshots(cb: CircuitSubscriber): () => void {
  circuitSubscribers.add(cb);
  return () => {
    circuitSubscribers.delete(cb);
  };
}
