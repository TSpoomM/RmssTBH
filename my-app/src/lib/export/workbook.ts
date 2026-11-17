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

/** Brand greens, darkest first, and the series colours the charts cycle. */
export const colors = {
  header: "3E6B2F",
  headerText: "FFFFFF",
  title: "1F3A2B",
  band: "EEF4EA",
  total: "DCE8D5",
  muted: "6B6B6B",
  border: "C9D6C2",
  dataBar: "63A35C",
  series: [
    "A5C8E4",
    "C9C9C9",
    "F2C57C",
    "B7D7A8",
    "8EB8E5",
    "E8A0A0",
    "9FD3C7",
    "D7B9E3",
    "FFD966",
    "70AD47",
    "4472C4",
  ],
  average: "C55A11",
  drc: "2F5597",
};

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
        color: { argb: `FF${colors.dataBar}` },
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
