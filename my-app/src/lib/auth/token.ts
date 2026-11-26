import { createHmac, timingSafeEqual } from "node:crypto";

/*
 * The signed-in user, kept in a cookie the server signs: anyone can read
 * it (it is only their own name and email), but changing it breaks the
 * signature. Pure functions, so the proxy and the server share them.
 */

/** Who is signed in. */
export type SessionUser = {
  /** `db_tbh_user.fs_id`, as text: it owns the user's personal templates. */
  fsId: string;
  /** Their name in Thai (`tb_employee_list.emp_name`), else their username. */
  name: string;
  /**
   * Their name in English (`emp_name_en`). Missing from sessions signed in
   * before it was kept; `displayName` (displayName.ts) then falls back to `name`.
   */
  nameEn?: string;
  email: string;
};

export const sessionCookieName = "rmss-session";

type SessionPayload = { user: SessionUser; exp: number };

const secret = () => {
  const value = process.env.AUTH_SECRET;

  if (!value || value.length < 32) {
    throw new Error(
      "AUTH_SECRET must be set to a random value of at least 32 characters",
    );
  }

  return value;
};

const sign = (data: string) =>
  createHmac("sha256", secret()).update(data).digest("base64url");

/** A token for `user`, valid for `maxAgeSeconds`. */
export const signSession = (user: SessionUser, maxAgeSeconds: number) => {
  const payload: SessionPayload = {
    user,
    exp: Math.floor(Date.now() / 1000) + maxAgeSeconds,
  };
  const data = Buffer.from(JSON.stringify(payload)).toString("base64url");

  return `${data}.${sign(data)}`;
};

const isSessionUser = (value: unknown): value is SessionUser => {
  if (typeof value !== "object" || value === null) return false;
  const user = value as Record<string, unknown>;

  return (
    typeof user.fsId === "string" &&
    user.fsId.length > 0 &&
    typeof user.name === "string" &&
    (user.nameEn === undefined || typeof user.nameEn === "string") &&
    typeof user.email === "string"
  );
};

/** The user in a token, or null if it is missing, altered or expired. */
export const readSessionToken = (
  token: string | undefined,
): SessionUser | null => {
  if (!token) return null;
  const [data, signature, extra] = token.split(".");

  if (!data || !signature || extra !== undefined) return null;
  const expected = new TextEncoder().encode(sign(data));
  const given = new TextEncoder().encode(signature);

  if (expected.length !== given.length || !timingSafeEqual(expected, given)) {
    return null;
  }
  try {
    const payload = JSON.parse(
      Buffer.from(data, "base64url").toString("utf8"),
    ) as Partial<SessionPayload>;

    if (
      typeof payload.exp !== "number" ||
      payload.exp <= Date.now() / 1000 ||
      !isSessionUser(payload.user)
    ) {
      return null;
    }

    return payload.user;
  } catch {
    return null;
  }
};
