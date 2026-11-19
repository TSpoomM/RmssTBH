import type { AnalysisQuery } from "@/src/core/domain/analysis/builder";

import { describe, expect, it } from "vitest";

import {
  fitQuery,
  newValue,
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

const tons = newValue("tons", 0);
const drcLine = newValue("drc", 1, tons);

describe("chart builder queries", () => {
  it("round-trip through the URL", () => {
    const query: AnalysisQuery = {
      values: [
        tons,
        drcLine,
        { measure: "vendors", kind: "line", axis: "left" },
      ],
      by: "region",
    };

    expect(parseQuery(serializeQuery(query))).toEqual(query);
    expect(parseQuery("tons-c-l~monthOfYear~year")).toEqual({
      values: [tons],
      by: "monthOfYear",
      split: "year",
    });
    expect(parseQuery("nope-c-l~month~")).toBeUndefined();
  });

  it("read the first format, a measure and a second one", () => {
    expect(parseQuery("tons~drc~region~")).toEqual({
      values: [tons, drcLine],
      by: "region",
    });
  });

  it("put a second value in another unit on the right axis", () => {
    expect(drcLine).toEqual({ measure: "drc", kind: "line", axis: "right" });
    // Two counts share an axis.
    expect(newValue("lines", 1, newValue("vendors", 0)).axis).toBe("left");
  });

  it("never split by the X axis, nor split several values", () => {
    expect(fitQuery({ values: [tons], by: "region", split: "region" })).toEqual(
      { values: [tons], by: "region" },
    );
    expect(
      fitQuery({ values: [tons, drcLine], by: "month", split: "year" }),
    ).toEqual({ values: [tons, drcLine], by: "month" });
    // The same measure twice is drawn once.
    expect(fitQuery({ values: [tons, tons], by: "month" }).values).toEqual([
      tons,
    ]);
  });

  it("offer any chart for any data, like a spreadsheet", () => {
    const byProvince = queryChartTypes({ values: [tons], by: "province" });

    // Bars first; every free type; a map, as provinces are areas.
    expect(byProvince[0]).toBe("bar");
    expect(byProvince).toEqual(
      expect.arrayContaining([
        "column",
        "stacked",
        "percent",
        "line",
        "area",
        "scatter",
        "pie",
        "donut",
        "map",
        "table",
        "kpi",
      ]),
    );
    // An average can be drawn as a pie too, if the person wants one.
    expect(
      queryChartTypes({ values: [newValue("drc", 0)], by: "vendor" }),
    ).toContain("pie");
    // No map where the X axis is not areas.
    expect(
      queryChartTypes({ values: [newValue("drc", 0)], by: "vendor" }),
    ).not.toContain("map");
    // Two values: a combo first, and every other type, but no map.
    const twoValues = queryChartTypes({
      values: [tons, drcLine],
      by: "region",
    });

    expect(twoValues[0]).toBe("combo");
    expect(twoValues).toContain("scatter");
    expect(twoValues).toContain("stacked");
    expect(twoValues).not.toContain("map");
    expect(queryChartTypes({ values: [tons], by: "month" })[0]).toBe("line");
    expect(queryToMetric({ values: [tons], by: "month" }).kind).toBe("series");
    expect(queryToMetric({ values: [tons], by: "factory" }).kind).toBe(
      "ranking",
    );
  });

  it("keep a custom widget in the page URL", () => {
    const widget = createAnalysisWidget("custom", {
      query: { values: [tons], by: "province", split: "material" },
      chartType: "column",
    })!;
    const [parsed] = parseAnalysisWidgets(serializeAnalysisWidget(widget));

    expect(parsed).toEqual(widget);
    expect(
      parseAnalysisWidgets("custom.line.2.q=tons-c-l~month~"),
    ).toHaveLength(1);
  });
});
