import type { ChartSeries, ChartSpec } from "@/src/lib/export/charts";
import type { IntakeReport, YearMonths } from "@/src/core/models/report";
import type { ReportContext } from "./context";

import { excelDate, ratio } from "./context";

import {
  addDataBars,
  addSheet,
  colors,
  columnRange,
  createWorkbook,
  formats,
  primaryColor,
  rowRange,
  seriesColor,
  writeHeading,
  writeTable,
  writeTitle,
} from "@/src/lib/export/workbook";

// Non-TNR in the theme green; TNR and FSC as their labels in the app.
const typeColors = {
  nonTnr: colors.series[0],
  tnr: colors.series[2],
  fsc: colors.series[1],
};

const monthCells = (row: YearMonths | null) =>
  row ? [...row.months, row.total] : Array(13).fill(null);

/**
 * RM Intake: monthly tons for every year under a chart of them with the
 * average line, the current year by rubber type, then the weekly volume,
 * all on one sheet.
 */
export const buildIntakeWorkbook = (
  report: IntakeReport,
  { text, notes }: ReportContext,
) => {
  const t = text.intake;
  const workbook = createWorkbook();
  const charts: ChartSpec[] = [];
  const sheet = addSheet(workbook, t.sheet, [16, ...Array(13).fill(10.5)]);
  const monthColumns = [
    { header: t.year },
    ...text.months.map((header) => ({ header, format: formats.tons })),
    { header: text.total, format: formats.tons },
  ];
  const lastDateNote = report.lastDate ? [text.dataUntil(report.lastDate)] : [];
  const chartRow = writeTitle(sheet, t.title, [...notes, ...lastDateNote]);

  if (!report.history.length) {
    sheet.getCell(chartRow, 1).value = text.empty;

    return { workbook, charts };
  }
  // The chart sits above the tables it reads.
  const chartHeight = 20;
  let row = writeHeading(sheet, chartRow + chartHeight + 1, t.history);
  const averageLabel = t.average(report.averageYears.length);
  const extraRows: [string, YearMonths | null][] = report.average
    ? [
        [averageLabel, report.average],
        [t.median, report.median],
      ]
    : [];
  const history = writeTable(
    sheet,
    row,
    1,
    monthColumns,
    [
      ...report.history.map((year) => [String(year.year), ...monthCells(year)]),
      ...extraRows.map(([label, values]) => [label, ...monthCells(values)]),
    ],
    {
      totalRows: extraRows.map((_, index) => report.history.length + index),
      banded: true,
    },
  );

  if (!report.average) {
    sheet.getCell(history.lastRow + 1, 1).value = t.noPrevious;
    sheet.getCell(history.lastRow + 1, 1).font = {
      italic: true,
      size: 9,
      color: { argb: `FF${colors.muted}` },
    };
  }
  const months = rowRange(sheet, history.headerRow, 2, 13);
  const yearSeries: ChartSeries[] = report.history.map((year, index) => ({
    name: String(year.year),
    categories: months,
    values: rowRange(sheet, history.firstRow + index, 2, 13),
    color:
      year.year === report.currentYear ? primaryColor : seriesColor(index + 1),
  }));

  charts.push({
    title: t.chart,
    type: "column",
    series: [
      ...yearSeries,
      ...(report.average
        ? [
            {
              name: averageLabel,
              categories: months,
              values: rowRange(
                sheet,
                history.firstRow + report.history.length,
                2,
                13,
              ),
              color: seriesColor(2),
              kind: "line" as const,
              dashed: true,
            },
          ]
        : []),
    ],
    anchor: { col: 0, row: chartRow - 1, width: 14, height: chartHeight },
  });

  // The current year by rubber type, against the average and last year.
  const current = report.history.at(-1)!;
  const lastYear = report.history.at(-2) ?? null;

  row = writeHeading(sheet, history.nextRow + 1, t.types(current.year));
  const compare = (base: YearMonths | null) =>
    monthCells(current).map((value, index) =>
      ratio(value, monthCells(base)[index]),
    );
  const typeRows = [
    ...report.types.map((type) => [
      t.typeNames[type.type],
      ...monthCells(type),
    ]),
    [text.total, ...monthCells(current)],
    [t.fromAverage, ...compare(report.average)],
    [t.fromLastYear, ...compare(lastYear)],
  ];
  const types = writeTable(sheet, row, 1, monthColumns, typeRows, {
    totalRows: [report.types.length],
    rowFormats: {
      [report.types.length + 1]: formats.percentWhole,
      [report.types.length + 2]: formats.percentWhole,
    },
  });
  const typeChartRow = types.nextRow;
  const typeChartHeight = 18;

  charts.push({
    title: t.typeChart(current.year),
    type: "column",
    stacked: true,
    series: report.types.map((type, index) => ({
      name: t.typeNames[type.type],
      categories: rowRange(sheet, types.headerRow, 2, 13),
      values: rowRange(sheet, types.firstRow + index, 2, 13),
      color: typeColors[type.type],
    })),
    anchor: { col: 0, row: typeChartRow, width: 14, height: typeChartHeight },
  });

  // Weekly volume of the current year, below the rubber type chart on the
  // same sheet, with its chart beside the table.
  const weeklyStart = typeChartRow + typeChartHeight + 3;
  const weeklyRow = writeHeading(sheet, weeklyStart, t.weekly(current.year));
  const weeks = writeTable(
    sheet,
    weeklyRow,
    1,
    [
      { header: t.from, format: formats.date },
      { header: t.to, format: formats.date },
      { header: t.perDay, format: formats.tons },
      { header: t.weekTons, format: formats.tons },
      { header: t.days, format: "0" },
    ],
    report.weeks.map((week) => [
      excelDate(week.from),
      excelDate(week.to),
      week.days ? week.tons / week.days : null,
      week.tons,
      week.days,
    ]),
    { banded: true },
  );

  addDataBars(sheet, 3, weeks.firstRow, weeks.lastRow);
  if (report.weeks.length)
    charts.push({
      title: t.weeklyChart(current.year),
      type: "column",
      categoryFormat: "d-mmm",
      series: [
        {
          name: t.perDay,
          categories: columnRange(sheet, 1, weeks.firstRow, weeks.lastRow),
          values: columnRange(sheet, 3, weeks.firstRow, weeks.lastRow),
          color: primaryColor,
        },
      ],
      anchor: { col: 6, row: weeklyStart - 1, width: 9, height: 22 },
    });

  return { workbook, charts };
};
