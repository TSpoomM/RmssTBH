import { describe, expect, it } from "vitest";
import type Highcharts from "highcharts";
import {
  buildDrcBarOptions,
  summarizeByEntity,
} from "@/src/components/dashboard/drcBreakdown";

const row = (name: string, averageDrc: number, totalVolumeTon: number) => ({
  name,
  materialDescription: "m",
  averageDrc,
  totalVolumeTon,
});

describe("buildDrcBarOptions", () => {
  it("sizes bars by DRC on a 0–100 scale and retains net volume in each point", () => {
    const options = buildDrcBarOptions(
      summarizeByEntity([row("A", 50, 1000), row("B", 90, 10)]),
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
