import type { CellRange } from "./charts";

import ExcelJS, { type Worksheet } from "exceljs";

/** Number formats the reports use. */
export const formats = {
  tons: "#,##0",
  tonsDecimal: "#,##0.0",
  kg: "#,##0",
  percent: "0.0%",
  percentWhole: "0%",
  decimal: "#,##0.00",
  date: "dd-mmm-yy",
} as const;

/**
 * The app's colours: theme greens for the table chrome, and the chart series
 * in the order of the web charts' palette (--chart-1… in globals.css), so a
 * report looks like the dashboards.
 */
export const colors = {
  header: "126B45",
  headerText: "FFFFFF",
  title: "153C2C",
  band: "F1F8F3",
  total: "DCEEE3",
  muted: "6B6B6B",
  border: "C5D7CA",
  ink: "404040",
  series: [
    "14935A", // green
    "2F6FE0", // blue
    "EA6A2C", // orange
    "C2459E", // magenta
    "E8A10C", // amber
    "0E9AA7", // teal
    "6AA312", // lime
    "7B4FE0", // violet
    "DC3D4B", // red
    "1D8BD2", // sky blue
  ],
};

/** The series colour of slot `index` (0-based), as the web charts assign it. */
export const seriesColor = (index: number) =>
  colors.series[index % colors.series.length];

/** The theme green: single-series bars, data bars, the current year. */
export const primaryColor = colors.series[0];

export const createWorkbook = () => {
  const workbook = new ExcelJS.Workbook();

  workbook.creator = "RMSS-TBH";
  workbook.created = new Date();

  return workbook;
};

/** A sheet with gridlines off and the given column widths. */
export const addSheet = (
  workbook: ExcelJS.Workbook,
  name: string,
  widths: number[],
) => {
  const sheet = workbook.addWorksheet(name, {
    views: [{ showGridLines: false }],
  });

  widths.forEach((width, index) => {
    sheet.getColumn(index + 1).width = width;
  });

  return sheet;
};

/**
 * The report title, then one muted line each for the filter and when the
 * file was made. Returns the next free row.
 */
export const writeTitle = (
  sheet: Worksheet,
  title: string,
  notes: string[],
  row = 1,
) => {
  const titleCell = sheet.getCell(row, 1);

  titleCell.value = title;
  titleCell.font = {
    size: 16,
    bold: true,
    color: { argb: `FF${colors.title}` },
  };
  sheet.getRow(row).height = 24;
  notes.forEach((note, index) => {
    const cell = sheet.getCell(row + 1 + index, 1);

    cell.value = note;
    cell.font = { size: 9, italic: true, color: { argb: `FF${colors.muted}` } };
  });

  return row + notes.length + 2;
};

/** A bold section heading. Returns the next row. */
export const writeHeading = (sheet: Worksheet, row: number, text: string) => {
  const cell = sheet.getCell(row, 1);

  cell.value = text;
  cell.font = { size: 12, bold: true, color: { argb: `FF${colors.title}` } };

  return row + 1;
};

export type TableColumn = {
  header: string;
  format?: string;
  align?: "left" | "right" | "center";
};

export type TableCell = string | number | Date | null | undefined;

export type TableOptions = {
  /** Rows styled as totals (bold, shaded), by index into `rows`. */
  totalRows?: number[];
  /** Shade every other row. */
  banded?: boolean;
  /** Per-row number format overrides, by index into `rows`. */
  rowFormats?: Record<number, string>;
};

export type WrittenTable = {
  headerRow: number;
  firstRow: number;
  lastRow: number;
  left: number;
  right: number;
  /** The row after the table and a blank line. */
  nextRow: number;
};

const thinBorder = {
  style: "thin" as const,
  color: { argb: `FF${colors.border}` },
};

/** Writes a header row and data rows, styled, starting at (row, left). */
export const writeTable = (
  sheet: Worksheet,
  row: number,
  left: number,
  columns: TableColumn[],
  rows: TableCell[][],
  options: TableOptions = {},
): WrittenTable => {
  const right = left + columns.length - 1;

  columns.forEach((column, index) => {
    const cell = sheet.getCell(row, left + index);

    cell.value = column.header;
    cell.font = { bold: true, color: { argb: `FF${colors.headerText}` } };
    cell.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: `FF${colors.header}` },
    };
    cell.alignment = {
      horizontal: index === 0 ? "left" : "center",
      vertical: "middle",
      wrapText: true,
    };
    cell.border = { bottom: thinBorder };
  });
  rows.forEach((values, rowIndex) => {
    const isTotal = options.totalRows?.includes(rowIndex);

    values.forEach((value, index) => {
      const cell = sheet.getCell(row + 1 + rowIndex, left + index);
      const column = columns[index];

      cell.value = value ?? null;
      const format =
        index > 0
          ? (options.rowFormats?.[rowIndex] ?? column?.format)
          : undefined;

      if (format && typeof value === "number") cell.numFmt = format;
      if (value instanceof Date) cell.numFmt = column?.format ?? formats.date;
      cell.alignment = {
        horizontal:
          column?.align ??
          (typeof value === "number" || value instanceof Date
            ? "right"
            : "left"),
      };
      cell.border = { bottom: thinBorder };
      if (isTotal) {
        cell.font = { bold: true };
        cell.fill = {
          type: "pattern",
          pattern: "solid",
          fgColor: { argb: `FF${colors.total}` },
        };
      } else if (options.banded && rowIndex % 2 === 1) {
        cell.fill = {
          type: "pattern",
          pattern: "solid",
          fgColor: { argb: `FF${colors.band}` },
        };
      }
    });
  });
  const lastRow = row + rows.length;

  return {
    headerRow: row,
    firstRow: row + 1,
    lastRow,
    left,
    right,
    nextRow: lastRow + 2,
  };
};

// Conditional formats need distinct priorities within a sheet.
const rulePriorities = new WeakMap<Worksheet, number>();

/** Green data bars over a column of a table's rows, like Excel's own. */
export const addDataBars = (
  sheet: Worksheet,
  column: number,
  firstRow: number,
  lastRow: number,
) => {
  if (lastRow < firstRow) return;
  const letter = sheet.getColumn(column).letter;
  const priority = (rulePriorities.get(sheet) ?? 0) + 1;

  rulePriorities.set(sheet, priority);
  sheet.addConditionalFormatting({
    ref: `${letter}${firstRow}:${letter}${lastRow}`,
    rules: [
      {
        type: "dataBar",
        priority,
        minLength: 0,
        maxLength: 100,
        gradient: false,
        border: false,
        cfvo: [{ type: "min" }, { type: "max" }],
        color: { argb: `FF${primaryColor}` },
      } as unknown as ExcelJS.ConditionalFormattingRule,
    ],
  });
};

/** A range of cells in one row. */
export const rowRange = (
  sheet: Worksheet,
  row: number,
  left: number,
  right: number,
): CellRange => ({ sheet, top: row, bottom: row, left, right });

/** A range of cells in one column. */
export const columnRange = (
  sheet: Worksheet,
  column: number,
  top: number,
  bottom: number,
): CellRange => ({ sheet, top, bottom, left: column, right: column });

/** Freezes the rows above `row` and the columns left of `column`. */
export const freeze = (sheet: Worksheet, row: number, column = 1) => {
  sheet.views = [
    {
      state: "frozen",
      xSplit: column - 1,
      ySplit: row - 1,
      showGridLines: false,
    },
  ];
};
