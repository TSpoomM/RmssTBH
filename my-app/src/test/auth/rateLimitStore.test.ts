import { beforeEach, describe, expect, it, vi } from "vitest";

const db = vi.hoisted(() => ({
  query: vi.fn(),
}));

vi.mock("@/src/lib/db", () => ({ dbPool: { query: db.query } }));

import { takeSharedRateLimit } from "@/src/core/services/rateLimitStore";
import { rateLimits, resetRateLimits } from "@/src/lib/rateLimit";

describe("takeSharedRateLimit", () => {
  beforeEach(() => {
    db.query.mockReset();
    resetRateLimits();
  });

  it("counts in the database and refuses past the limit", async () => {
    const now = 1_000_000;

    db.query.mockImplementation(async (sql: string) =>
      sql.trim().startsWith("SELECT")
        ? [[{ windowStart: now - 30_000 }]]
        : [{ insertId: rateLimits.export.limit + 1 }],
    );

    expect(await takeSharedRateLimit("export", "1001", now)).toEqual({
      ok: false,
      retryAfter: 30,
    });
    // One upsert counts the call, keyed by API and user.
    const [upsert, args] = db.query.mock.calls[0];

    expect(upsert).toContain("ON DUPLICATE KEY UPDATE");
    expect(args).toEqual(["export:1001", now, now - 60_000, now - 60_000]);
  });

  it("lets a call within the limit through", async () => {
    db.query.mockResolvedValue([{ insertId: 3 }]);

    expect(await takeSharedRateLimit("export", "1001")).toEqual({ ok: true });
    // Within the limit, one statement: no second look-up.
    expect(db.query).toHaveBeenCalledTimes(1);
  });

  it("counts in memory while the table is missing", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    db.query.mockRejectedValue(
      Object.assign(new Error("no table"), { code: "ER_NO_SUCH_TABLE" }),
    );
    const now = 2_000_000;

    for (let call = 0; call < rateLimits.export.limit; call++) {
      expect((await takeSharedRateLimit("export", "1001", now)).ok).toBe(true);
    }
    expect((await takeSharedRateLimit("export", "1001", now)).ok).toBe(false);
  });
});
