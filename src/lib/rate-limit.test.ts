import { describe, expect, it } from "vitest";
import { createSlidingWindowRateLimiter } from "./rate-limit";

describe("createSlidingWindowRateLimiter", () => {
  it("allows requests up to the limit and blocks subsequent bursts with Retry-After", () => {
    let now = 1_000_000;
    const limiter = createSlidingWindowRateLimiter({
      limit: 3,
      windowMs: 60_000,
      nowFn: () => now,
    });

    expect(limiter.check("203.0.113.10")).toEqual({
      allowed: true,
      remaining: 2,
      retryAfterSeconds: 0,
    });
    expect(limiter.check("203.0.113.10").allowed).toBe(true);
    expect(limiter.check("203.0.113.10")).toEqual({
      allowed: true,
      remaining: 0,
      retryAfterSeconds: 0,
    });

    const blocked = limiter.check("203.0.113.10");
    expect(blocked.allowed).toBe(false);
    expect(blocked.remaining).toBe(0);
    expect(blocked.retryAfterSeconds).toBe(60);

    // Different IP stays isolated
    expect(limiter.check("203.0.113.11").allowed).toBe(true);

    // Advances past sliding window
    now += 61_000;
    expect(limiter.check("203.0.113.10").allowed).toBe(true);
  });
});
