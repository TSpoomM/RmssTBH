// The largest import upload. proxy.ts runs on /api/import, and Next.js then
// buffers the body up to `proxyClientMaxBodySize` (next.config.ts) and quietly
// cuts off the rest, so that limit is set from this one. Files are read whole
// into memory, so this is also about how much an import may use.
export const importMaxMegabytes = 100;
export const importMaxBytes = importMaxMegabytes * 1024 * 1024;
