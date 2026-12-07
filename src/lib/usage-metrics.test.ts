// @vitest-environment node
import { describe, expect, it, vi } from "vitest";
import { getUpstashRedisConfig } from "./redis";
import {
  readUsageMetrics,
  recordUsageMetric,
  USAGE_METRICS_HASH_KEY,
  type UsageMetricsRedisLike,
} from "./usage-metrics";

describe("redis & usage-metrics helpers", () => {
  it("resolves Upstash native and Vercel Marketplace KV env var pairs cleanly", () => {
    expect(getUpstashRedisConfig({ NODE_ENV: "production" } as NodeJS.ProcessEnv)).toBeNull();

    expect(
      getUpstashRedisConfig({
        NODE_ENV: "production",
        KV_REST_API_URL: "https://kv.example.upstash.io",
        KV_REST_API_TOKEN: "kv-token",
      } as NodeJS.ProcessEnv)
    ).toEqual({
      url: "https://kv.example.upstash.io",
      token: "kv-token",
    });

    expect(
      getUpstashRedisConfig({
        NODE_ENV: "production",
        UPSTASH_REDIS_REST_URL: "https://upstash.example.io",
        UPSTASH_REDIS_REST_TOKEN: "upstash-token",
        KV_REST_API_URL: "https://kv.example.upstash.io",
        KV_REST_API_TOKEN: "kv-token",
      } as NodeJS.ProcessEnv)
    ).toEqual({
      url: "https://upstash.example.io",
      token: "upstash-token",
    });
  });

  it("increments counters via HINCRBY and fails open when Redis rejects", async () => {
    const hincrby = vi.fn().mockResolvedValue(1);
    const mockRedis: UsageMetricsRedisLike = {
      hincrby,
      hgetall: vi.fn().mockResolvedValue(null),
    };

    await recordUsageMetric("pdf_export", mockRedis);
    expect(hincrby).toHaveBeenCalledWith(USAGE_METRICS_HASH_KEY, "pdf_export", 1);

    const failingRedis: UsageMetricsRedisLike = {
      hincrby: vi.fn().mockRejectedValue(new Error("Redis unavailable")),
      hgetall: vi.fn().mockRejectedValue(new Error("Redis unavailable")),
    };

    await expect(recordUsageMetric("docx_export", failingRedis)).resolves.toBeUndefined();
    await expect(recordUsageMetric("cv_import", null)).resolves.toBeUndefined();
  });

  it("reads and normalizes usage metric snapshots safely", async () => {
    const unconfigured = await readUsageMetrics(null);
    expect(unconfigured).toEqual({
      configured: false,
      totals: {
        pdf_export: 0,
        docx_export: 0,
        cv_import: 0,
        cv_translate: 0,
        interview_start: 0,
        interview_finalize: 0,
        tts_play: 0,
        ai_rewrite: 0,
      },
    });

    const mockRedis: UsageMetricsRedisLike = {
      hincrby: vi.fn().mockResolvedValue(1),
      hgetall: vi.fn().mockResolvedValue({
        pdf_export: "42",
        docx_export: 18,
        cv_import: "-5",
        interview_finalize: "bad",
      }),
    };

    const snapshot = await readUsageMetrics(mockRedis);
    expect(snapshot.configured).toBe(true);
    expect(snapshot.totals.pdf_export).toBe(42);
    expect(snapshot.totals.docx_export).toBe(18);
    expect(snapshot.totals.cv_import).toBe(0);
    expect(snapshot.totals.interview_finalize).toBe(0);
  });
});
