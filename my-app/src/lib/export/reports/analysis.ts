import type { Worksheet } from "exceljs";
import type { ChartSpec } from "@/src/lib/export/charts";
import type {
  AnalysisDataset,
  AnalysisMetricModel,
  AnalysisRankingDataset,
  AnalysisSeriesDataset,
  AnalysisWidgetModel,
  AnalysisWidgetView,
} from "@/src/core/models/analysis";
import type { ReportContext } from "./context";
import type { AnalysisReportDataset } from "@/src/core/models/analysis";
import type { VolumeDrc, YearMonths } from "@/src/core/models/report";

import { describeFilter, excelDate } from "./context";

import {
  addDataBars,
  addSheet,
  colors,
  columnRange,
  createWorkbook,
  formats,
  seriesColor,
  writeHeading,
  writeTable,
  writeTitle,
} from "@/src/lib/export/workbook";
import {
  formatMetricValue,
  getMetricDescription,
  getMetricUnitText,
  getMetricValueSuffix,
  getSummaryLabel,
  getWidgetTitle,
  describeWidgetPeriod,
} from "@/src/components/analysis/metricPresentation";
import { resolveWidgetMetric } from "@/src/core/domain/analysis/widgets";
import { getDictionary } from "@/src/i18n/dictionary";
import { thaiRegionLabel } from "@/src/core/domain/areas/regions";

// Columns the sheet is laid out on: a ranking's rank, the names, then the
// values.
const rankWidth = 7;
const nameWidth = 34;
const valueWidth = 14;
const sheetColumns = 30;
// A chart's size in cells, and the rows a widget takes at least, so the
// next widget starts below its chart.
const chartWidth = 9;
const chartHeight = 16;

// A table or a report table is written as its table alone.
const drawsNoChart = (widget: AnalysisWidgetModel) =>
  widget.chartType === "table" || widget.chartType === "report";

// A chart's size in cells, from its box on the canvas where it has one: a
// cell is about 100 pixels across (a value column) and 20 down.
const chartSize = (widget: AnalysisWidgetModel) =>
  widget.frame
    ? {
        width: Math.min(Math.max(Math.round(widget.frame.w / 10), 5), 16),
        height: Math.min(Math.max(Math.round(widget.frame.h / 2), 10), 36),
      }
    : { width: chartWidth, height: chartHeight };

// Percentages are stored as fractions, so Excel shows and sums them as
// percentages; tons and plain numbers as they are.
const cellValue = (metric: AnalysisMetricModel, value: number | null) =>
  value === null ? null : metric.unit === "percent" ? value / 100 : value;

const valueFormat = (metric: AnalysisMetricModel) =>
  metric.unit === "percent"
    ? "0.00%"
    : metric.unit === "ton"
      ? formats.tons
      : formats.decimal;

const axisFormat = (metric: AnalysisMetricModel) =>
  metric.unit === "percent" ? "0%" : "#,##0";

/**
 * The custom analysis page as an Excel report in the reports' style: the
 * page title and filter, then each widget in order with its title, headline
 * number and data table, and beside the table a native chart of the type
 * the widget shows (a map widget as horizontal bars, a table or summary
 * widget without one).
 */
