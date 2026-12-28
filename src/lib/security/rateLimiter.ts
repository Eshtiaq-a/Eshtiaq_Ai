import { logger } from "../observability/logger";

export interface SlidingWindowRateLimiterOptions {
  maxRequests: number;
  windowMs: number;
  storageKey?: string;
}

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterMs: number;
  limit: number;
}

type PersistedBuckets = Record<string, number[]>;

export class SlidingWindowRateLimiter {
  public readonly maxRequests: number;
  public readonly windowMs: number;
  private readonly storageKey?: string;
  private readonly buckets = new Map<string, number[]>();

  constructor(options: SlidingWindowRateLimiterOptions) {
    this.maxRequests = Math.max(1, Math.floor(options.maxRequests));
    this.windowMs = Math.max(100, Math.floor(options.windowMs));
    this.storageKey = options.storageKey;
    this.hydrateFromStorage();
  }

  private hydrateFromStorage(): void {
    if (!this.storageKey) return;
    try {
      if (typeof window === "undefined" || !window.localStorage) return;
      const raw = window.localStorage.getItem(this.storageKey);
      if (!raw) return;
      const parsed = JSON.parse(raw) as PersistedBuckets;
      if (!parsed || typeof parsed !== "object") return;
      const cutoff = Date.now() - this.windowMs;
      for (const [key, timestamps] of Object.entries(parsed)) {
        if (!Array.isArray(timestamps)) continue;
        const valid = timestamps.filter(
          (ts): ts is number => typeof ts === "number" && Number.isFinite(ts) && ts > cutoff
        );
        if (valid.length > 0) {
          this.buckets.set(key, valid);
        }
      }
    } catch {
      // Ignore storage access or JSON parse issues
    }
  }

  private persistToStorage(): void {
    if (!this.storageKey) return;
    try {
      if (typeof window === "undefined" || !window.localStorage) return;
      const payload: PersistedBuckets = {};
      for (const [key, timestamps] of this.buckets.entries()) {
        if (timestamps.length > 0) {
          payload[key] = timestamps;
        }
      }
      window.localStorage.setItem(this.storageKey, JSON.stringify(payload));
    } catch {
      // Ignore quota or privacy mode errors
    }
  }

  private prune(key: string, now: number): number[] {
    const cutoff = now - this.windowMs;
    const existing = this.buckets.get(key) ?? [];
    const active = existing.filter((ts) => ts > cutoff);
    if (active.length === 0) {
      this.buckets.delete(key);
    } else if (active.length !== existing.length) {
      this.buckets.set(key, active);
    }
    return active;
  }

  public peek(key = "default"): RateLimitResult {
    const now = Date.now();
    const active = this.prune(key, now);
    if (active.length >= this.maxRequests) {
      const oldest = active[0];
      const retryAfterMs = Math.max(1, oldest + this.windowMs - now);
      return {
        allowed: false,
        remaining: 0,
        retryAfterMs,
        limit: this.maxRequests,
      };
    }
    return {
      allowed: true,
      remaining: Math.max(0, this.maxRequests - active.length),
      retryAfterMs: 0,
      limit: this.maxRequests,
    };
  }

  public consume(key = "default"): RateLimitResult {
    const now = Date.now();
    const active = this.prune(key, now);

    if (active.length >= this.maxRequests) {
      const oldest = active[0];
      const retryAfterMs = Math.max(1, oldest + this.windowMs - now);
      this.persistToStorage();
      logger.warn("security.rate_limit_exceeded", {
        context: {
          bucketKey: key,
          storageKey: this.storageKey ?? "in-memory",
          limit: this.maxRequests,
          windowMs: this.windowMs,
          retryAfterMs,
        },
      });
      return {
        allowed: false,
        remaining: 0,
        retryAfterMs,
        limit: this.maxRequests,
      };
    }

    const updated = [...active, now];
    this.buckets.set(key, updated);
    this.persistToStorage();

    return {
      allowed: true,
      remaining: Math.max(0, this.maxRequests - updated.length),
      retryAfterMs: 0,
      limit: this.maxRequests,
    };
  }

  public reset(key?: string): void {
    if (key) {
      this.buckets.delete(key);
    } else {
      this.buckets.clear();
    }
    this.persistToStorage();
  }
}

export const githubRefreshLimiter = new SlidingWindowRateLimiter({
  maxRequests: 5,
  windowMs: 60_000,
  storageKey: "portfolio_rl_github_refresh_v1",
});

export const adminSubmitLimiter = new SlidingWindowRateLimiter({
  maxRequests: 10,
  windowMs: 60_000,
  storageKey: "portfolio_rl_admin_submit_v1",
});
