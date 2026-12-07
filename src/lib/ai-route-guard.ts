import { NextResponse } from "next/server";
import { Ratelimit } from "@upstash/ratelimit";
import type { Redis } from "@upstash/redis";
import { createSlidingWindowRateLimiter } from "./rate-limit";
import { getUpstashRedis } from "./redis";
import { getClientIp } from "./request-ip";

export interface AiRouteRateLimitConfig {
  ipLimit: number;
  globalLimit?: number;
  windowMs: number;
  keyPrefix?: string;
  /** Optional Upstash Redis override (intended for deterministic distributed rate-limit tests). */
  redisClient?: Redis | null;
}

export type AiRouteRateLimitResult =
  { allowed: true } | { allowed: false; retryAfterSeconds: number };

export interface AiRouteRateLimiter {
  check: (request: Request) => AiRouteRateLimitResult;
  checkAsync: (request: Request) => Promise<AiRouteRateLimitResult>;
  reset: () => void;
}

/**
 * Creates paired per-IP and global sliding-window rate limiters for stateless API routes,
 * upgrading automatically to distributed Upstash Redis sliding windows when configured.
 */
export function createAiRouteRateLimiter(config: AiRouteRateLimitConfig): AiRouteRateLimiter {
  const { ipLimit, globalLimit, windowMs, keyPrefix = "", redisClient } = config;
  const perIp = createSlidingWindowRateLimiter({ limit: ipLimit, windowMs });
  const globalBurst =
    globalLimit !== undefined
      ? createSlidingWindowRateLimiter({ limit: globalLimit, windowMs })
      : null;
  const prefix = keyPrefix ? `${keyPrefix}:` : "";

  const windowSeconds = Math.max(1, Math.round(windowMs / 1000));
  const duration = `${windowSeconds} s` as const;

  let cachedRedisRef: Redis | null = null;
  let cachedIpDistributed: Ratelimit | null = null;
  let cachedGlobalDistributed: Ratelimit | null = null;

  const getDistributedLimiters = (): { ip: Ratelimit; global: Ratelimit | null } | null => {
    const redis = redisClient !== undefined ? redisClient : getUpstashRedis();
    if (!redis) return null;

    if (cachedRedisRef !== redis || !cachedIpDistributed) {
      cachedRedisRef = redis;
      cachedIpDistributed = new Ratelimit({
        redis,
        limiter: Ratelimit.slidingWindow(ipLimit, duration),
        prefix: `aksara:rl:${keyPrefix || "default"}:ip`,
        ephemeralCache: new Map(),
      });
      cachedGlobalDistributed =
        globalLimit !== undefined
          ? new Ratelimit({
              redis,
              limiter: Ratelimit.slidingWindow(globalLimit, duration),
              prefix: `aksara:rl:${keyPrefix || "default"}:global`,
              ephemeralCache: new Map(),
            })
          : null;
    }

    return { ip: cachedIpDistributed, global: cachedGlobalDistributed };
  };

  const checkLocal = (request: Request): AiRouteRateLimitResult => {
    const clientIp = getClientIp(request);
    const ipResult = perIp.check(`${prefix}ip:${clientIp}`);
    const globalResult = globalBurst ? globalBurst.check(`${prefix}global`) : null;
    if (!ipResult.allowed || (globalResult && !globalResult.allowed)) {
      return {
        allowed: false,
        retryAfterSeconds: Math.max(
          ipResult.retryAfterSeconds,
          globalResult?.retryAfterSeconds ?? 0,
          1
        ),
      };
    }
    return { allowed: true };
  };

  return {
    check: checkLocal,
    async checkAsync(request: Request): Promise<AiRouteRateLimitResult> {
      const distributed = getDistributedLimiters();
      if (!distributed) {
        return checkLocal(request);
      }

      const clientIp = getClientIp(request);
      try {
        const ipRes = await distributed.ip.limit(clientIp);
        if (!ipRes.success) {
          return {
            allowed: false,
            retryAfterSeconds: Math.max(1, Math.ceil((ipRes.reset - Date.now()) / 1000)),
          };
        }

        if (distributed.global) {
          const globalRes = await distributed.global.limit("__global__");
          if (!globalRes.success) {
            return {
              allowed: false,
              retryAfterSeconds: Math.max(1, Math.ceil((globalRes.reset - Date.now()) / 1000)),
            };
          }
        }

        return { allowed: true };
      } catch {
        // Degrade safely to local in-memory limiter if Upstash encounters transient errors.
        return checkLocal(request);
      }
    },
    reset() {
      perIp.reset();
      globalBurst?.reset();
    },
  };
}

