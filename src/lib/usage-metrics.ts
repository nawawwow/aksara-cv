import { getUpstashRedis } from "./redis";

export const USAGE_METRICS_HASH_KEY = "aksara:metrics:totals";

export const USAGE_METRIC_KEYS = [
  "pdf_export",
  "docx_export",
  "cv_import",
  "cv_translate",
  "interview_start",
  "interview_finalize",
  "tts_play",
  "ai_rewrite",
] as const;

export type UsageMetricKey = (typeof USAGE_METRIC_KEYS)[number];

export interface UsageMetricsRedisLike {
  hincrby: (key: string, field: string, increment: number) => Promise<number>;
  hgetall: (key: string) => Promise<Record<string, unknown> | null>;
}

export interface UsageMetricsSnapshot {
  configured: boolean;
  totals: Record<UsageMetricKey, number>;
}

function createEmptyTotals(): Record<UsageMetricKey, number> {
  return {
    pdf_export: 0,
    docx_export: 0,
    cv_import: 0,
    cv_translate: 0,
    interview_start: 0,
    interview_finalize: 0,
    tts_play: 0,
    ai_rewrite: 0,
  };
}

/**
 * Increments a privacy-safe aggregate feature usage counter in Upstash Redis.
 * Fails open so telemetry issues never block exports or AI features.
 */
export async function recordUsageMetric(
  metric: UsageMetricKey,
  redisOverride?: UsageMetricsRedisLike | null
): Promise<void> {
  const redis = redisOverride !== undefined ? redisOverride : getUpstashRedis();
  if (!redis) return;

  try {
    await redis.hincrby(USAGE_METRICS_HASH_KEY, metric, 1);
  } catch {
    // Non-fatal telemetry: never disrupt primary user flows when Redis is unreachable.
  }
}

/**
 * Reads aggregate feature usage counters from Upstash Redis for owner inspection.
 */
export async function readUsageMetrics(
  redisOverride?: UsageMetricsRedisLike | null
): Promise<UsageMetricsSnapshot> {
  const totals = createEmptyTotals();
  const redis = redisOverride !== undefined ? redisOverride : getUpstashRedis();
  if (!redis) {
    return { configured: false, totals };
  }

  try {
    const raw = await redis.hgetall(USAGE_METRICS_HASH_KEY);
    if (raw && typeof raw === "object") {
      for (const key of USAGE_METRIC_KEYS) {
        const parsed = Number(raw[key] ?? 0);
        totals[key] = Number.isFinite(parsed) && parsed >= 0 ? Math.floor(parsed) : 0;
      }
    }
    return { configured: true, totals };
  } catch {
    return { configured: false, totals };
  }
}
