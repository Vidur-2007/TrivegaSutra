import type { NextConfig } from "next";

// cacheComponents / partialPrefetching are intentionally OFF (see docs/DECISIONS.md):
// spec 02 requires `export const runtime = 'nodejs'` on route handlers, which
// Cache Components rejects, and the three parallel sessions rely on the classic
// dynamic-by-default App Router model.
const nextConfig: NextConfig = {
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
