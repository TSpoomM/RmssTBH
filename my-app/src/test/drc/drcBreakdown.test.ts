import type Highcharts from "highcharts";

import { describe, expect, it } from "vitest";

import { DrcBreakdown } from "@/src/components/drc/drcBreakdown";
import { DrcSummary } from "@/src/core/domain/drcSummary";

const row = (name: string, averageDrc: number, totalVolumeTon: number) => ({
  name,
  materialDescription: "m",
  averageDrc,
  totalVolumeTon,
});

describe("buildDrcBarOptions", () => {
  it("sizes bars by DRC on a 0–100 scale and retains net volume in each point", () => {
    const options = DrcBreakdown.buildBarOptions(
      DrcSummary.summarizeByEntity([row("A", 50, 1000), row("B", 90, 10)]),
      "A",
      () => undefined,
      "Average %DRC",
      "ton",
    );
    const series = options.series?.[0] as
      | Highcharts.SeriesBarOptions
      | undefined;

    expect(options.yAxis).toEqual(
      expect.objectContaining({ min: 0, max: 100 }),
    );
    expect(series?.type).toBe("bar");
    if (series?.type !== "bar") return;
    expect(series.data).toEqual([
      expect.objectContaining({ name: "B", y: 90, custom: { volumeTon: 10 } }),
      expect.objectContaining({
        name: "A",
        y: 50,
        custom: { volumeTon: 1000 },
      }),
    ]);
  });
});

describe("summarizeByEntity", () => {
  it("ranks entities by weighted average DRC, highest first", () => {
    const result = DrcSummary.summarizeByEntity([
      row("A", 50, 1000),
      row("B", 62, 10),
      row("C", 58, 500),
      row("C", 60, 500),
    ]);

    expect(result.map((item) => item.name)).toEqual(["B", "C", "A"]);
    expect(result[1].averageDrc).toBe(59);
  });
});

describe("summarizeDrcPeriod", () => {
  it("uses all filtered material rows for the weighted average, volume, and factory ranking", () => {
    const result = DrcSummary.summarizePeriod([
      row("Factory A", 50, 100),
      row("Factory A", 70, 100),
      row("Factory B", 80, 10),
      row("Factory C", 55, 100),
    ]);

    expect(result.averageDrc).toBeCloseTo(
      (50 * 100 + 70 * 100 + 80 * 10 + 55 * 100) / 310,
    );
    expect(result.totalVolumeTon).toBe(310);
    expect(result.highest?.name).toBe("Factory B");
    expect(result.lowest?.name).toBe("Factory C");
  });

  it("does not invent a DRC percentage when the selected period has no results", () => {
    const result = DrcSummary.summarizePeriod([]);

    expect(result.averageDrc).toBeNull();
    expect(result.totalVolumeTon).toBe(0);
    expect(result.highest).toBeUndefined();
    expect(result.lowest).toBeUndefined();
  });
});
