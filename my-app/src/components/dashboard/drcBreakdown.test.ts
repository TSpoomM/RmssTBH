import { describe, expect, it } from "vitest";
import { summarizeByEntity } from "@/src/components/dashboard/drcBreakdown";

const row = (name: string, averageDrc: number, totalVolumeTon: number) => ({
  name,
  materialDescription: "m",
  averageDrc,
  totalVolumeTon,
});

describe("summarizeByEntity", () => {
  it("ranks entities by weighted average DRC, highest first", () => {
    const result = summarizeByEntity([
      row("A", 50, 1000),
      row("B", 62, 10),
      row("C", 58, 500),
      row("C", 60, 500),
    ]);

    expect(result.map((item) => item.name)).toEqual(["B", "C", "A"]);
    expect(result[1].averageDrc).toBe(59);
  });
});
