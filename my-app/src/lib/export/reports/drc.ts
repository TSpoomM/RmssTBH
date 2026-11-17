import type { ChartSpec } from "@/src/lib/export/charts";
import type { DrcMonthCell, DrcReport } from "@/src/core/models/report";
import type { ReportContext } from "./context";

import { monthLabel } from "./context";

import {
  addSheet,
  columnRange,
  createWorkbook,
  formats,
  writeHeading,
  writeTable,
  writeTitle,
} from "@/src/lib/export/workbook";
import { thaiRegionLabel } from "@/src/core/domain/areas/regions";

const lineColors = [
  "2F5597",
  "70AD47",
  "C55A11",
  "7030A0",
  "BF9000",
  "00A3A3",
  "A5A5A5",
  "E15759",
];

/**
 * %DRC by month: one table and line chart by branch and one by region, each
 * with the month's overall %DRC.
 */
export const buildDrcWorkbook = (
  report: DrcReport,
  { language, text, notes }: ReportContext,
) => {
  const t = text.monthlyDrc;
  const workbook = createWorkbook();
  const charts: ChartSpec[] = [];
  const sheet = addSheet(workbook, t.sheet, [14, ...Array(10).fill(14)]);
  let row = writeTitle(sheet, t.title, notes);

  if (!report.months.length) {
    sheet.getCell(row, 1).value = text.empty;

    return { workbook, charts };
  }
  const totalByMonth = new Map(
    report.total.map((cell) => [cell.month, cell.drc]),
  );

  const section = (
    heading: string,
    chartTitle: string,
    cells: DrcMonthCell[],
    name: (cell: DrcMonthCell) => string,
  ) => {
    const groups = [
      ...new Map(cells.map((cell) => [cell.key, name(cell)])).entries(),
    ];
    const value = new Map(
      cells.map((cell) => [`${cell.month}|${cell.key}`, cell.drc]),
    );
    const chartHeight = 16;
    const chartRow = row;

    row = writeHeading(sheet, row + chartHeight + 1, heading);
    const table = writeTable(
      sheet,
      row,
      1,
      [
        { header: t.month },
        ...groups.map(([, label]) => ({
          header: label,
          format: formats.percent,
        })),
        { header: text.total, format: formats.percent },
      ],
      report.months.map((month) => [
        monthLabel(month, text),
        ...groups.map(([key]) => value.get(`${month}|${key}`) ?? null),
        totalByMonth.get(month) ?? null,
      ]),
      { banded: true },
    );
    const months = columnRange(sheet, 1, table.firstRow, table.lastRow);

    charts.push({
      title: chartTitle,
      type: "column",
      axisFormat: "0%",
      series: [...groups, [null, text.total] as const].map(
        ([, label], index) => ({
          name: label,
          categories: months,
          values: columnRange(sheet, 2 + index, table.firstRow, table.lastRow),
          color:
            index === groups.length
              ? "000000"
              : lineColors[index % lineColors.length],
          kind: "line",
          dashed: index === groups.length,
        }),
      ),
      anchor: { col: 0, row: chartRow - 1, width: 11, height: chartHeight },
    });
    row = table.nextRow + 1;
  };

  section(
    t.byBranch,
    t.branchChart,
    report.branches,
    (cell) => cell.label ?? cell.key ?? text.notAvailable,
  );
  section(t.byRegion, t.regionChart, report.regions, (cell) =>
    cell.key ? thaiRegionLabel(cell.key, language) : text.notAvailable,
  );

  return { workbook, charts };
};
