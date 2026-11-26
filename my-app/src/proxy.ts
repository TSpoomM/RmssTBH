import { NextResponse, type NextRequest } from "next/server";

import { readSessionToken, sessionCookieName } from "@/src/lib/auth/token";
import { buildCsp, createNonce, nonceHeader } from "@/src/lib/csp";

/*
 * Every page and API needs a signed-in user; anyone else goes to the login
 * page, and back to where they were going once signed in. Only the cookie
 * is checked here (no database), so this stays fast on every request.
 */
// Where a request to the API may come from, as the browser says
// (Sec-Fetch-Site): a page of this site, or typed in or bookmarked. Another
// site's page cannot make a signed-in user's browser call the API, such as
// downloading an export or loading a preview; tools that send no such header
// still need the session cookie.
const allowedApiSources = new Set(["same-origin", "none"]);

const isCrossSiteApiCall = (request: NextRequest) => {
  const source = request.headers.get("sec-fetch-site");

  return (
    request.nextUrl.pathname.startsWith("/api/") &&
    source !== null &&
    !allowedApiSources.has(source)
  );
};

// A request that goes on to its page or route. A page gets its
// Content-Security-Policy with a fresh nonce: on the request, where Next.js
// reads it to put the nonce on its scripts, and on the response.
const proceed = (request: NextRequest) => {
  if (request.nextUrl.pathname.startsWith("/api/")) return NextResponse.next();
  const nonce = createNonce();
  const csp = buildCsp(nonce, process.env.NODE_ENV === "development");
  const headers = new Headers(request.headers);

  headers.set(nonceHeader, nonce);
  headers.set("Content-Security-Policy", csp);
  const response = NextResponse.next({ request: { headers } });

  response.headers.set("Content-Security-Policy", csp);

  return response;
};

export default function proxy(request: NextRequest) {
  if (isCrossSiteApiCall(request)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const { pathname, search } = request.nextUrl;
  const user = readSessionToken(request.cookies.get(sessionCookieName)?.value);

  if (pathname === "/login") {
    return user
      ? NextResponse.redirect(new URL("/", request.url))
      : proceed(request);
  }
  if (user) return proceed(request);
  if (pathname.startsWith("/api/")) {
    return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  }
  const login = new URL("/login", request.url);

  if (pathname !== "/") login.searchParams.set("next", `${pathname}${search}`);

  return NextResponse.redirect(login);
}

export const config = {
  matcher: [
    // All but Next's own files, the health check, and the public files
    // (logo, map shapes, the map's worker; fonts come from _next/static).
    "/((?!_next/static|_next/image|favicon\\.ico|api/health|geo/|maplibre/|.*\\.(?:png|jpe?g|svg|ico|webp|woff2?)$).*)",
  ],
};
