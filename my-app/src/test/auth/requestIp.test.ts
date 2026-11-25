import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/src/lib/db", () => ({ dbPool: {} }));

import { requestIp } from "@/src/lib/activity";

const headers = (values: Record<string, string>) => new Headers(values);

describe("requestIp", () => {
  afterEach(() => {
    delete process.env.TRUSTED_PROXY_HOPS;
  });

  it("takes the address the proxy appended, not one the client sent", () => {
    // The client claimed 1.1.1.1; the proxy saw 203.0.113.7.
    expect(
      requestIp(headers({ "x-forwarded-for": "1.1.1.1, 203.0.113.7" })),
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

  it("uses X-Real-IP without X-Forwarded-For", () => {
    expect(requestIp(headers({ "x-real-ip": " 203.0.113.9 " }))).toBe(
      "203.0.113.9",
    );
  });

  it("is empty when nothing says", () => {
    expect(requestIp(headers({}))).toBe("");
  });
});