export const buildAnalysisWorkbook = (
  items: AnalysisWidgetView[],
  { language, text, notes }: ReportContext,
  factoryLabels: Map<string, string>,
  /** The canvas's own title, in place of the default. */
  title?: string,
) => {
  const t = text.analysis;
  const analysis = getDictionary(language).analysis;
  const workbook = createWorkbook();
  const charts: ChartSpec[] = [];
  const sheet = addSheet(workbook, t.sheet, [
    rankWidth,
    nameWidth,
    ...Array.from({ length: sheetColumns }, () => valueWidth),
  ]);
  let row = writeTitle(sheet, title || t.title, notes);

  if (!items.length) {
    sheet.getCell(row, 1).value = t.noWidgets;

    return { workbook, charts };
  }

  const note = (line: string) => {
    const cell = sheet.getCell(row, 1);

    cell.value = line;
    cell.font = { size: 9, italic: true, color: { argb: `FF${colors.muted}` } };
    row += 1;
  };

  items.forEach(({ widget, dataset }, index) => {
    const metric = resolveWidgetMetric(widget);

    if (!metric) return;
    const start = row;
    const title = getWidgetTitle(widget, metric, language);

    row = writeHeading(sheet, row, `${index + 1}. ${title}`);
    const description = getMetricDescription(metric, language);

    if (description) note(description);
    const { currentYear, lastMonths, ...ownFilter } = widget.settings.filter;
    const period = describeWidgetPeriod({ currentYear, lastMonths }, language);

    if (Object.keys(ownFilter).length || period) {
      note(
        t.widgetFilter(
          [
            Object.keys(ownFilter).length
              ? describeFilter(ownFilter, text, language, factoryLabels, false)
              : null,
            period,
          ]
            .filter(Boolean)
            .join(" · "),
        ),
      );
    }
    if (!dataset || !hasData(dataset)) {
      note(text.empty);
      row += 1;

      return;
    }
    if (dataset.kind === "report") {
      row += 1;
      const written = writeReportPart(
        sheet,
        row,
        start,
        title,
        metric,
        dataset,
        charts,
        text,
        language,
      );

      row = Math.max(written.nextRow, start + written.minRows);

      return;
    }
    note(
      `${getSummaryLabel(widget, metric, dataset, language)}: ${formatMetricValue(
        metric,
        dataset.summary,
        language,
      )}${getMetricValueSuffix(metric, language)}`,
    );
    row += 1;
    const written =
      widget.chartType === "kpi"
        ? writeKpi(sheet, row, widget, metric, dataset, language)
        : dataset.kind === "series"
          ? writeSeries(
              sheet,
              row,
              start,
              title,
              widget,
              metric,
              dataset,
              charts,
            )
          : writeRanking(
              sheet,
              row,
              start,
              title,
              widget,
              metric,
              dataset,
              charts,
              {
                rank: text.rank,
                share: text.share,
                total: text.total,
                itemHeader: analysis.dimensions[metric.dimension],
                valueHeader: valueHeader(metric, language),
              },
            );

    row = Math.max(written.nextRow, start + written.minRows);
  });

  return { workbook, charts };
};

const hasData = (dataset: AnalysisDataset) =>
  dataset.kind === "report"
    ? dataset.entityCount > 0
    : dataset.kind === "ranking"
      ? dataset.items.length > 0
      : dataset.categories.length > 0 &&
        dataset.series.some((entry) =>
          entry.data.some((value) => value !== null),
        );

const valueHeader = (
  metric: AnalysisMetricModel,
  language: ReportContext["language"],
) => {
  const measure = getDictionary(language).analysis.measures[metric.measure];
  const unit = getMetricUnitText(metric.unit, language);

  return unit ? `${measure} (${unit})` : measure;
};

type Written = { nextRow: number; minRows: number };

// A summary widget: its headline number only.
const writeKpi = (
  sheet: Worksheet,
  row: number,
  widget: AnalysisWidgetModel,
  metric: AnalysisMetricModel,
  dataset: AnalysisDataset,
  language: ReportContext["language"],
): Written => ({
  nextRow: writeTable(
    sheet,
    row,
    2,
    [
      { header: "" },
      { header: valueHeader(metric, language), format: valueFormat(metric) },
    ],
    [
      [
        getSummaryLabel(widget, metric, dataset, language),
        cellValue(metric, dataset.summary),
      ],
    ],
    { totalRows: [0] },
  ).nextRow,
  minRows: 0,
});

