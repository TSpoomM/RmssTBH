import { describe, expect, it } from "vitest";

import {
  fitQuery,
  parseQuery,
  queryChartTypes,
  queryToMetric,
  serializeQuery,
} from "@/src/core/domain/analysis/builder";
import { createAnalysisWidget } from "@/src/core/domain/analysis/widgets";
import {
  parseAnalysisWidgets,
  serializeAnalysisWidget,
} from "@/src/lib/analysisQuery";

describe("chart builder queries", () => {
  it("round-trip through the URL", () => {
    const query = { measure: "tons", measure2: "drc", by: "region" } as const;

    expect(parseQuery(serializeQuery(query))).toEqual(query);
    expect(parseQuery("tons~~monthOfYear~year")).toEqual({
      measure: "tons",
      by: "monthOfYear",
      split: "year",
    });
    expect(parseQuery("nope~~month~")).toBeUndefined();
  });

  it("never split by what they compare by, nor split a second value", () => {
    expect(
      fitQuery({ measure: "tons", by: "region", split: "region" }),
    ).toEqual({ measure: "tons", by: "region" });
    // A split and a second value cannot go together: the split stays.
    expect(
      fitQuery({
        measure: "tons",
        measure2: "drc",
        by: "month",
        split: "year",
      }),
    ).toEqual({ measure: "tons", by: "month", split: "year" });
  });

  it("offer the charts that fit", () => {
    expect(queryChartTypes({ measure: "tons", by: "province" })).toEqual([
      "bar",
      "column",
      "pie",
      "map",
      "table",
      "kpi",
    ]);
    expect(queryChartTypes({ measure: "drc", by: "vendor" })).not.toContain(
      "pie",
    );
    expect(
      queryChartTypes({ measure: "tons", measure2: "drc", by: "region" }),
    ).toEqual(["combo", "table"]);
    expect(queryToMetric({ measure: "drc", by: "month" }).kind).toBe("series");
    expect(queryToMetric({ measure: "tons", by: "factory" }).kind).toBe(
      "ranking",
    );
  });

  it("keep a custom widget in the page URL", () => {
    const widget = createAnalysisWidget("custom", {
      query: { measure: "tons", by: "province", split: "material" },
      chartType: "column",
    })!;
    const [parsed] = parseAnalysisWidgets(serializeAnalysisWidget(widget));

    expect(parsed).toEqual(widget);
    expect(parseAnalysisWidgets("custom.line.2.q=tons~~month~")).toHaveLength(
      1,
    );
  });
});
