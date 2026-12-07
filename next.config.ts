import os from "node:os";
import type { NextConfig } from "next";

const isDev = process.env.NODE_ENV !== "production";

function getLocalDevOrigins(): string[] {
  const origins = new Set<string>(["localhost", "127.0.0.1"]);
  const interfaces = os.networkInterfaces();
  for (const entries of Object.values(interfaces)) {
    for (const entry of entries ?? []) {
      if (entry.family === "IPv4" && entry.address) {
        origins.add(entry.address);
      }
    }
  }
  const extra = process.env.NEXT_ALLOWED_DEV_ORIGINS ?? "";
  for (const item of extra.split(",")) {
    const trimmed = item.trim();
    if (trimmed) origins.add(trimmed);
  }
  return Array.from(origins);
}

const cspDirectives = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline' https://va.vercel-scripts.com${isDev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "media-src 'self' blob:",
  "font-src 'self' data:",
  "worker-src 'self' blob:",
  `connect-src 'self' https://vitals.vercel-insights.com https://va.vercel-scripts.com${isDev ? " ws: wss:" : ""}`,
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
].join("; ");

const securityHeaders = [
  {
    key: "Content-Security-Policy",
    value: cspDirectives,
  },
  {
    key: "X-Content-Type-Options",
    value: "nosniff",
  },
  {
    key: "X-Frame-Options",
    value: "DENY",
  },
  {
    key: "Referrer-Policy",
    value: "strict-origin-when-cross-origin",
  },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=()",
  },
  ...(!isDev
    ? [
        {
          key: "Strict-Transport-Security",
          value: "max-age=63072000; includeSubDomains; preload",
        },
      ]
    : []),
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  serverExternalPackages: ["pdfkit"],
  outputFileTracingIncludes: {
    "/api/export/pdf": [
      "./node_modules/@fontsource/source-serif-4/files/source-serif-4-latin-400-normal.woff",
      "./node_modules/@fontsource/source-serif-4/files/source-serif-4-latin-400-italic.woff",
      "./node_modules/@fontsource/source-serif-4/files/source-serif-4-latin-600-italic.woff",
      "./node_modules/@fontsource/source-serif-4/files/source-serif-4-latin-700-normal.woff",
    ],
  },
  ...(isDev ? { allowedDevOrigins: getLocalDevOrigins() } : {}),
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: securityHeaders,
      },
    ];
  },
};

export default nextConfig;
