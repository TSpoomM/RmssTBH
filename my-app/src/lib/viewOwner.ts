import { cookies } from "next/headers";

/*
 * Whose personal report templates are whose. The app has no accounts yet,
 * so the owner is a browser: a random id in a long-lived cookie, made the
 * first time it saves a personal template. When sign-in arrives, this is
 * the one place to return the signed-in user's id instead.
 */

const ownerCookieName = "rmss-view-owner";
const isOwnerId = (value: string | undefined): value is string =>
  !!value && /^[0-9a-f-]{36}$/.test(value);

/** This browser's owner id, or null if it has never saved one. */
export const readViewOwner = async () => {
  const value = (await cookies()).get(ownerCookieName)?.value;

  return isOwnerId(value) ? value : null;
};

/** This browser's owner id, made now if it has none. Server Functions only. */
export const ensureViewOwner = async () => {
  const store = await cookies();
  const value = store.get(ownerCookieName)?.value;

  if (isOwnerId(value)) return value;
  const owner = crypto.randomUUID();

  store.set(ownerCookieName, owner, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 365 * 5,
  });

  return owner;
};
