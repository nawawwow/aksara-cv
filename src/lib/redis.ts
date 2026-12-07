import { Redis } from "@upstash/redis";

let cachedClient: Redis | null = null;
let cachedSignature = "";

/**
 * Resolves Upstash Redis REST credentials supporting both Upstash native
 * (`UPSTASH_REDIS_REST_*`) and Vercel Marketplace (`KV_REST_API_*`) env vars.
 */
export function getUpstashRedisConfig(
  env: NodeJS.ProcessEnv = process.env
): { url: string; token: string } | null {
  const url = (env.UPSTASH_REDIS_REST_URL || env.KV_REST_API_URL || "").trim();
  const token = (env.UPSTASH_REDIS_REST_TOKEN || env.KV_REST_API_TOKEN || "").trim();
  if (!url || !token) return null;
  return { url, token };
}

/**
 * Returns a lazily initialized singleton Upstash Redis client, or `null` when
 * unconfigured or running inside offline Vitest unit tests.
 */
export function getUpstashRedis(): Redis | null {
  if (process.env.VITEST === "true" || process.env.NODE_ENV === "test") {
    return null;
  }

  const config = getUpstashRedisConfig();
  if (!config) {
    cachedClient = null;
    cachedSignature = "";
    return null;
  }

  const signature = `${config.url}:${config.token}`;
  if (!cachedClient || cachedSignature !== signature) {
    cachedClient = new Redis({ url: config.url, token: config.token });
    cachedSignature = signature;
  }

  return cachedClient;
}