// A series: a row per period and a column per line, with a line chart (or
// columns, stacked unless they compare years).
const writeSeries = (
  sheet: Worksheet,
  row: number,
  start: number,
  title: string,
  widget: AnalysisWidgetModel,
  metric: AnalysisMetricModel,
  dataset: AnalysisSeriesDataset,
  charts: ChartSpec[],
): Written => {
  // A second value keeps its own unit.
  const metricOf = (entry: AnalysisSeriesDataset["series"][number]) =>
    entry.unit ? { ...metric, unit: entry.unit } : metric;
  const table = writeTable(
    sheet,
    row,
    2,
    [
      { header: "" },
      ...dataset.series.map((entry) => ({
        header: entry.name,
        format: valueFormat(metricOf(entry)),
      })),
    ],
    dataset.categories.map((category, index) => [
      category,
      ...dataset.series.map((entry) =>
        cellValue(metricOf(entry), entry.data[index]),
      ),
    ]),
    { banded: true },
  );

  if (drawsNoChart(widget)) return { nextRow: table.nextRow, minRows: 0 };
  const categories = columnRange(sheet, 2, table.firstRow, table.lastRow);
  // The free chart types export as the nearest Excel chart: bars (stacked
  // for the stacked types) or lines.
  const isStackedType =
    widget.chartType === "stacked" || widget.chartType === "percent";
  const isColumn =
    widget.chartType === "column" ||
    widget.chartType === "bar" ||
    isStackedType;
  const isCombo = widget.chartType === "combo";
  const secondUnit = dataset.series.find((entry) => entry.right)?.unit;

  charts.push({
    title,
    type: "column",
    series: dataset.series.map((entry, index) => ({
      name: entry.name,
      categories,
      values: columnRange(sheet, index + 3, table.firstRow, table.lastRow),
      color: seriesColor(index === 0 ? 0 : index + 1),
      kind: isCombo
        ? (entry.kind ?? (entry.right ? "line" : "column")) === "line"
          ? "line"
          : "bar"
        : isColumn
          ? "bar"
          : "line",
      secondary: isCombo && entry.right,
    })),
    // Plain columns stand side by side, as on the page.
    stacked: isStackedType,
    axisFormat: axisFormat(metric),
    ...(secondUnit
      ? { secondaryAxisFormat: axisFormat({ ...metric, unit: secondUnit }) }
      : {}),
    anchor: chartAnchor(start, table.right, widget),
  });

  return { nextRow: table.nextRow, minRows: chartSize(widget).height + 2 };
};

// A ranking: rank, name, value (and share of the total where values add
// up), with bars, columns or a pie beside it.
const writeRanking = (
  sheet: Worksheet,
  row: number,
  start: number,
  title: string,
  widget: AnalysisWidgetModel,
  metric: AnalysisMetricModel,
  dataset: AnalysisRankingDataset,
  charts: ChartSpec[],
  labels: {
    rank: string;
    share: string;
    total: string;
    itemHeader: string;
    valueHeader: string;
  },
): Written => {
  const total = metric.additive ? dataset.summary : null;
  const table = writeTable(
    sheet,
    row,
    1,
    [
      { header: labels.rank, align: "center" as const },
      { header: labels.itemHeader },
      { header: labels.valueHeader, format: valueFormat(metric) },
      ...(total ? [{ header: labels.share, format: formats.percent }] : []),
    ],
    dataset.items.map((item, index) => [
      index + 1,
      item.name,
      cellValue(metric, item.value),
      ...(total ? [item.value / total] : []),
    ]),
    { banded: true },
  );

  addDataBars(sheet, 3, table.firstRow, table.lastRow);
  if (drawsNoChart(widget)) return { nextRow: table.nextRow, minRows: 0 };
  const categories = columnRange(sheet, 2, table.firstRow, table.lastRow);
  const values = columnRange(sheet, 3, table.firstRow, table.lastRow);
  const isPie = widget.chartType === "pie" || widget.chartType === "donut";
  // Horizontal bars for a bar or map widget (and the free types without an
  // Excel match); one bar a row needs room.
  const type = isPie
    ? "pie"
    : ["column", "stacked", "percent"].includes(widget.chartType)
      ? "column"
      : "bar";
  const size = chartSize(widget);
  const height =
    type === "bar"
      ? Math.max(size.height, Math.ceil(dataset.items.length * 1.1) + 4)
      : size.height;

  charts.push({
    title,
    type,
    series: [
      {
        name: labels.valueHeader,
        categories,
        values,
        color: seriesColor(0),
      },
    ],
    ...(isPie
      ? { sliceColors: dataset.items.map((_, index) => seriesColor(index)) }
      : {}),
    axisFormat: axisFormat(metric),
    anchor: { ...chartAnchor(start, table.right, widget), height },
  });

  return { nextRow: table.nextRow, minRows: height + 2 };
};

