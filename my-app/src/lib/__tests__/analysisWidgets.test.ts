import { describe, expect, it } from "vitest";
import {
  buildAnalysisQuery,
  createAnalysisWidget,
  maxAnalysisWidgets,
  parseAnalysisWidgets,
  sanitizeAnalysisQuery,
} from "@/src/lib/analysisWidgets";

describe("parseAnalysisWidgets", () => {
  it("reads metric, chart type and span from each entry", () => {
    const widgets = parseAnalysisWidgets([
      "volume-monthly.line.2",
      "volume-by-factory.pie.1",
    ]);

    expect(widgets).toEqual([
      { metricId: "volume-monthly", chartType: "line", span: 2 },
      { metricId: "volume-by-factory", chartType: "pie", span: 1 },
    ]);
  });

  it("drops unknown metrics and falls back to the default chart type", () => {
    const widgets = parseAnalysisWidgets([
      "not-a-metric.line.2",
      // A pie cannot show averages, so drc-by-factory falls back to its default.
      "drc-by-factory.pie.1",
    ]);

    expect(widgets).toEqual([
      { metricId: "drc-by-factory", chartType: "bar", span: 1 },
    ]);
  });

  it("respects a metric's own chart list", () => {
    // Each test in test-average uses a different unit, so it offers no summary
    // tile and leads with a table.
    expect(parseAnalysisWidgets(["test-average.kpi.1"])).toEqual([
      { metricId: "test-average", chartType: "table", span: 1 },
    ]);
  });

  it("caps the widget count", () => {
    const widgets = parseAnalysisWidgets(
      Array.from({ length: maxAnalysisWidgets + 3 }, () => "volume-monthly.line.1"),
    );

    expect(widgets).toHaveLength(maxAnalysisWidgets);
  });
});

describe("buildAnalysisQuery", () => {
  it("keeps filter params and writes one param per widget", () => {
    const query = buildAnalysisQuery(
      [
        { metricId: "volume-monthly", chartType: "line", span: 2 },
        { metricId: "volume-by-material", chartType: "pie", span: 1 },
      ],
      new URLSearchParams("factory=01&factory=02&w=stale.line.1"),
    );
    const params = new URLSearchParams(query);

    expect(params.getAll("factory")).toEqual(["01", "02"]);
    expect(params.getAll("w")).toEqual([
      "volume-monthly.line.2",
      "volume-by-material.pie.1",
    ]);
    // The separator must survive urlencoding, so shared links stay readable.
    expect(query).toContain("w=volume-monthly.line.2");
  });
});

describe("createAnalysisWidget", () => {
  it("defaults a monthly metric to a full-width line chart", () => {
    expect(createAnalysisWidget("drc-monthly")).toEqual({
      metricId: "drc-monthly",
      chartType: "line",
      span: 2,
    });
  });

  it("returns null for an unknown metric", () => {
    expect(createAnalysisWidget("nope")).toBeNull();
  });
});

describe("sanitizeAnalysisQuery", () => {
  it("keeps only the params this page understands", () => {
    const query = sanitizeAnalysisQuery(
      "?factory=01&material=RSS3&from=2025-01-17&to=2025-06-23&w=drc-monthly.line.2&evil=1",
    );
    const params = new URLSearchParams(query);

    expect(params.get("factory")).toBe("01");
    expect(params.get("material")).toBe("RSS3");
    expect(params.get("from")).toBe("2025-01-17");
    expect(params.get("to")).toBe("2025-06-23");
    expect(params.getAll("w")).toEqual(["drc-monthly.line.2"]);
    expect(params.has("evil")).toBe(false);
  });
});
