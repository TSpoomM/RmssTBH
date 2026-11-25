import type { Worksheet } from "exceljs";
import type { ChartSpec } from "@/src/lib/export/charts";
import type {
  AnalysisDataset,
  AnalysisMetricModel,
  AnalysisRankingDataset,
  AnalysisSeriesDataset,
  AnalysisSheetBox,
  AnalysisTextBox,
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
} from "@/src/components/pages/analysis/metricPresentation";
import { resolveWidgetMetric } from "@/src/core/domain/analysis/widgets";
import { getDictionary } from "@/src/i18n/dictionary";
import { thaiRegionLabel } from "@/src/core/domain/areas/regions";
import {
  layoutSheet,
  sheetColumnWidths,
  sheetLeft,
  sheetTop,
} from "@/src/lib/export/sheetLayout";

// A table or a report table is written as its table alone.
const drawsNoChart = (widget: AnalysisWidgetModel) =>
  widget.chartType === "table" || widget.chartType === "report";

/**
 * Where a widget is written: its table block from column `left`, and its
 * chart in `chart` (cells, 1-based), or none.
 */
type Place = {
  left: number;
  chart: AnalysisSheetBox | null;
};

// A chart's box as the drawing anchors it: 0-based, from its top left.
const anchorOf = (box: AnalysisSheetBox) => ({
  col: box.col - 1,
  row: box.row - 1,
  width: box.w,
  height: box.h,
});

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
 * The custom analysis page as an Excel report in the reports' style: one
 * sheet, the title and filter at the top, then each widget's table and
 * chart where they were placed in the export preview (laid out one under
 * another, each chart beside its table, where they were not). A table or
 * summary widget has no chart; a map widget's is bars.
 */
export const buildAnalysisWorkbook = (
  items: AnalysisWidgetView[],
  context: ReportContext,
  factoryLabels: Map<string, string>,
  /** The canvas's own title, in place of the default. */
  title?: string,
  /** The canvas's texts, whose reading order lays unplaced widgets out. */
  texts: AnalysisTextBox[] = [],
) => {
  const { text, notes, language } = context;
  const t = text.analysis;
  const workbook = createWorkbook();
  const charts: ChartSpec[] = [];
  const blocks = layoutSheet(items, texts, language);
  const columnCount =
    Math.max(
      1,
      ...blocks.flatMap((block) => [
        block.table.col + block.table.w,
        block.chart ? block.chart.col + block.chart.w : 0,
      ]),
    ) + 4;
  const sheet = addSheet(
    workbook,
    t.sheet,
    sheetColumnWidths(blocks, columnCount),
  );

  writeTitle(sheet, title || t.title, notes);
  if (!items.length) {
    sheet.getCell(sheetTop, sheetLeft).value = t.noWidgets;

    return { workbook, charts };
  }
  blocks.forEach((block) => {
    const { widget, dataset } = items[block.index];

    writeWidget(
      sheet,
      block.table.row,
      widget,
      dataset,
      { left: block.table.col, chart: block.chart },
      charts,
      context,
      factoryLabels,
    );
  });

  return { workbook, charts };
};

// One widget from `row`: its title, notes, headline number and table, and
// its chart where `place` has one. Its rows are what sheetBlockShape says.
const writeWidget = (
  sheet: Worksheet,
  row: number,
  widget: AnalysisWidgetModel,
  dataset: AnalysisDataset | null,
  place: Place,
  charts: ChartSpec[],
  { language, text }: ReportContext,
  factoryLabels: Map<string, string>,
) => {
  const t = text.analysis;
  const analysis = getDictionary(language).analysis;
  const metric = resolveWidgetMetric(widget);

  if (!metric) return;
  const title = getWidgetTitle(widget, metric, language);
  const heading = sheet.getCell(row, place.left);

  heading.value = title;
  heading.font = { size: 12, bold: true, color: { argb: `FF${colors.title}` } };
  row += 1;
  const note = (line: string) => {
    const cell = sheet.getCell(row, place.left);

    cell.value = line;
    cell.font = { size: 9, italic: true, color: { argb: `FF${colors.muted}` } };
    row += 1;
  };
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

    return;
  }
  if (dataset.kind === "report") {
    writeReportPart(
      sheet,
      row + 1,
      title,
      metric,
      dataset,
      charts,
      text,
      language,
      place,
    );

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
  if (widget.chartType === "kpi") {
    writeKpi(sheet, row, widget, metric, dataset, language, place);
  } else if (dataset.kind === "series") {
    writeSeries(sheet, row, title, widget, metric, dataset, charts, place);
  } else {
    writeRanking(
      sheet,
      row,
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
      place,
    );
  }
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

// A summary widget: its headline number only.
const writeKpi = (
  sheet: Worksheet,
  row: number,
  widget: AnalysisWidgetModel,
  metric: AnalysisMetricModel,
  dataset: AnalysisDataset,
  language: ReportContext["language"],
  place: Place,
) => {
  writeTable(
    sheet,
    row,
    place.left,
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
  );
};

// A series: a row per period and a column per line, with a line chart (or
// columns, stacked unless they compare years).
const writeSeries = (
  sheet: Worksheet,
  row: number,
  title: string,
  widget: AnalysisWidgetModel,
  metric: AnalysisMetricModel,
  dataset: AnalysisSeriesDataset,
  charts: ChartSpec[],
  place: Place,
) => {
  const left = place.left;
  // A second value keeps its own unit.
  const metricOf = (entry: AnalysisSeriesDataset["series"][number]) =>
    entry.unit ? { ...metric, unit: entry.unit } : metric;
  const table = writeTable(
    sheet,
    row,
    left,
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

  if (drawsNoChart(widget) || !place.chart) return;
  const categories = columnRange(sheet, left, table.firstRow, table.lastRow);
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
      values: columnRange(
        sheet,
        left + 1 + index,
        table.firstRow,
        table.lastRow,
      ),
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
    anchor: anchorOf(place.chart),
  });
};

