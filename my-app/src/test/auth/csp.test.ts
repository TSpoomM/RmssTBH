import { describe, expect, it } from "vitest";

import { buildCsp, createNonce } from "@/src/lib/csp";

describe("buildCsp", () => {
  it("lets only scripts with the nonce run", () => {
    const csp = buildCsp("abc123", false);

    expect(csp).toContain("script-src 'self' 'nonce-abc123' 'strict-dynamic'");
    expect(csp).not.toContain("unsafe-inline");
    expect(csp).not.toContain("unsafe-eval");
    expect(csp).toContain("object-src 'none'");
    expect(csp).toContain("frame-ancestors 'none'");
  });

  it("allows eval in development only, for React's error overlay", () => {
    expect(buildCsp("n", true)).toContain("'unsafe-eval'");
  });
});

describe("createNonce", () => {
  it("is new every time, and safe inside the header", () => {
    const nonces = new Set(Array.from({ length: 50 }, createNonce));

    expect(nonces.size).toBe(50);
    for (const nonce of nonces) {
      expect(nonce).toMatch(/^[A-Za-z0-9+/]+=*$/);
      expect(nonce.length).toBeGreaterThanOrEqual(22);
    }
  });
});
