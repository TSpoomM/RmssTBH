import { beforeEach, describe, expect, it } from "vitest";

import {
  rateLimits,
  resetRateLimits,
  takeRateLimit,
} from "@/src/lib/rateLimit";

describe("takeRateLimit", () => {
  beforeEach(() => resetRateLimits());

  it("lets a user call up to the limit in a window, then refuses", () => {
    const { limit } = rateLimits.export;
    const now = 1_000_000;

    for (let call = 0; call < limit; call++) {
      expect(takeRateLimit("export", "u1", now + call).ok).toBe(true);
    }
    expect(takeRateLimit("export", "u1", now + limit)).toEqual({
      ok: false,
      retryAfter: 60,
    });
  });

  it("counts each user and each API apart", () => {
    const now = 2_000_000;

    for (let call = 0; call < rateLimits.export.limit; call++) {
      takeRateLimit("export", "u1", now);
    }
    expect(takeRateLimit("export", "u1", now).ok).toBe(false);
    expect(takeRateLimit("export", "u2", now).ok).toBe(true);
    expect(takeRateLimit("preview", "u1", now).ok).toBe(true);
  });

  it("starts again once the window is over", () => {
    const now = 3_000_000;
    const { limit, windowMs } = rateLimits.export;

    for (let call = 0; call < limit; call++) takeRateLimit("export", "u1", now);
    expect(takeRateLimit("export", "u1", now + windowMs - 1).ok).toBe(false);
    expect(takeRateLimit("export", "u1", now + windowMs).ok).toBe(true);
  });
});
