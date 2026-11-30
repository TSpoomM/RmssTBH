import type { NextConfig } from "next";

import { importMaxMegabytes } from "./src/lib/uploadLimit";

// Sent with every response. Pages also get their full
// Content-Security-Policy, with a nonce per response, from proxy.ts
// (src/lib/csp.ts); this one covers everything else.
const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  {
    key: "Content-Security-Policy",
    value:
      "frame-ancestors 'none'; base-uri 'self'; form-action 'self'; object-src 'none'",
  },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=(), payment=()",
  },
];

// Hosts other than localhost that may open `yarn dev` (such as this
// machine's address on the office network), comma separated.
const allowedDevOrigins = (process.env.ALLOWED_DEV_ORIGINS ?? "")
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);

const nextConfig: NextConfig = {
  allowedDevOrigins,
  poweredByHeader: false,
  experimental: {
    // Past this, the proxy passes on only the start of the body (default
    // 10 MB), and the import cannot read the file; see src/lib/uploadLimit.ts.
    proxyClientMaxBodySize: `${importMaxMegabytes}mb`,
  },
  async headers() {
    // The map's shapes and worker change only with `yarn geo:build` and
    // installs: a day before asking again, a week more while it asks.
    const longCache = {
      key: "Cache-Control",
      value: "public, max-age=86400, stale-while-revalidate=604800",
    };

    return [
      { source: "/:path*", headers: securityHeaders },
      { source: "/geo/:file*", headers: [longCache] },
      { source: "/maplibre/:file*", headers: [longCache] },
    ];
  },
};

export default nextConfig;
