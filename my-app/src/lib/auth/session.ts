import { cookies } from "next/headers";

import {
  readSessionToken,
  sessionCookieName,
  signSession,
  type SessionUser,
} from "@/src/lib/auth/token";

export type { SessionUser } from "@/src/lib/auth/token";

// "Remember me" keeps the session for 30 days; otherwise it ends when the
// browser closes, and after 12 hours at most.
const rememberSeconds = 60 * 60 * 24 * 30;
const browserSessionSeconds = 60 * 60 * 12;

/** The signed-in user, or null. */
export const getSession = async (): Promise<SessionUser | null> =>
  readSessionToken((await cookies()).get(sessionCookieName)?.value);

/** Signs `user` in. Server Functions only. */
export const createSession = async (user: SessionUser, remember: boolean) => {
  const maxAge = remember ? rememberSeconds : browserSessionSeconds;

  (await cookies()).set(sessionCookieName, signSession(user, maxAge), {
    httpOnly: true,
    // HTTPS-only once the site is served over HTTPS; an internal server on
    // plain HTTP would otherwise never get the cookie back.
    secure: process.env.AUTH_COOKIE_SECURE === "true",
    sameSite: "lax",
    path: "/",
    // Without "remember me" the cookie has no age, so it goes with the
    // browser; the token inside still expires on its own.
    ...(remember ? { maxAge } : {}),
  });
};

/** Signs out. Server Functions only. */
export const deleteSession = async () => {
  (await cookies()).delete(sessionCookieName);
};