// Beside the table, one column apart, level with the widget's heading.
const chartAnchor = (
  start: number,
  tableRight: number,
  widget?: AnalysisWidgetModel,
) => ({
  col: tableRight + 1,
  row: start - 1,
  ...(widget ? chartSize(widget) : { width: chartWidth, height: chartHeight }),
});

// The parts of the Excel reports, as their own sheets lay them out.
const writeReportPart = (
  sheet: Worksheet,
  row: number,
  start: number,
  title: string,
  metric: AnalysisMetricModel,
  dataset: AnalysisReportDataset,
  charts: ChartSpec[],
  text: ReportContext["text"],
  language: ReportContext["language"],
): Written => {
  const { report } = dataset;

  if (report.type === "intake") {
    const data = report.data;
    const t = text.intake;
    const yearRow = (label: string, values: YearMonths) => [
      label,
      ...values.months,
      values.total,
    ];
    const monthColumns = [
      { header: "" },
      ...text.months.map((month) => ({ header: month, format: formats.tons })),
      { header: text.total, format: formats.tons },
    ];

    if (metric.dimension === "intakeWeeks") {
      const table = writeTable(
        sheet,
        row,
        2,
        [
          { header: t.from, format: formats.date },
          { header: t.to, format: formats.date },
          { header: t.perDay, format: formats.tonsDecimal },
          { header: t.weekTons, format: formats.tons },
          { header: t.days, align: "center" },
        ],
        data.weeks.map((week) => [
          excelDate(week.from),
          excelDate(week.to),
          week.days ? week.tons / week.days : null,
          week.tons,
          week.days,
        ]),
        { banded: true },
      );

      addDataBars(sheet, 4, table.firstRow, table.lastRow);

      return { nextRow: table.nextRow, minRows: 0 };
    }
    if (metric.dimension === "intakeTypes") {
      const current = data.history.find(
        (item) => item.year === data.currentYear,
      );
      const lastYear = data.history.find(
        (item) => item.year === (data.currentYear ?? 0) - 1,
      );
      const compare = (label: string, base: YearMonths | null | undefined) => [
        label,
        ...Array.from({ length: 12 }, (_, month) =>
          share(current?.months[month] ?? null, base?.months[month] ?? null),
        ),
        share(current?.total ?? null, base?.total ?? null),
      ];
      const rows = [
        ...data.types.map((type) => yearRow(t.typeNames[type.type], type)),
        ...(current ? [yearRow(text.total, current)] : []),
        compare(t.fromAverage, data.average),
        compare(t.fromLastYear, lastYear),
      ];
      const table = writeTable(sheet, row, 2, monthColumns, rows, {
        totalRows: current ? [data.types.length] : [],
        rowFormats: {
          [rows.length - 2]: formats.percentWhole,
          [rows.length - 1]: formats.percentWhole,
        },
      });

      return { nextRow: table.nextRow, minRows: 0 };
    }
    const rows = [
      ...data.history.map((year) => yearRow(String(year.year), year)),
      ...(data.average
        ? [yearRow(t.average(data.averageYears.length), data.average)]
        : []),
      ...(data.median ? [yearRow(t.median, data.median)] : []),
    ];
    const table = writeTable(sheet, row, 2, monthColumns, rows, {
      banded: true,
      totalRows: data.average ? [data.history.length] : [],
    });

    if (metric.dimension !== "intakeChart") {
      return { nextRow: table.nextRow, minRows: 0 };
    }
    // Every year's months as columns, the average as a dotted line over
    // them, under the table.
    const months = {
      sheet,
      top: table.headerRow,
      bottom: table.headerRow,
      left: 3,
      right: 14,
    };
    const yearValues = (index: number) => ({
      ...months,
      top: table.firstRow + index,
      bottom: table.firstRow + index,
    });

    charts.push({
      title,
      type: "column",
      series: [
        ...data.history.map((year, index) => ({
          name: String(year.year),
          categories: months,
          values: yearValues(index),
          color: seriesColor(index),
        })),
        ...(data.average
          ? [
              {
                name: t.average(data.averageYears.length),
                categories: months,
                values: yearValues(data.history.length),
                color: "EA6A2C",
                kind: "line" as const,
                dashed: true,
              },
            ]
          : []),
      ],
      anchor: { col: 1, row: table.nextRow - 1, width: 14, height: 18 },
    });

    return { nextRow: table.nextRow + 20, minRows: 0 };
  }
  const data = report.data;
  const regionRows = data.regions.map((region) => [
    region.region
      ? thaiRegionLabel(region.region, language)
      : text.notAvailable,
    region.tons,
    region.drc,
  ]);

  if (
    metric.dimension === "sourcingSummary" ||
    metric.dimension === "sourcingRegions"
  ) {
    const table = writeTable(
      sheet,
      row,
      2,
      [
        { header: text.sourcing.region },
        { header: text.tons, format: formats.tonsDecimal },
        { header: text.drc, format: formats.percent },
      ],
      [...regionRows, [text.grandTotal, data.total.tons, data.total.drc]],
      { totalRows: [regionRows.length] },
    );

    if (metric.dimension === "sourcingSummary" || !regionRows.length) {
      return { nextRow: table.nextRow, minRows: 0 };
    }
    const names = columnRange(sheet, 2, table.firstRow, table.lastRow - 1);

    charts.push({
      title,
      type: "column",
      series: [
        {
          name: text.tons,
          categories: names,
          values: columnRange(sheet, 3, table.firstRow, table.lastRow - 1),
          color: seriesColor(0),
        },
        {
          name: text.drc,
          categories: names,
          values: columnRange(sheet, 4, table.firstRow, table.lastRow - 1),
          color: seriesColor(6),
          kind: "line",
          secondary: true,
        },
      ],
      secondaryAxisFormat: "0%",
      anchor: chartAnchor(start, table.right),
    });

    return { nextRow: table.nextRow, minRows: chartHeight + 2 };
  }
  const isProvinces = metric.dimension === "sourcingProvinces";
  const rows: (VolumeDrc & { name: string })[] = isProvinces
    ? data.provinces.map((item) => ({
        ...item,
        name:
          (language === "th" ? item.provinceLocal : null) ??
          item.province ??
          text.notAvailable,
      }))
    : data.vendors.map((item) => ({
        ...item,
        name: item.vendor ?? item.vendorKey ?? text.notAvailable,
      }));
  const top = rows.slice(0, 10);
  const rest = rows.slice(10);
  const restTotal = combine(rest);
  const table = writeTable(
    sheet,
    row,
    2,
    [
      { header: isProvinces ? text.sourcing.province : text.sourcing.supplier },
      { header: text.kg, format: formats.kg },
      { header: text.drc, format: formats.percent },
    ],
    [
      ...top.map((item) => [item.name, item.tons * 1000, item.drc]),
      ...(rest.length
        ? [[text.others, restTotal.tons * 1000, restTotal.drc]]
        : []),
      [text.grandTotal, data.total.tons * 1000, data.total.drc],
    ],
    { banded: true, totalRows: [top.length + (rest.length ? 1 : 0)] },
  );

  addDataBars(sheet, 3, table.firstRow, table.firstRow + top.length - 1);

  return { nextRow: table.nextRow, minRows: 0 };
};

const share = (value: number | null, base: number | null) =>
  value === null || base === null || base === 0 ? null : value / base;

// Tons and quantity-weighted %DRC of several rows together.
const combine = (rows: VolumeDrc[]): VolumeDrc => {
  const tons = rows.reduce((total, item) => total + item.tons, 0);
  const weighted = rows.filter((item) => item.drc !== null);
  const drcTons = weighted.reduce((total, item) => total + item.tons, 0);

  return {
    tons,
    drc: drcTons
      ? weighted.reduce((total, item) => total + item.drc! * item.tons, 0) /
        drcTons
      : null,
  };
};
