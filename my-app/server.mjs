// The app's server: Next.js behind a plain Node HTTP server (see
// node_modules/next/dist/docs/01-app/02-guides/custom-server.md), only so
// each request carries the address it really came from. Next.js passes on
// whatever X-Forwarded-For a client sends when no proxy sets one, and gives
// the app no other way to the socket's address; here it is read from the
// socket and put in its own header, which a client cannot set (any it sends
// is dropped first). src/lib/activity.ts reads it.
//
//   node server.mjs          development (yarn dev)
//   node server.mjs --prod   production, after next build (yarn start)
import { createReadStream, statSync } from "node:fs";
import { createServer } from "node:http";
import path from "node:path";

const isProduction = process.argv.includes("--prod");

// Set before Next.js loads, which reads it once.
process.env.NODE_ENV = isProduction ? "production" : "development";

const { default: next } = await import("next");

/** The header with the address the request came from (set only here). */
const clientIpHeader = "x-rmss-client-ip";
const port = Number(process.env.PORT ?? 5000);
// APP_HOST, not HOSTNAME: shells and containers set HOSTNAME to the
// machine's own name, which is not an address to listen on.
const hostname = process.env.APP_HOST ?? "0.0.0.0";

// The map's shapes, as Brotli made in advance (scripts/compressGeo.mjs):
// about a quarter smaller than the gzip Next.js would make. Only these
// files, by exact name, so no other path on disk can be asked for.
const publicDir = path.join(import.meta.dirname, "public");
const brotliShapes = /^\/geo\/[a-z]+\.json$/;
// The shapes change only with `yarn geo:build`: a day before asking again,
// and a week more of the copy at hand while it asks.
const shapesCache = "public, max-age=86400, stale-while-revalidate=604800";

/** Sends a map shape as Brotli; false when this request is not one. */
const sendBrotliShape = (request, response) => {
  if (request.method !== "GET" && request.method !== "HEAD") return false;
  const { pathname } = new URL(request.url ?? "/", "http://localhost");

  if (!brotliShapes.test(pathname)) return false;
  if (!/\bbr\b/.test(String(request.headers["accept-encoding"] ?? ""))) {
    return false;
  }
  const file = path.join(publicDir, `${pathname}.br`);
  let stat;

  try {
    stat = statSync(file);
  } catch {
    return false;
  }
  const etag = `"br-${stat.size}-${Math.round(stat.mtimeMs)}"`;

  response.setHeader("Content-Type", "application/json; charset=utf-8");
  response.setHeader("Content-Encoding", "br");
  response.setHeader("Vary", "Accept-Encoding");
  response.setHeader("Cache-Control", shapesCache);
  response.setHeader("ETag", etag);
  response.setHeader("X-Content-Type-Options", "nosniff");
  if (request.headers["if-none-match"] === etag) {
    response.statusCode = 304;
    response.end();

    return true;
  }
  response.setHeader("Content-Length", stat.size);
  if (request.method === "HEAD") response.end();
  else createReadStream(file).pipe(response);

  return true;
};

const app = next({ dev: !isProduction, hostname, port });
const handle = app.getRequestHandler();

await app.prepare();

createServer((request, response) => {
  delete request.headers[clientIpHeader];
  const address = request.socket.remoteAddress;

  // An IPv4 address over IPv6 reads "::ffff:10.0.0.5".
  if (address) {
    request.headers[clientIpHeader] = address.replace(/^::ffff:/, "");
  }
  if (sendBrotliShape(request, response)) return;
  handle(request, response).catch((error) => {
    // Next.js answers its own errors; this is only what escapes it.
    console.error("Handling a request failed", error);
    if (!response.headersSent) {
      response.statusCode = 500;
      response.end("Internal Server Error");
    } else {
      response.destroy();
    }
  });
}).listen(port, hostname, () => {
  console.log(
    `> Ready on http://localhost:${port} (${isProduction ? "production" : "development"})`,
  );
});
