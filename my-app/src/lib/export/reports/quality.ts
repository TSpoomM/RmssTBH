import type { ChartSpec } from "@/src/lib/export/charts";
import type { QualityReport, QualityRow } from "@/src/core/models/report";
import type { ReportContext } from "./context";

import {
  addSheet,
  colors,
  columnRange,
  createWorkbook,
  formats,
  writeHeading,
  writeTable,
  writeTitle,
  type TableColumn,
} from "@/src/lib/export/workbook";
import { thaiRegionLabel } from "@/src/core/domain/areas/regions";

// The most label columns a table has (province: name, local name, region).
const labelSlots = 3;

const chartTests = [
  { key: "pri", color: colors.series[1] },
  { key: "p0", color: colors.series[0] },
];

/**
 * Lab test averages by region (with a PRI and P0 chart), by province and by
 * supplier on one sheet, each with the overall averages as the total row.
 */
export const buildQualityWorkbook = (
  report: QualityReport,
  { language, text, notes }: ReportContext,
) => {
  const t = text.quality;
  const workbook = createWorkbook();
  const charts: ChartSpec[] = [];
  const testColumns: TableColumn[] = report.tests.map((test) => ({
    header: test.key === "drc" ? `${test.name} (%)` : test.name,
    format: test.key === "drc" ? "0.0" : formats.decimal,
  }));
  const regionName = (region: string | null | undefined) =>
    region ? thaiRegionLabel(region, language) : text.notAvailable;
  const testValues = (row: QualityRow) =>
    report.tests.map((test) => row.averages[test.key] ?? null);

  // One sheet holds the three tables. They have up to three label columns;
  // a table with fewer merges its last label across the rest, so tons and
  // the tests line up in the same columns all the way down.
  const sheet = addSheet(workbook, t.sheet, [
    26,
    22,
    22,
    12,
    ...report.tests.map(() => 9),
  ]);
  let row = writeTitle(sheet, t.title, [...notes, t.note]);

  const writeSection = (
    heading: string,
    labelColumns: TableColumn[],
    rows: QualityRow[],
    labels: (row: QualityRow) => string[],
  ) => {
    const padding = labelSlots - labelColumns.length;
    const pad = () => Array.from({ length: padding }, () => "");

    row = writeHeading(sheet, row, heading);
    const table = writeTable(
      sheet,
      row,
      1,
      [
        ...labelColumns,
        ...pad().map(() => ({ header: "" })),
        { header: text.tons, format: formats.tonsDecimal },
        ...testColumns,
      ],
      [
        ...rows.map((item) => [
          ...labels(item),
          ...pad(),
          item.tons,
          ...testValues(item),
        ]),
        [
          text.total,
          ...labelColumns.slice(1).map(() => ""),
          ...pad(),
          report.total.tons,
          ...testValues(report.total),
        ],
      ],
      { totalRows: [rows.length], banded: true },
    );

    if (padding) {
      for (let line = table.headerRow; line <= table.lastRow; line += 1) {
        sheet.mergeCells(line, labelColumns.length, line, labelSlots);
      }
    }
    row = table.nextRow;

    return table;
  };

  const region = writeSection(
    t.byRegion,
    [{ header: text.sourcing.region }],
    report.regions,
    (item) => [regionName(item.key)],
  );

  // The PRI and P0 chart under the region table, before the next one.
  if (report.regions.length) {
    const table = region;
    const chartHeight = 16;
    const offset = labelSlots + 2;

    charts.push({
      title: t.chart,
      type: "column",
      axisFormat: "0",
      series: chartTests.map(({ key, color }) => {
        const index = report.tests.findIndex((test) => test.key === key);

        return {
          name: report.tests[index].name,
          categories: columnRange(sheet, 1, table.firstRow, table.lastRow - 1),
          values: columnRange(
            sheet,
            offset + index,
            table.firstRow,
            table.lastRow - 1,
          ),
          color,
        };
      }),
      anchor: {
        col: 0,
        row: table.nextRow,
        width: 8,
        height: chartHeight,
      },
    });
    row = table.nextRow + chartHeight + 2;
  }
  writeSection(
    t.byProvince,
    [
      { header: text.sourcing.province },
      { header: text.sourcing.provinceLocal },
      { header: text.sourcing.region },
    ],
    report.provinces,
    (item) => [
      item.key ?? text.notAvailable,
      item.label ?? "",
      regionName(item.region),
    ],
  );
  writeSection(
    t.bySupplier,
    [{ header: text.sourcing.vendorCode }, { header: text.sourcing.supplier }],
    report.vendors,
    (item) => [item.key ?? text.notAvailable, item.label ?? text.notAvailable],
  );

  return { workbook, charts };
};
