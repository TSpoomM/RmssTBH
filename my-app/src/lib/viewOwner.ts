import { cookies } from "next/headers";

import { getSession } from "@/src/lib/auth/session";

/*
 * Whose personal report templates are whose: the signed-in user's, by
 * their employee id (`fs_id`). Before sign-in existed the owner was a
 * browser, a random id in a cookie; `claimBrowserOwner` hands those
 * templates to the first user who signs in on that browser.
 */

const browserOwnerCookieName = "rmss-view-owner";
const isBrowserOwnerId = (value: string | undefined): value is string =>
  !!value && /^[0-9a-f-]{36}$/.test(value);

/** The signed-in user's owner id, or null when no one is signed in. */
export const readViewOwner = async () => (await getSession())?.fsId ?? null;

/** The signed-in user, who saves a template. Server Functions only. */
export const ensureViewActor = async () => {
  const user = await getSession();

  if (!user) throw new Error("Not signed in");

  return user;
};

/**
 * This browser's templates from before sign-in, if any, now `owner`'s.
 * Server Functions only (it clears the old cookie).
 */
export const claimBrowserOwner = async (
  owner: string,
  transfer: (from: string, to: string) => Promise<void>,
) => {
  const store = await cookies();
  const browserOwner = store.get(browserOwnerCookieName)?.value;

  if (!isBrowserOwnerId(browserOwner)) return;
  await transfer(browserOwner, owner);
  store.delete(browserOwnerCookieName);
};
