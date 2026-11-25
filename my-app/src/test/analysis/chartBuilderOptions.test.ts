import { describe, expect, it } from "vitest";

import { analysisMetrics } from "@/src/core/domain/analysis/metrics";
import {
  chartDimensionOptions,
  chartMeasureOptions,
  getChartAxes,
  getChartMetricId,
  getChartTypes,
} from "@/src/components/pages/analysis/chartBuilderOptions";

describe("chart builder", () => {
  it("offers every existing metric through a value and comparison", () => {
    const ids = chartMeasureOptions("en").flatMap(({ id: measure }) =>
      chartDimensionOptions(measure, "en").map(({ id: dimension }) =>
        getChartMetricId(measure, dimension),
      ),
    );

    expect(new Set(ids)).toEqual(
      new Set(analysisMetrics.map((metric) => metric.id)),
    );
  });

  it("only offers chart types supported by the selected data", () => {
    expect(getChartTypes("volume", "factory")).toContain("pie");
    expect(getChartTypes("drc", "factory")).not.toContain("pie");
    expect(getChartTypes("drc", "month")).toContain("line");
  });

  it("lets %DRC be compared by the same things as volume", () => {
    const dimensions = (measure: "volume" | "drc") =>
      chartDimensionOptions(measure, "en").map(({ id }) => id);

    expect(dimensions("drc")).toEqual(dimensions("volume"));
  });

  it("puts the measure on the horizontal axis for bar charts", () => {
    expect(getChartAxes("volume", "factory", "bar", "en")).toEqual({
      horizontal: "Purchase volume",
      vertical: "Factory",
    });
  });
});
