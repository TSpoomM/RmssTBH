import type {
  AnalysisDataset,
  AnalysisSheetBox,
  AnalysisSheetPlace,
  AnalysisTextBox,
  AnalysisWidgetModel,
  AnalysisWidgetView,
} from "@/src/core/models/analysis";
import type { LanguageMode } from "@/src/lib/navigation";

import {
  describeWidgetPeriod,
  getMetricDescription,
} from "@/src/components/pages/analysis/metricPresentation";
import { orderByCanvas } from "@/src/core/domain/analysis/canvas";
import { resolveWidgetMetric } from "@/src/core/domain/analysis/widgets";

// The analysis page's Excel sheet, laid out by hand: each widget's table and
// chart are boxes of cells placed anywhere under the title. What a table
// takes (its notes, header and rows) and where everything goes are worked
// out here, without exceljs, so the export preview draws the sheet exactly
// as the server writes it.

/** The first row and column a box may start at: under the title, past A. */
export const sheetTop = 5;
export const sheetLeft = 2;
/** The sheet's furthest column and row a box may start at. */
export const sheetMaxCol = 120;
export const sheetMaxRow = 1500;

/** Column widths, in Excel's characters: the margin, a cell, a name. */
export const sheetMarginWidth = 2;
export const sheetCellWidth = 12;
const nameWidth = { min: sheetCellWidth, max: 34 };

/** The smallest and largest a chart may be, in cells. */
export const minSheetChart = { w: 4, h: 8 } as const;
export const maxSheetChart = { w: 30, h: 60 } as const;

// Rows a table keeps from the box under it.
const gap = 1;

const clamp = (value: number, low: number, high: number) =>
  Math.min(Math.max(Math.round(value), low), high);

export const clampSheetChart = (box: AnalysisSheetBox): AnalysisSheetBox => ({
  col: clamp(box.col, sheetLeft, sheetMaxCol),
  row: clamp(box.row, sheetTop, sheetMaxRow),
  w: clamp(box.w, minSheetChart.w, maxSheetChart.w),
  h: clamp(box.h, minSheetChart.h, maxSheetChart.h),
});

export const clampSheetCell = (cell: { col: number; row: number }) => ({
  col: clamp(cell.col, sheetLeft, sheetMaxCol),
  row: clamp(cell.row, sheetTop, sheetMaxRow),
});

/** `col-row` or `col-row_col-row-w-h`, as the URL carries it. */
export const serializeSheetPlace = ({ table, chart }: AnalysisSheetPlace) =>
  [
    `${table.col}-${table.row}`,
    chart ? `${chart.col}-${chart.row}-${chart.w}-${chart.h}` : "",
  ]
    .filter(Boolean)
    .join("_");

