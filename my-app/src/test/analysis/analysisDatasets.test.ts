import { describe, expect, it } from "vitest";

import { getAnalysisMetric } from "@/src/core/domain/analysisMetrics";
import {
  buildRanking,
  buildSeries,
} from "@/src/core/services/analysis/analysisMetric.service";

const volume = getAnalysisMetric("volume-monthly")!;
const drc = getAnalysisMetric("drc-monthly")!;
const drcByFactory = getAnalysisMetric("drc-by-factory")!;

const row = (month: string, key: string, value: number, weight?: number) => ({
  month,
  key,
  name: key,
  value,
  weight,
});

describe("buildSeries", () => {
  it("adds volumes up per quarter and weights averages by volume", () => {
    const rows = [
      row("2025-01", "A", 10, 100),
      row("2025-02", "A", 20, 300),
      row("2025-04", "A", 30, 100),
    ];

    expect(
      buildSeries(
        rows,
        volume,
        { limit: 10, period: "quarter", summary: "total" },
        "en",
      ).series[0].data,
    ).toEqual([30, 30]);
    expect(
      buildSeries(
        rows,
        drc,
        { limit: 10, period: "quarter", summary: "latest" },
        "en",
      ).series[0].data,
    ).toEqual([17.5, 30]);
  });

  it("draws one line per year over the months, to compare years", () => {
    const rows = [
      row("2024-01", "total", 5),
      row("2024-03", "total", 7),
      row("2025-01", "total", 6),
      row("2025-02", "total", 8),
    ];
    const dataset = buildSeries(
      rows,
      volume,
      { limit: 10, period: "month", split: "year", summary: "total" },
      "th",
    );

    expect(dataset.series.map((line) => line.name)).toEqual(["2567", "2568"]);
    expect(dataset.categories).toHaveLength(3);
    expect(dataset.series[0].data).toEqual([5, null, 7]);
    expect(dataset.series[1].data).toEqual([6, 8, null]);
    expect(dataset.summary).toBe(26);
    // Only the latest years fit the limit; the headline still counts them all.
    expect(
      buildSeries(
        rows,
        volume,
        { limit: 1, period: "quarter", split: "year", summary: "total" },
        "en",
      ),
    ).toMatchObject({
      categories: ["Q1"],
      series: [{ name: "2025", data: [14] }],
      summary: 26,
    });
  });

  it("labels quarters and years in the reader's calendar", () => {
    const rows = [row("2025-02", "A", 1)];

    expect(
      buildSeries(
        rows,
        volume,
        { limit: 10, period: "quarter", summary: "total" },
        "en",
      ).categories,
    ).toEqual(["Q1/25"]);
    expect(
      buildSeries(
        rows,
        volume,
        { limit: 10, period: "year", summary: "total" },
        "th",
      ).categories,
    ).toEqual(["2568"]);
  });

  it("keeps the largest series and summarises all of them", () => {
    const rows = [
      row("2025-01", "A", 5),
      row("2025-01", "B", 50),
      row("2025-02", "B", 10),
    ];
    const dataset = buildSeries(
      rows,
      volume,
      { limit: 1, period: "month", summary: "latest" },
      "en",
    );

    expect(dataset.series.map((entry) => entry.name)).toEqual(["B"]);
    expect(dataset.entityCount).toBe(2);
    expect(dataset.summary).toBe(10);
    expect(
      buildSeries(
        rows,
        volume,
        { limit: 1, period: "month", summary: "average" },
        "en",
      ).summary,
    ).toBe(32.5);
  });
});

describe("buildRanking", () => {
  const rows = [
    { name: "B", value: 60, weight: 1 },
    { name: "A", value: 70, weight: 3 },
    { name: "C", value: 50, weight: 1 },
  ];

  it("sorts as asked before cutting to the limit", () => {
    expect(
      buildRanking(rows, drcByFactory, { limit: 2, sort: "desc" }).items.map(
        (item) => item.name,
      ),
    ).toEqual(["A", "B"]);
    expect(
      buildRanking(rows, drcByFactory, { limit: 2, sort: "asc" }).items.map(
        (item) => item.name,
      ),
    ).toEqual(["C", "B"]);
    expect(
      buildRanking(rows, drcByFactory, { limit: 3, sort: "name" }).items.map(
        (item) => item.name,
      ),
    ).toEqual(["A", "B", "C"]);
  });

  it("weights the summary over every entity", () => {
    expect(
      buildRanking(rows, drcByFactory, { limit: 1, sort: "desc" }).summary,
    ).toBe(64);
  });
});
