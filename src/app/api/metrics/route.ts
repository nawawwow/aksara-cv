import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { readUsageMetrics } from "@/lib/usage-metrics";

export const runtime = "nodejs";

function isAuthorizedBearerToken(authHeader: string | null, expectedToken: string): boolean {
  if (!authHeader) return false;
  const match = authHeader.match(/^Bearer\s+(.+)$/i);
  const provided = match?.[1]?.trim();
  if (!provided) return false;

  const providedDigest = crypto.createHash("sha256").update(provided).digest();
  const expectedDigest = crypto.createHash("sha256").update(expectedToken).digest();
  return crypto.timingSafeEqual(providedDigest, expectedDigest);
}

/**
 * Returns private aggregate feature usage counters from Upstash Redis when
 * authenticated with `METRICS_READ_TOKEN`. Fails closed (`404`) when unconfigured.
 */
export async function GET(request: Request): Promise<NextResponse> {
  const expectedToken = process.env.METRICS_READ_TOKEN?.trim() || "";
  if (!expectedToken) {
    return NextResponse.json(
      { error: "Not found" },
      { status: 404, headers: { "Cache-Control": "no-store" } }
    );
  }

  if (!isAuthorizedBearerToken(request.headers.get("authorization"), expectedToken)) {
    return NextResponse.json(
      { error: "Unauthorized" },
      { status: 401, headers: { "Cache-Control": "no-store" } }
    );
  }

  const snapshot = await readUsageMetrics();
  return NextResponse.json(
    {
      ...snapshot,
      updatedAt: new Date().toISOString(),
    },
    {
      status: 200,
      headers: {
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
      },
    }
  );
}
