import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/src/lib/db", () => ({ dbPool: {} }));

import { clientIpHeader, requestIp } from "@/src/lib/activity";

const headers = (values: Record<string, string>) => new Headers(values);

describe("requestIp", () => {
  afterEach(() => {
    delete process.env.TRUSTED_PROXY_HOPS;
  });

  it("takes the socket's address with no proxy, whatever the client claims", () => {
    expect(
      requestIp(
        headers({
          [clientIpHeader]: "203.0.113.7",
          "x-forwarded-for": "1.1.1.1",
          "x-real-ip": "1.1.1.1",
        }),
      ),
    ).toBe("203.0.113.7");
  });

  it("takes the address the proxy appended, not one the client sent", () => {
    process.env.TRUSTED_PROXY_HOPS = "1";
    expect(
      requestIp(
        headers({
          [clientIpHeader]: "10.0.0.2",
          "x-forwarded-for": "1.1.1.1, 203.0.113.7",
        }),
      ),
    ).toBe("203.0.113.7");
  });

  it("counts back past each trusted proxy", () => {
    process.env.TRUSTED_PROXY_HOPS = "2";
    expect(
      requestIp(
        headers({ "x-forwarded-for": "1.1.1.1, 203.0.113.7, 10.0.0.2" }),
      ),
    ).toBe("203.0.113.7");
  });

  it("falls back to the socket when the chain is shorter than the proxies", () => {
    process.env.TRUSTED_PROXY_HOPS = "2";
    expect(
      requestIp(
        headers({ [clientIpHeader]: "10.0.0.2", "x-forwarded-for": "9.9.9.9" }),
      ),
    ).toBe("10.0.0.2");
  });

  it("is empty when nothing says", () => {
    expect(requestIp(headers({}))).toBe("");
  });
});
