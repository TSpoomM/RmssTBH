import type { ChartSpec } from "@/src/lib/export/charts";
import type { BranchReport } from "@/src/core/models/report";
import type { ReportContext } from "./context";

import { ratio } from "./context";

import {
  addSheet,
  colors,
  columnRange,
  createWorkbook,
  formats,
  writeHeading,
  writeTable,
  writeTitle,
} from "@/src/lib/export/workbook";

/**
 * Each branch's yearly totals with a chart comparing the years, then one
 * block per branch: tons by month for every year and the change from the
 * year before.
 */
export const buildBranchWorkbook = (
  report: BranchReport,
  { text, notes }: ReportContext,
) => {
  const t = text.branches;
  const workbook = createWorkbook();
  const charts: ChartSpec[] = [];
  const sheet = addSheet(workbook, t.sheet, [30, ...Array(13).fill(10.5)]);
  let row = writeTitle(sheet, t.title, notes);

  if (!report.rows.length) {
    sheet.getCell(row, 1).value = text.empty;

    return { workbook, charts };
  }
  const { years } = report;
  const [previous, current] = years.slice(-2);
  const hasYoy = years.length > 1;
  const rowOf = (factoryCode: string, year: number) =>
    report.rows.find(
      (item) => item.factoryCode === factoryCode && item.year === year,
    )!;

  // Yearly totals per branch, charted beside the table.
  const chartStart = row - 1;

  row = writeHeading(sheet, row, t.totals);
  const totals = writeTable(
    sheet,
    row,
    1,
    [
      { header: t.branch },
      ...years.map((year) => ({ header: String(year), format: formats.tons })),
      ...(hasYoy
        ? [{ header: t.yoy(previous, current), format: formats.percentWhole }]
        : []),
    ],
    [
      ...report.branches.map((branch) => [
        branch.factory,
        ...years.map((year) => rowOf(branch.factoryCode, year).total),
        ...(hasYoy
          ? [
              ratio(
                rowOf(branch.factoryCode, current).total,
                rowOf(branch.factoryCode, previous).total,
              ),
            ]
          : []),
      ]),
    ],
    { banded: true },
  );

  charts.push({
    title: t.chart,
    type: "column",
    series: years.map((year, index) => ({
      name: String(year),
      categories: columnRange(sheet, 1, totals.firstRow, totals.lastRow),
      values: columnRange(sheet, 2 + index, totals.firstRow, totals.lastRow),
      color:
        year === years.at(-1)
          ? "70AD47"
          : colors.series[index % colors.series.length],
    })),
    anchor: {
      col: years.length + (hasYoy ? 3 : 2),
      row: chartStart,
      width: 9,
      height: 16,
    },
  });
  row = Math.max(totals.nextRow, chartStart + 18);

  // One block per branch.
  const monthColumns = [
    { header: t.year },
    ...text.months.map((header) => ({ header, format: formats.tons })),
    { header: text.total, format: formats.tons },
  ];

  report.branches.forEach((branch) => {
    row = writeHeading(sheet, row, branch.factory);
    const values = years.map((year) => rowOf(branch.factoryCode, year));
    const yoy = hasYoy
      ? [
          [
            t.yoy(previous, current),
            ...[...values.at(-1)!.months, values.at(-1)!.total].map(
              (value, index) =>
                ratio(
                  value,
                  [...values.at(-2)!.months, values.at(-2)!.total][index],
                ),
            ),
          ],
        ]
      : [];
    const table = writeTable(
      sheet,
      row,
      1,
      monthColumns,
      [
        ...values.map((item) => [
          String(item.year),
          ...item.months,
          item.total,
        ]),
        ...yoy,
      ],
      {
        totalRows: hasYoy ? [values.length] : [],
        rowFormats: hasYoy ? { [values.length]: formats.percentWhole } : {},
      },
    );

    row = table.nextRow;
  });

  return { workbook, charts };
};
