import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { readSessionToken, signSession } from "../../lib/auth/token";

const user = { fsId: "1234", name: "Test User", email: "test@example.com" };

describe("session token", () => {
  beforeEach(() => {
    vi.stubEnv("AUTH_SECRET", "a".repeat(48));
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.useRealTimers();
  });

  it("reads back the user it was signed for", () => {
    expect(readSessionToken(signSession(user, 60))).toEqual(user);
  });

  it("rejects a missing or malformed token", () => {
    expect(readSessionToken(undefined)).toBeNull();
    expect(readSessionToken("")).toBeNull();
    expect(readSessionToken("abc")).toBeNull();
    expect(readSessionToken("a.b.c")).toBeNull();
  });

  it("rejects a token whose user was changed", () => {
    const [, signature] = signSession(user, 60).split(".");
    const forged = Buffer.from(
      JSON.stringify({
        user: { ...user, fsId: "9999" },
        exp: Math.floor(Date.now() / 1000) + 60,
      }),
    ).toString("base64url");

    expect(readSessionToken(`${forged}.${signature}`)).toBeNull();
  });

  it("rejects a token signed with another secret", () => {
    const token = signSession(user, 60);

    vi.stubEnv("AUTH_SECRET", "b".repeat(48));
    expect(readSessionToken(token)).toBeNull();
  });

  it("rejects an expired token", () => {
    vi.useFakeTimers();
    const token = signSession(user, 60);

    vi.advanceTimersByTime(61_000);
    expect(readSessionToken(token)).toBeNull();
  });

  it("refuses to sign without a long enough secret", () => {
    vi.stubEnv("AUTH_SECRET", "short");
    expect(() => signSession(user, 60)).toThrow(/AUTH_SECRET/);
  });
});
