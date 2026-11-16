import { describe, expect, it } from "vitest";

import { parseTopRank, topRankOptions } from "@/src/lib/dashboard/rank";

describe("parseTopRank", () => {
  it("accepts only the supported rank counts", () => {
    expect(topRankOptions.map((count) => parseTopRank(String(count)))).toEqual(
      topRankOptions,
    );
    expect(parseTopRank("4")).toBe(10);
    expect(parseTopRank("200")).toBe(10);
    expect(parseTopRank(undefined)).toBe(10);
  });
});
