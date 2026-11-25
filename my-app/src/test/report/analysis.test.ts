import type { AnalysisWidgetView } from "@/src/core/models/analysis";

import { describe, expect, it } from "vitest";

import {
  createAnalysisWidget,
  resolveWidgetMetric,
} from "@/src/core/domain/analysis/widgets";
import {
  getAnalysisMetric,
  getMetricChartTypes,
} from "@/src/core/domain/analysis/metrics";
import { buildAnalysisWorkbook } from "@/src/lib/export/reports/analysis";
import { createReportContext } from "@/src/lib/export/reports/context";
import {
  layoutSheet,
  parseSheetPlace,
  serializeSheetPlace,
} from "@/src/lib/export/sheetLayout";
import { getWidgetTitle } from "@/src/components/pages/analysis/metricPresentation";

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

    expect(values).toContain("ปริมาณการรับยางตามจังหวัด");
    expect(values).toContain("สุราษฎร์ธานี");
    // 55.5% of DRC.
    expect(values).toContain(0.555);
    // A widget whose data failed says so instead of a table.
    expect(values).toContain("ไม่มีข้อมูลตามตัวกรองนี้");
  });
});

describe("analysis Excel export laid out on the sheet", () => {
  const context = () => createReportContext({}, "th", new Map(), false);

  it("writes each table where its block is, so the preview matches", () => {
    const { workbook, charts } = build();
    const sheet = workbook.worksheets[0];
    const blocks = layoutSheet(items, [], "th");

    blocks.forEach((block) => {
      const { widget } = items[block.index];
      const title = sheet.getCell(block.table.row, block.table.col).value;

      expect(title).toBe(
        getWidgetTitle(widget, resolveWidgetMetric(widget)!, "th"),
      );
    });
    // The map's ranking: its header row right under the block's lines, its
    // last row where the block ends, and its chart where its box is.
    const [map] = blocks;
    const header = map.table.row + map.shape.lines;

    expect(sheet.getCell(header, map.table.col).value).toBe("อันดับ");
    expect(charts[0].series[0].values.top).toBe(header + 1);
    expect(charts[0].series[0].values.bottom).toBe(
      map.table.row + map.table.h - 1,
    );
    expect(charts[0].anchor).toEqual({
      col: map.chart!.col - 1,
      row: map.chart!.row - 1,
      width: map.chart!.w,
      height: map.chart!.h,
    });
    // Laid out one under another, each chart beside its table.
    expect(map.chart!.col).toBeGreaterThan(map.table.col + map.table.w);
    expect(blocks[1].table.row).toBeGreaterThanOrEqual(
      map.chart!.row + map.chart!.h,
    );
  });

  it("puts tables and charts where they were placed", () => {
    const placed: AnalysisWidgetView[] = [
      {
        ...items[1],
        widget: {
          ...items[1].widget,
          sheet: {
            table: { col: 12, row: 8 },
            chart: { col: 2, row: 8, w: 9, h: 14 },
          },
        },
      },
    ];
    const { workbook, charts } = buildAnalysisWorkbook(
      placed,
      context(),
      new Map(),
    );
    const sheet = workbook.worksheets[0];

    expect(typeof sheet.getCell(8, 12).value).toBe("string");
    expect(charts[0].anchor).toEqual({ col: 1, row: 7, width: 9, height: 14 });
  });

  it("moves a box down rather than cover another", () => {
    const blocks = layoutSheet(
      [
        {
          ...items[0],
          widget: {
            ...items[0].widget,
            sheet: { table: { col: 2, row: 5 } },
          },
        },
        {
          ...items[1],
          widget: {
            ...items[1].widget,
            sheet: {
              table: { col: 3, row: 6 },
              chart: { col: 20, row: 5, w: 8, h: 16 },
            },
          },
        },
      ],
      [],
      "th",
    );

    expect(blocks[1].table.row).toBeGreaterThan(
      blocks[0].table.row + blocks[0].table.h,
    );
  });

  it("keeps the places in the URL", () => {
    const place = {
      table: { col: 3, row: 12 },
      chart: { col: 9, row: 12, w: 8, h: 16 },
    };

    expect(parseSheetPlace(serializeSheetPlace(place))).toEqual(place);
    expect(parseSheetPlace("4-20")).toEqual({ table: { col: 4, row: 20 } });
    expect(parseSheetPlace("x")).toBeUndefined();
  });
});
