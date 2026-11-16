import { describe, expect, it } from "vitest";

import { cached, clearQueryCache, deepFreeze } from "@/src/lib/queryCache";

describe("query cache", () => {
  it("shares one value between callers, frozen so none can change it for the others", async () => {
    clearQueryCache();
    let loads = 0;
    const load = async () => {
      loads += 1;

      return [
        [
          { name: "Yala", volume: 3 },
          { name: "Trang", volume: 2 },
        ],
        { meta: true },
      ];
    };
    const [first, second] = await Promise.all([
      cached("key", load),
      cached("key", load),
    ]);

    expect(loads).toBe(1);
    expect(second).toBe(first);
    expect(Object.isFrozen(first)).toBe(true);
    expect(() => {
      (first[0] as { name: string }[]).sort((a, b) =>
        a.name.localeCompare(b.name),
      );
    }).toThrow(TypeError);
    expect(() => {
      (first[0] as { name: string }[])[0].name = "Other";
    }).toThrow(TypeError);
  });

  it("leaves class instances (dates, column definitions) unfrozen", () => {
    const date = new Date(0);
    const frozen = deepFreeze({ date, rows: [{ a: 1 }] });

    expect(Object.isFrozen(frozen.rows[0])).toBe(true);
    expect(Object.isFrozen(date)).toBe(false);
  });

  it("does not keep failed loads", async () => {
    clearQueryCache();
    await expect(
      cached("failing", () => Promise.reject(new Error("down"))),
    ).rejects.toThrow("down");
    await expect(cached("failing", async () => "ok")).resolves.toBe("ok");
  });
});
