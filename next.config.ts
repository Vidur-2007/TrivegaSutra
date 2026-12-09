import type { NextConfig } from "next";

const isDev = process.env.NODE_ENV !== "production";

/**
 * Content-Security-Policy for this app.
 * - script-src 'unsafe-inline': the a11y/language boot script in app/layout.tsx and Next's
 *   inline RSC payload scripts (there is no nonce middleware). 'unsafe-eval' only in dev.
 * - style-src 'unsafe-inline': next/font and component inline styles.
 * - font-src 'self': next/font self-hosts the Google fonts at build time.
 * - img-src data: blob: for generated images and downloads. connect-src 'self', because every
 *   model and weather (Open-Meteo) call is made server-side; the Vercel hosts are for analytics.
 * - microphone=(self) for voice input.
 */
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""} https://va.vercel-scripts.com`,
  "style-src 'self' 'unsafe-inline'",
  "font-src 'self' data:",
  "img-src 'self' data: blob:",
  "media-src 'self' blob:",
  `connect-src 'self' https://vitals.vercel-insights.com${isDev ? " ws: wss:" : ""}`,
  "worker-src 'self' blob:",
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "object-src 'none'",
].join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: csp },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Permissions-Policy", value: "microphone=(self), camera=(), geolocation=()" },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
];

// cacheComponents / partialPrefetching are intentionally OFF (see docs/DECISIONS.md):
// spec 02 requires `export const runtime = 'nodejs'` on route handlers, which
// Cache Components rejects, and the three parallel sessions rely on the classic
// dynamic-by-default App Router model.
const nextConfig: NextConfig = {
  poweredByHeader: false,
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
