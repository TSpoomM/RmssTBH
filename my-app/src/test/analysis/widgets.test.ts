import { describe, expect, it } from "vitest";

import { getAnalysisMetric } from "@/src/core/domain/analysis/metrics";
import {
  createAnalysisWidget,
  defaultWidgetSettings,
  getWidgetDataKey,
  maxAnalysisWidgets,
  mergeWidgetFilter,
} from "@/src/core/domain/analysis/widgets";
import {
  buildAnalysisQuery,
  parseAnalysisWidgets,
  sanitizeAnalysisQuery,
  serializeAnalysisWidget,
} from "@/src/lib/analysisQuery";

const defaults = (metricId: string) =>
  defaultWidgetSettings(getAnalysisMetric(metricId)!);

describe("parseAnalysisWidgets", () => {
  it("reads metric, chart type and span from each entry", () => {
    const widgets = parseAnalysisWidgets([
      "volume-monthly.line.2",
      "volume-by-factory.pie.1",
    ]);

    expect(widgets).toEqual([
      {
        metricId: "volume-monthly",
        chartType: "line",
        span: 6,
        settings: defaults("volume-monthly"),
      },
      {
        metricId: "volume-by-factory",
        chartType: "pie",
        span: 3,
        settings: defaults("volume-by-factory"),
      },
    ]);
  });

  it("drops unknown metrics and falls back to the default chart type", () => {
    const widgets = parseAnalysisWidgets([
      "not-a-metric.line.2",
      // A pie cannot show averages, so drc-by-factory falls back to its default.
      "drc-by-factory.pie.1",
    ]);

    expect(widgets).toEqual([
      {
        metricId: "drc-by-factory",
        chartType: "bar",
        span: 3,
        settings: defaults("drc-by-factory"),
      },
    ]);
  });

  it("respects a metric's own chart list", () => {
    // Each test in test-average uses a different unit, so it offers no summary
    // tile and leads with a table.
    expect(parseAnalysisWidgets(["test-average.kpi.1"])[0].chartType).toBe(
      "table",
    );
  });

  it("caps the widget count", () => {
    const widgets = parseAnalysisWidgets(
      Array.from(
        { length: maxAnalysisWidgets + 3 },
        () => "volume-monthly.line.1",
      ),
    );

    expect(widgets).toHaveLength(maxAnalysisWidgets);
  });

  it("ignores settings a metric cannot use", () => {
    // %DRC cannot be added up, and the vendor dependency has no material split.
    const [drc, dependency] = parseAnalysisWidgets([
      "drc-monthly.kpi.2.k=total",
      "vendor-dependency-monthly.line.2.g=material;l=7",
    ]);

    expect(drc.settings.summary).toBe("latest");
    expect(dependency.settings.split).toBe("factory");
    expect(dependency.settings.limit).toBe(10);
  });
});

describe("serializeAnalysisWidget", () => {
  it("round-trips every setting, including text that looks like the format", () => {
    const widget = createAnalysisWidget("drc-monthly", {
      chartType: "line",
      span: 4,
      settings: {
        ...defaults("drc-monthly"),
        title: "DRC; Q.1 = 50% | test",
        limit: 5,
        period: "quarter",
        split: "material",
        summary: "average",
        dataLabels: true,
        averageLine: true,
        target: 62.5,
        height: "lg",
        filter: {
          factoryCodes: ["01", "02"],
          materialDescriptions: ["RSS 3|A"],
          fromDate: "2025-01-01",
          toDate: "2025-06-30",
        },
      },
    })!;
    const value = serializeAnalysisWidget(widget);

    expect(parseAnalysisWidgets([value])).toEqual([widget]);
  });

  it("keeps a default widget as short as before", () => {
    expect(serializeAnalysisWidget(createAnalysisWidget("drc-monthly")!)).toBe(
      "drc-monthly.line.2",
    );
  });
});

describe("buildAnalysisQuery", () => {
  it("keeps filter params and writes one param per widget", () => {
    const query = buildAnalysisQuery(
      [
        createAnalysisWidget("volume-monthly")!,
        createAnalysisWidget("volume-by-material", { chartType: "pie" })!,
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
      span: 6,
      settings: defaults("drc-monthly"),
    });
  });

  it("returns null for an unknown metric", () => {
    expect(createAnalysisWidget("nope")).toBeNull();
  });
});

describe("widget data", () => {
  it("shares data between widgets that only look different", () => {
    const line = createAnalysisWidget("drc-monthly")!;
    const titled = {
      ...line,
      chartType: "kpi" as const,
      settings: { ...line.settings, title: "x", target: 60 },
    };
    const quarterly = {
      ...line,
      settings: { ...line.settings, period: "quarter" as const },
    };

    expect(getWidgetDataKey(titled)).toBe(getWidgetDataKey(line));
    expect(getWidgetDataKey(quarterly)).not.toBe(getWidgetDataKey(line));
  });

  it("lays a widget's own filter over the page filter", () => {
    expect(
      mergeWidgetFilter(
        {
          factoryCodes: ["01"],
          provinces: ["Songkhla"],
          fromDate: "2025-01-01",
        },
        { factoryCodes: ["02"], toDate: "2025-03-31" },
      ),
    ).toEqual({
      factoryCodes: ["02"],
      provinces: ["Songkhla"],
      fromDate: "2025-01-01",
      toDate: "2025-03-31",
    });
  });
});

describe("sanitizeAnalysisQuery", () => {
  it("keeps only the params this page understands", () => {
    const query = sanitizeAnalysisQuery(
      "?factory=01&material=RSS3&from=2025-01-17&to=2025-06-23&w=drc-monthly.line.2.p=year&evil=1",
    );
    const params = new URLSearchParams(query);

    expect(params.get("factory")).toBe("01");
    expect(params.get("material")).toBe("RSS3");
    expect(params.get("from")).toBe("2025-01-17");
    expect(params.get("to")).toBe("2025-06-23");
    expect(params.getAll("w")).toEqual(["drc-monthly.line.2.p=year"]);
    expect(params.has("evil")).toBe(false);
  });
});
