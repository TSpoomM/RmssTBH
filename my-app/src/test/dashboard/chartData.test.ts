import { describe, expect, it } from "vitest";

import {
  buildStackedBarData,
  collectMonths,
  formatMonthLabel,
  pivotMonthlySeries,
  weightedMonthlySeries,
} from "@/src/lib/chartData";

describe("collectMonths", () => {
  it("dedupes, drops empty values and sorts ascending", () => {
    expect(
      collectMonths([
        { month: "2025-03" },
        { month: "2025-01" },
        { month: "" },
        { month: "2025-03" },
      ]),
    ).toEqual(["2025-01", "2025-03"]);
  });
});

describe("formatMonthLabel", () => {
  it("returns the input when it is not a year-month", () => {
    expect(formatMonthLabel("invalid")).toBe("invalid");
  });
});

describe("pivotMonthlySeries", () => {
  const rows = [
    { month: "2025-01", factory: "A", value: 1 },
    { month: "2025-03", factory: "A", value: 3 },
    { month: "2025-02", factory: "B", value: 20 },
  ];

  it("aligns values to months and fills gaps with null", () => {
    const series = pivotMonthlySeries(
      rows,
      ["2025-01", "2025-02", "2025-03"],
      (row) => row.factory,
      (row) => `Factory ${row.factory}`,
      (row) => row.value,
    );

    expect(series).toEqual([
      { id: "A", name: "Factory A", data: [1, null, 3] },
      { id: "B", name: "Factory B", data: [null, 20, null] },
    ]);
  });
});

describe("weightedMonthlySeries", () => {
  it("weights values by volume per month", () => {
    const series = weightedMonthlySeries(
      [
        { month: "2025-01", drc: 60, volume: 100 },
        { month: "2025-01", drc: 50, volume: 300 },
        { month: "2025-02", drc: 55, volume: 10 },
      ],
      ["2025-01", "2025-02", "2025-03"],
      (row) => row.drc,
      (row) => row.volume,
      "Overview",
    );

    expect(series.data).toEqual([52.5, 55, null]);
  });

  it("ignores null values and non-positive weights", () => {
    const series = weightedMonthlySeries(
      [
        { month: "2025-01", drc: null, volume: 100 },
        { month: "2025-01", drc: 70, volume: 0 },
      ],
      ["2025-01"],
      (row) => row.drc,
      (row) => row.volume,
      "Overview",
    );

    expect(series.data).toEqual([null]);
  });
});

describe("buildStackedBarData", () => {
  it("orders stacks by total and skips unknown categories", () => {
    const result = buildStackedBarData(
      [
        { factory: "F1", type: "small", ton: 1 },
        { factory: "F1", type: "big", ton: 5 },
        { factory: "F2", type: "big", ton: 2 },
        { factory: "F9", type: "small", ton: 100 },
      ],
      ["F1", "F2"],
      (row) => row.factory,
      (row) => row.type,
      (row) => row.ton,
    );

    expect(result).toEqual({
      categories: ["F1", "F2"],
      series: [
        { name: "big", data: [5, 2] },
        { name: "small", data: [1, 0] },
      ],
    });
  });
});
