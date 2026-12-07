// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { GET } from "./route";

describe("GET /api/metrics", () => {
  const originalToken = process.env.METRICS_READ_TOKEN;

  beforeEach(() => {
    delete process.env.METRICS_READ_TOKEN;
  });

  afterEach(() => {
    if (originalToken === undefined) {
      delete process.env.METRICS_READ_TOKEN;
    } else {
      process.env.METRICS_READ_TOKEN = originalToken;
    }
  });

  it("fails closed with 404 when METRICS_READ_TOKEN is not configured", async () => {
    const req = new Request("http://localhost:3000/api/metrics");
    const res = await GET(req);
    expect(res.status).toBe(404);
    expect(res.headers.get("cache-control")).toBe("no-store");
  });

  it("rejects missing or invalid bearer tokens with 401", async () => {
    process.env.METRICS_READ_TOKEN = "super-secret-metrics-token";

    const missing = await GET(new Request("http://localhost:3000/api/metrics"));
    expect(missing.status).toBe(401);

    const invalid = await GET(
      new Request("http://localhost:3000/api/metrics", {
        headers: { authorization: "Bearer wrong-token" },
      })
    );
    expect(invalid.status).toBe(401);
  });

  it("returns aggregate usage metrics with no-store header when authorized", async () => {
    process.env.METRICS_READ_TOKEN = "super-secret-metrics-token";

    const res = await GET(
      new Request("http://localhost:3000/api/metrics", {
        headers: { authorization: "Bearer super-secret-metrics-token" },
      })
    );

    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toBe("no-store");
    const payload = (await res.json()) as {
      configured: boolean;
      totals: Record<string, number>;
      updatedAt: string;
    };
    expect(payload.configured).toBe(false);
    expect(payload.totals).toHaveProperty("pdf_export", 0);
    expect(typeof payload.updatedAt).toBe("string");
  });
});
