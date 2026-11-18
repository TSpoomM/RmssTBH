import type { AnalysisWidgetView } from "@/src/core/models/analysis";

import { describe, expect, it } from "vitest";

import { createAnalysisWidget } from "@/src/core/domain/analysis/widgets";
import {
  getAnalysisMetric,
  getMetricChartTypes,
} from "@/src/core/domain/analysis/metrics";
import { buildAnalysisWorkbook } from "@/src/lib/export/reports/analysis";
import { createReportContext } from "@/src/lib/export/reports/context";

const widget = (metricId: string, chartType: string) =>
  createAnalysisWidget(metricId, {
    chartType: chartType as never,
  })!;

const ranking = {
  kind: "ranking" as const,
  items: [
    { name: "สุราษฎร์ธานี", value: 60, code: "84" },
    { name: "ยะลา", value: 40, code: "95" },
  ],
  summary: 100,
  entityCount: 2,
};

const items: AnalysisWidgetView[] = [
  { widget: widget("volume-by-province", "map"), dataset: ranking },
  {
    widget: widget("drc-monthly", "line"),
    dataset: {
      kind: "series",
      categories: ["ม.ค. 68", "ก.พ. 68"],
      series: [{ name: "Yala (H2)", data: [55.5, null] }],
      summary: 55.5,
      entityCount: 1,
    },
  },
  { widget: widget("volume-by-region", "pie"), dataset: ranking },
  { widget: widget("volume-by-factory", "kpi"), dataset: ranking },
  { widget: widget("volume-by-province", "table"), dataset: null },
];

const build = () =>
  buildAnalysisWorkbook(
    items,
    createReportContext({}, "th", new Map(), false),
    new Map(),
  );

describe("map widgets", () => {
  it("are offered for area rankings only", () => {
    expect(
      getMetricChartTypes(getAnalysisMetric("volume-by-province")!),
    ).toContain("map");
    expect(
      getMetricChartTypes(getAnalysisMetric("drc-by-district")!),
    ).toContain("map");
    expect(
      getMetricChartTypes(getAnalysisMetric("volume-by-vendor")!),
    ).not.toContain("map");
    expect(
      getMetricChartTypes(getAnalysisMetric("volume-monthly")!),
    ).not.toContain("map");
  });
});

describe("analysis Excel export", () => {
  it("charts each widget as it shows, a map as bars", () => {
    const { charts } = build();

    expect(charts.map((chart) => [chart.title, chart.type])).toEqual([
      ["ปริมาณการรับยางตามจังหวัด", "bar"],
      [expect.any(String), "column"],
      [expect.any(String), "pie"],
    ]);
    // The series is drawn as a line.
    expect(charts[1].series[0].kind).toBe("line");
  });

  it("writes each widget's table, percentages as fractions", () => {
    const { workbook } = build();
    const sheet = workbook.worksheets[0];
    const values = sheet
      .getSheetValues()
      .flatMap((row) => (Array.isArray(row) ? row.slice(1) : []));

    expect(values).toContain("1. ปริมาณการรับยางตามจังหวัด");
    expect(values).toContain("สุราษฎร์ธานี");
    // 55.5% of DRC.
    expect(values).toContain(0.555);
    // A widget whose data failed says so instead of a table.
    expect(values).toContain("ไม่มีข้อมูลตามตัวกรองนี้");
  });
});
