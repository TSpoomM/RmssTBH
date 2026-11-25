import { NextResponse, type NextRequest } from "next/server";

import { readSessionToken, sessionCookieName } from "@/src/lib/auth/token";

/*
 * Every page and API needs a signed-in user; anyone else goes to the login
 * page, and back to where they were going once signed in. Only the cookie
 * is checked here (no database), so this stays fast on every request.
 */
export default function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const user = readSessionToken(request.cookies.get(sessionCookieName)?.value);

  if (pathname === "/login") {
    return user
      ? NextResponse.redirect(new URL("/", request.url))
      : NextResponse.next();
  }
  if (user) return NextResponse.next();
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
    // (logo, fonts, map shapes, the map's worker).
    "/((?!_next/static|_next/image|favicon\\.ico|api/health|geo/|font/|maplibre/|.*\\.(?:png|jpe?g|svg|ico|webp|woff2?)$).*)",
  ],
};