/**
 * Builds a consistent HTTP 429 JSON error response with a `Retry-After` header.
 */
export function buildRateLimitResponse(
  errorMessage: string,
  retryAfterSeconds: number
): NextResponse {
  return NextResponse.json(
    { error: errorMessage },
    {
      status: 429,
      headers: {
        "Retry-After": String(Math.max(1, retryAfterSeconds)),
      },
    }
  );
}

/**
 * Fast-fails oversized requests based on the `Content-Length` header before buffering the body.
 */
export function isContentLengthOverCap(request: Request, maxBytes: number): boolean {
  const header = request.headers.get("content-length");
  if (!header) return false;
  const parsed = Number(header);
  return Number.isFinite(parsed) && parsed > maxBytes;
}

export interface ParseJsonBodyOptions {
  maxBytes: number;
  tooLargeError: string;
  invalidJsonError?: string;
  readError?: string;
}

export type ParseJsonBodyResult =
  { ok: true; data: unknown } | { ok: false; status: 400 | 413; error: string };

/**
 * Enforces both `Content-Length` and UTF-8 byte caps before parsing a JSON request body.
 */
export async function parseJsonRequestBody(
  request: Request,
  options: ParseJsonBodyOptions
): Promise<ParseJsonBodyResult> {
  const {
    maxBytes,
    tooLargeError,
    invalidJsonError = "Format JSON permintaan tidak valid.",
    readError = "Gagal membaca body permintaan.",
  } = options;

  if (isContentLengthOverCap(request, maxBytes)) {
    return { ok: false, status: 413, error: tooLargeError };
  }

  let rawBody: string;
  try {
    rawBody = await request.text();
  } catch {
    return { ok: false, status: 400, error: readError };
  }

  if (Buffer.byteLength(rawBody, "utf8") > maxBytes) {
    return { ok: false, status: 413, error: tooLargeError };
  }

  try {
    return { ok: true, data: JSON.parse(rawBody) as unknown };
  } catch {
    return { ok: false, status: 400, error: invalidJsonError };
  }
}

export interface TimedAbortHandle {
  controller: AbortController;
  signal: AbortSignal;
  cleanup: () => void;
}

/**
 * Creates a timeout-bounded AbortController wired to an optional parent `request.signal`
 * without leaking event listeners.
 */
export function createTimedAbortController(
  timeoutMs: number,
  parentSignal?: AbortSignal
): TimedAbortHandle {
  const controller = new AbortController();
  const onParentAbort = () => controller.abort();

  if (parentSignal) {
    if (parentSignal.aborted) {
      controller.abort();
    } else {
      parentSignal.addEventListener("abort", onParentAbort, { once: true });
    }
  }

  const timer = setTimeout(() => controller.abort(), timeoutMs);

  return {
    controller,
    signal: controller.signal,
    cleanup() {
      clearTimeout(timer);
      parentSignal?.removeEventListener("abort", onParentAbort);
    },
  };
}

/**
 * Represents a non-2xx HTTP status returned by an upstream AI provider.
 */
export class UpstreamHttpError extends Error {
  readonly status: number;

  constructor(status: number, label = "Gemini HTTP") {
    super(`${label} ${status}`);
    this.name = "UpstreamHttpError";
    this.status = status;
  }
}

export interface ClassifiedUpstreamAiError {
  status: 504 | 429 | 502;
  isAbort: boolean;
  isUpstreamQuota: boolean;
  upstreamStatus?: number;
}

/**
 * Classifies upstream Gemini fetch errors uniformly into timeout (504),
 * quota exhaustion (429), or generic upstream failure (502).
 */
export function classifyUpstreamAiError(error: unknown): ClassifiedUpstreamAiError {
  const isAbort = error instanceof Error && error.name === "AbortError";
  const upstreamStatus = error instanceof UpstreamHttpError ? error.status : undefined;
  const isUpstreamQuota = upstreamStatus === 429;
  const status: 504 | 429 | 502 = isAbort ? 504 : isUpstreamQuota ? 429 : 502;

  return {
    status,
    isAbort,
    isUpstreamQuota,
    ...(upstreamStatus !== undefined ? { upstreamStatus } : {}),
  };
}

/**
 * Emits structured, PII-free JSON telemetry logs for server AI route handlers.
 */
export function logAiRouteTelemetry(
  route: string,
  fields: Record<string, string | number | boolean | undefined>
): void {
  const cleanFields: Record<string, string | number | boolean> = { route };
  for (const [key, value] of Object.entries(fields)) {
    if (value !== undefined) {
      cleanFields[key] = value;
    }
  }
  console.info(JSON.stringify(cleanFields));
}
