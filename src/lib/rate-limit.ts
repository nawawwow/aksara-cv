export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

export interface SlidingWindowOptions {
  limit: number;
  windowMs: number;
  maxTrackedKeys?: number;
  nowFn?: () => number;
}

export interface SlidingWindowRateLimiter {
  check: (key: string) => RateLimitResult;
  reset: () => void;
}

/**
 * Creates a bounded in-memory sliding-window rate limiter.
 */
export function createSlidingWindowRateLimiter(
  options: SlidingWindowOptions
): SlidingWindowRateLimiter {
  const { limit, windowMs, maxTrackedKeys = 2000, nowFn = () => Date.now() } = options;
  const buckets = new Map<string, number[]>();

  return {
    check: (key: string): RateLimitResult => {
      const now = nowFn();
      const cutoff = now - windowMs;
      const existing = buckets.get(key) ?? [];
      const active = existing.filter((ts) => ts > cutoff);

      if (active.length >= limit) {
        const oldest = active[0] ?? now;
        const retryAfterSeconds = Math.max(1, Math.ceil((oldest + windowMs - now) / 1000));
        buckets.set(key, active);
        return {
          allowed: false,
          remaining: 0,
          retryAfterSeconds,
        };
      }

      if (!buckets.has(key) && buckets.size >= maxTrackedKeys) {
        const firstKey = buckets.keys().next().value;
        if (firstKey !== undefined) {
          buckets.delete(firstKey);
        }
      }

      active.push(now);
      buckets.set(key, active);

      return {
        allowed: true,
        remaining: Math.max(0, limit - active.length),
        retryAfterSeconds: 0,
      };
    },
    reset: () => {
      buckets.clear();
    },
  };
}