export const parseSheetPlace = (
  text: string | undefined,
): AnalysisSheetPlace | undefined => {
  const match =
    /^(\d{1,3})-(\d{1,4})(?:_(\d{1,3})-(\d{1,4})-(\d{1,2})-(\d{1,2}))?$/.exec(
      text ?? "",
    );

  if (!match) return undefined;
  const [, col, row, chartCol, chartRow, w, h] = match.map(Number);

  return {
    table: clampSheetCell({ col, row }),
    ...(match[3]
      ? { chart: clampSheetChart({ col: chartCol, row: chartRow, w, h }) }
      : {}),
  };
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

/** What a widget writes: its table block and whether it draws a chart. */
export type SheetBlockShape = {
  /** Lines above the table: the title, notes and a blank line. */
  lines: number;
  /** The table's columns and data rows (0 columns: no table). */
  columns: number;
  rows: number;
  /** The table column holding names (0-based), widened to fit them. */
  nameColumn: number;
  /** The names in it, as far as they are known. */
  names: string[];
  /** The chart's size when it has one and none is set. */
  chart: { w: number; h: number } | null;
};

const defaultChart = { w: 8, h: 16 };

/**
 * The cells a widget's table takes and its chart, as the Excel writer
 * lays them out (reports/analysis.ts writeWidget).
 */
export const sheetBlockShape = (
  widget: AnalysisWidgetModel,
  dataset: AnalysisDataset | null,
  language: LanguageMode,
): SheetBlockShape => {
  const metric = resolveWidgetMetric(widget);
  const empty = {
    lines: 1,
    columns: 0,
    rows: 0,
    nameColumn: 0,
    names: [],
    chart: null,
  };

  if (!metric) return empty;
  const { currentYear, lastMonths, ...ownFilter } = widget.settings.filter;
  // The title, then its description and its own filter where it has them.
  const notes =
    1 +
    (getMetricDescription(metric, language) ? 1 : 0) +
    (Object.keys(ownFilter).length ||
    describeWidgetPeriod({ currentYear, lastMonths }, language)
      ? 1
      : 0);

  if (!dataset || !hasData(dataset)) return { ...empty, lines: notes + 1 };
  const drawsChart =
    widget.chartType !== "table" &&
    widget.chartType !== "report" &&
    widget.chartType !== "kpi";

  if (dataset.kind === "report") {
    const lines = notes + 1;
    const { report } = dataset;

    if (report.type === "intake") {
      const data = report.data;

      if (metric.dimension === "intakeWeeks") {
        return {
          ...empty,
          lines,
          columns: 5,
          rows: data.weeks.length,
        };
      }
      if (metric.dimension === "intakeTypes") {
        const hasCurrent = data.history.some(
          (item) => item.year === data.currentYear,
        );

        return {
          ...empty,
          lines,
          columns: 14,
          rows: data.types.length + (hasCurrent ? 1 : 0) + 2,
        };
      }

      return {
        ...empty,
        lines,
        columns: 14,
        rows:
          data.history.length + (data.average ? 1 : 0) + (data.median ? 1 : 0),
        names: data.history.map((year) => String(year.year)),
        chart: metric.dimension === "intakeChart" ? { w: 14, h: 18 } : null,
      };
    }
    const data = report.data;

    if (
      metric.dimension === "sourcingSummary" ||
      metric.dimension === "sourcingRegions"
    ) {
      return {
        ...empty,
        lines,
        columns: 3,
        rows: data.regions.length + 1,
        chart:
          metric.dimension === "sourcingRegions" && data.regions.length
            ? { w: 9, h: 16 }
            : null,
      };
    }
    const isProvinces = metric.dimension === "sourcingProvinces";
    const names = isProvinces
      ? data.provinces.map(
          (item) =>
            (language === "th" ? item.provinceLocal : null) ??
            item.province ??
            "",
        )
      : data.vendors.map((item) => item.vendor ?? item.vendorKey ?? "");

    return {
      ...empty,
      lines,
      columns: 3,
      rows: Math.min(names.length, 10) + (names.length > 10 ? 1 : 0) + 1,
      names: names.slice(0, 10),
    };
  }
  // The headline number, then a blank line.
  const lines = notes + 2;

  if (widget.chartType === "kpi") {
    return { ...empty, lines, columns: 2, rows: 1 };
  }
  if (dataset.kind === "series") {
    return {
      lines,
      columns: 1 + dataset.series.length,
      rows: dataset.categories.length,
      nameColumn: 0,
      names: dataset.categories,
      chart: drawsChart ? defaultChart : null,
    };
  }
  const isBars = !["pie", "donut", "column", "stacked", "percent"].includes(
    widget.chartType,
  );

  return {
    lines,
    columns: metric.additive && dataset.summary ? 4 : 3,
    rows: dataset.items.length,
    nameColumn: 1,
    names: dataset.items.map((item) => item.name),
    // One bar a row needs room.
    chart: drawsChart
      ? {
          w: defaultChart.w,
          h: isBars
            ? Math.min(
                Math.max(
                  defaultChart.h,
                  Math.ceil(dataset.items.length * 1.1) + 4,
                ),
                maxSheetChart.h,
              )
            : defaultChart.h,
        }
      : null,
  };
};

/** The cells a table block covers: its lines, header and rows. */
export const tableBox = (
  cell: { col: number; row: number },
  shape: SheetBlockShape,
): AnalysisSheetBox => ({
  ...cell,
  // Notes run over the cells beside them; a table-less block holds them.
  w: Math.max(shape.columns, 3),
  h: shape.lines + (shape.columns ? 1 + shape.rows : 0),
});

/** A widget on the sheet: its table box and its chart's, if any. */
export type SheetBlock = {
  index: number;
  shape: SheetBlockShape;
  table: AnalysisSheetBox;
  chart: AnalysisSheetBox | null;
};

export const sheetBoxesOverlap = (a: AnalysisSheetBox, b: AnalysisSheetBox) =>
  a.col < b.col + b.w &&
  b.col < a.col + a.w &&
  a.row < b.row + b.h + gap &&
  b.row < a.row + a.h + gap;

// Boxes that run into ones above them move down until they are clear, top
// to bottom, so a table that grew (more rows) never covers the next.
const settle = (blocks: SheetBlock[]) => {
  const boxes = blocks.flatMap((block) =>
    [
      { block, kind: "table" as const, box: block.table },
      block.chart ? { block, kind: "chart" as const, box: block.chart } : null,
    ].filter((entry) => entry !== null),
  );
  const placed: AnalysisSheetBox[] = [];

  boxes
    .sort((a, b) => a.box.row - b.box.row || a.box.col - b.box.col)
    .forEach((entry) => {
      let box = entry.box;
      let hit = placed.find((other) => sheetBoxesOverlap(box, other));

      while (hit) {
        box = { ...box, row: hit.row + hit.h + gap };
        hit = placed.find((other) => sheetBoxesOverlap(box, other));
      }
      placed.push(box);
      if (entry.kind === "table") entry.block.table = box;
      else entry.block.chart = box;
    });

  return blocks;
};

/**
 * Every widget's table and chart on the sheet, in the items' order: where
 * they were placed; the rest one under another in the canvas's reading
 * order, each chart beside its table. Boxes that would overlap move down.
 */
export const layoutSheet = (
  items: AnalysisWidgetView[],
  texts: AnalysisTextBox[],
  language: LanguageMode,
): SheetBlock[] => {
  const order = orderByCanvas(
    items.map((item, index) => ({ ...item, index })),
    texts,
  ).map((item) => item.index);
  const blocks: SheetBlock[] = [];
  let row = sheetTop;

  order.forEach((index) => {
    const { widget, dataset } = items[index];
    const shape = sheetBlockShape(widget, dataset, language);
    const table = tableBox(
      widget.sheet?.table ?? { col: sheetLeft, row },
      shape,
    );
    const chart = shape.chart
      ? (widget.sheet?.chart ??
        clampSheetChart({
          col: table.col + table.w + 1,
          row: table.row,
          ...shape.chart,
        }))
      : null;

    blocks.push({ index, shape, table, chart });
    if (!widget.sheet) {
      row = Math.max(row, table.row + table.h, chart ? chart.row + chart.h : 0);
      row += 2;
    }
  });

  return settle(blocks).sort((a, b) => a.index - b.index);
};

/** The places of laid-out blocks, to keep with the widgets. */
export const placeOf = (block: SheetBlock): AnalysisSheetPlace => ({
  table: { col: block.table.col, row: block.table.row },
  ...(block.chart ? { chart: block.chart } : {}),
});

/**
 * Each column's width in Excel's characters, from column 1: the margin,
 * then cells, a table's name column as wide as its names.
 */
export const sheetColumnWidths = (blocks: SheetBlock[], count: number) => {
  const widths: number[] = Array.from({ length: count }, (_, index) =>
    index === 0 ? sheetMarginWidth : sheetCellWidth,
  );

  blocks.forEach(({ shape, table }) => {
    if (!shape.columns) return;
    const column = table.col + shape.nameColumn - 1;
    const longest = Math.max(0, ...shape.names.map((name) => name.length));

    if (column < count) {
      widths[column] = Math.max(
        widths[column],
        clamp(longest + 2, nameWidth.min, nameWidth.max),
      );
    }
  });

  return widths;
};

/** A column of `width` characters, in pixels as Excel draws it. */
export const columnPixels = (width: number) => Math.round(width * 7 + 5);
/** A row, in pixels as Excel draws it (15 points). */
export const rowPixels = 20;