// A ranking: rank, name, value (and share of the total where values add
// up), with bars, columns or a pie beside it.
const writeRanking = (
  sheet: Worksheet,
  row: number,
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
  place: Place,
) => {
  const left = place.left;
  const total = metric.additive ? dataset.summary : null;
  const table = writeTable(
    sheet,
    row,
    left,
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

  addDataBars(sheet, left + 2, table.firstRow, table.lastRow);
  if (drawsNoChart(widget) || !place.chart) return;
  const categories = columnRange(
    sheet,
    left + 1,
    table.firstRow,
    table.lastRow,
  );
  const values = columnRange(sheet, left + 2, table.firstRow, table.lastRow);
  const isPie = widget.chartType === "pie" || widget.chartType === "donut";
  // Horizontal bars for a bar or map widget (and the free types without an
  // Excel match).
  const type = isPie
    ? "pie"
    : ["column", "stacked", "percent"].includes(widget.chartType)
      ? "column"
      : "bar";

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
    anchor: anchorOf(place.chart),
  });
};

// The parts of the Excel reports, as their own sheets lay them out.
const writeReportPart = (
  sheet: Worksheet,
  row: number,
  title: string,
  metric: AnalysisMetricModel,
  dataset: AnalysisReportDataset,
  charts: ChartSpec[],
  text: ReportContext["text"],
  language: ReportContext["language"],
  place: Place,
) => {
  const { report } = dataset;
  const left = place.left;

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
        left,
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

      addDataBars(sheet, left + 2, table.firstRow, table.lastRow);

      return;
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

      writeTable(sheet, row, left, monthColumns, rows, {
        totalRows: current ? [data.types.length] : [],
        rowFormats: {
          [rows.length - 2]: formats.percentWhole,
          [rows.length - 1]: formats.percentWhole,
        },
      });

      return;
    }
    const rows = [
      ...data.history.map((year) => yearRow(String(year.year), year)),
      ...(data.average
        ? [yearRow(t.average(data.averageYears.length), data.average)]
        : []),
      ...(data.median ? [yearRow(t.median, data.median)] : []),
    ];
    const table = writeTable(sheet, row, left, monthColumns, rows, {
      banded: true,
      totalRows: data.average ? [data.history.length] : [],
    });

    if (metric.dimension !== "intakeChart" || !place.chart) return;
    // Every year's months as columns, the average as a dotted line over
    // them.
    const months = {
      sheet,
      top: table.headerRow,
      bottom: table.headerRow,
      left: left + 1,
      right: left + 12,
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
      anchor: anchorOf(place.chart),
    });

    return;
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
      left,
      [
        { header: text.sourcing.region },
        { header: text.tons, format: formats.tonsDecimal },
        { header: text.drc, format: formats.percent },
      ],
      [...regionRows, [text.grandTotal, data.total.tons, data.total.drc]],
      { totalRows: [regionRows.length] },
    );

    if (
      metric.dimension === "sourcingSummary" ||
      !regionRows.length ||
      !place.chart
    ) {
      return;
    }
    const names = columnRange(sheet, left, table.firstRow, table.lastRow - 1);

    charts.push({
      title,
      type: "column",
      series: [
        {
          name: text.tons,
          categories: names,
          values: columnRange(
            sheet,
            left + 1,
            table.firstRow,
            table.lastRow - 1,
          ),
          color: seriesColor(0),
        },
        {
          name: text.drc,
          categories: names,
          values: columnRange(
            sheet,
            left + 2,
            table.firstRow,
            table.lastRow - 1,
          ),
          color: seriesColor(6),
          kind: "line",
          secondary: true,
        },
      ],
      secondaryAxisFormat: "0%",
      anchor: anchorOf(place.chart),
    });

    return;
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
    left,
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

  addDataBars(sheet, left + 1, table.firstRow, table.firstRow + top.length - 1);

  return;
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
