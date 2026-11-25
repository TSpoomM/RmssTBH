import { describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

vi.mock("@/src/lib/auth/token", () => ({
  sessionCookieName: "rmss-session",
  // Signed in whenever the request carries the cookie.
  readSessionToken: (token: string | undefined) =>
    token ? { fsId: "1001", name: "Test", email: "" } : null,
}));

import proxy from "@/src/proxy";

const request = (path: string, headers: Record<string, string> = {}) =>
  new NextRequest(`http://localhost${path}`, {
    headers: { cookie: "rmss-session=x", ...headers },
  });

describe("proxy", () => {
  it("refuses an API call from another site's page", async () => {
    const response = proxy(
      request("/api/export/lines", { "sec-fetch-site": "cross-site" }),
    );

    expect(response.status).toBe(403);
  });

  it("refuses one from another site on the same domain", () => {
    const response = proxy(
      request("/api/analysis/preview", { "sec-fetch-site": "same-site" }),
    );

    expect(response.status).toBe(403);
  });

  it("lets this site's pages and typed addresses call the API", () => {
    for (const source of ["same-origin", "none"]) {
      const response = proxy(
        request("/api/export/lines", { "sec-fetch-site": source }),
      );

      expect(response.status).toBe(200);
    }
  });

  it("lets another site link to a page", () => {
    const response = proxy(
      request("/purchasing", { "sec-fetch-site": "cross-site" }),
    );

    expect(response.status).toBe(200);
  });

  it("answers an API call without a session with 401", () => {
    const response = proxy(
      new NextRequest("http://localhost/api/export/lines"),
    );

    expect(response.status).toBe(401);
  });

  it("gives a page its CSP, with a nonce for its own scripts", () => {
    const response = proxy(request("/purchasing"));
    const csp = response.headers.get("content-security-policy") ?? "";
    // What the page's rendering reads (the request headers passed on).
    const nonce = response.headers.get("x-middleware-request-x-nonce");

    expect(nonce).toBeTruthy();
    expect(csp).toContain(`'nonce-${nonce}'`);
    expect(
      response.headers.get("x-middleware-request-content-security-policy"),
    ).toBe(csp);
    // A new one each time.
    expect(
      proxy(request("/purchasing")).headers.get("x-middleware-request-x-nonce"),
    ).not.toBe(nonce);
  });

  it("gives the login page its CSP too", () => {
    const response = proxy(new NextRequest("http://localhost/login"));

    expect(response.headers.get("content-security-policy")).toContain(
      "'strict-dynamic'",
    );
  });

  it("leaves the API without a page's CSP", () => {
    const response = proxy(request("/api/export/lines"));

    expect(response.headers.get("content-security-policy")).toBeNull();
  });
});
