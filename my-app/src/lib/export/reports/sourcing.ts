import type { ChartSpec } from "@/src/lib/export/charts";
import type { SourcingReport, VolumeDrc } from "@/src/core/models/report";
import type { ReportContext } from "./context";

import {
  addDataBars,
  addSheet,
  columnRange,
  createWorkbook,
  formats,
  primaryColor,
  seriesColor,
  writeHeading,
  writeTable,
  writeTitle,
} from "@/src/lib/export/workbook";
import { thaiRegionLabel } from "@/src/core/domain/areas/regions";

const topCount = 10;

// The one sheet's columns, which every table shares: a rank, the names, then
// the values (or, in the full lists, the other names before them).
const sheetColumns = [8, 36, 16, 20, 14, 11, 11];
// Charts sit right of the overview and top-10 tables (columns B to E).
const chartColumn = 5;

// Tons and quantity-weighted %DRC of several rows together.
const combine = (rows: VolumeDrc[]): VolumeDrc => {
  const tons = rows.reduce((total, row) => total + row.tons, 0);
  const weighted = rows.filter((row) => row.drc !== null);
  const drcTons = weighted.reduce((total, row) => total + row.tons, 0);

  return {
    tons,
    drc: drcTons
      ? weighted.reduce((total, row) => total + row.drc! * row.tons, 0) /
        drcTons
      : null,
  };
};

/**
 * Sourcing & DRC on one sheet: totals and regions with their charts, the
 * top suppliers and provinces (in kg, as the source report), then the full
 * lists of both.
 */
export const buildSourcingWorkbook = (
  report: SourcingReport,
  { language, text, notes }: ReportContext,
) => {
  const t = text.sourcing;
  const workbook = createWorkbook();
  const charts: ChartSpec[] = [];
  const sheet = addSheet(workbook, t.sheet, sheetColumns);
  const share = (tons: number) =>
    report.total.tons ? tons / report.total.tons : null;
  let row = writeTitle(sheet, t.title, notes);

  // Overview.
  row = writeHeading(sheet, row, t.summary);
  row = writeTable(
    sheet,
    row,
    2,
    [
      { header: "" },
      { header: text.tons, format: formats.tonsDecimal },
      { header: text.drc, format: formats.percent },
    ],
    [[text.grandTotal, report.total.tons, report.total.drc]],
    { totalRows: [0] },
  ).nextRow;

  // Regions.
  const regionStart = row - 1;

  row = writeHeading(sheet, row, t.byRegion);
  const regions = writeTable(
    sheet,
    row,
    2,
    [
      { header: t.region },
      { header: text.tons, format: formats.tonsDecimal },
      { header: text.drc, format: formats.percent },
      { header: text.share, format: formats.percent },
    ],
    [
      ...report.regions.map((region) => [
        region.region
          ? thaiRegionLabel(region.region, language)
          : text.notAvailable,
        region.tons,
        region.drc,
        share(region.tons),
      ]),
      [
        text.total,
        report.total.tons,
        report.total.drc,
        share(report.total.tons),
      ],
    ],
    { totalRows: [report.regions.length] },
  );

  if (report.regions.length) {
    const names = columnRange(sheet, 2, regions.firstRow, regions.lastRow - 1);
    const tons = columnRange(sheet, 3, regions.firstRow, regions.lastRow - 1);

    charts.push(
      {
        title: t.regionChart,
        type: "column",
        series: [
          {
            name: text.tons,
            categories: names,
            values: tons,
            color: primaryColor,
          },
          {
            name: text.drc,
            categories: names,
            values: columnRange(
              sheet,
              4,
              regions.firstRow,
              regions.lastRow - 1,
            ),
            color: seriesColor(1),
            kind: "line",
            secondary: true,
          },
        ],
        secondaryAxisFormat: "0%",
        anchor: {
          col: chartColumn,
          row: regionStart - 3,
          width: 10,
          height: 18,
        },
      },
      {
        title: t.shareChart,
        type: "pie",
        series: [
          {
            name: text.tons,
            categories: names,
            values: tons,
            color: primaryColor,
          },
        ],
        sliceColors: report.regions.map((_, index) => seriesColor(index)),
        anchor: {
          col: chartColumn + 10,
          row: regionStart - 3,
          width: 8,
          height: 18,
        },
      },
    );
  }
  row = Math.max(regions.nextRow, regionStart + 17);

  // Top suppliers and provinces, in kg with the rest grouped as "others".
  const writeTop = <T extends VolumeDrc>(
    heading: string,
    nameHeader: string,
    chartTitle: string,
    rows: T[],
    name: (row: T) => string,
  ) => {
    const top = rows.slice(0, topCount);
    const rest = combine(rows.slice(topCount));
    const start = row;

    row = writeHeading(sheet, row, heading);
    const table = writeTable(
      sheet,
      row,
      1,
      [
        { header: text.rank, align: "center" },
        { header: nameHeader },
        { header: text.kg, format: formats.kg },
        { header: text.drc, format: formats.percent },
        { header: text.share, format: formats.percent },
      ],
      [
        ...top.map((item, index) => [
          index + 1,
          name(item),
          item.tons * 1000,
          item.drc,
          share(item.tons),
        ]),
        ...(rows.length > topCount
          ? [["", text.others, rest.tons * 1000, rest.drc, share(rest.tons)]]
          : []),
        [
          "",
          text.grandTotal,
          report.total.tons * 1000,
          report.total.drc,
          share(report.total.tons),
        ],
      ],
      {
        totalRows: [top.length + (rows.length > topCount ? 1 : 0)],
        banded: true,
      },
    );
    const lastTop = table.firstRow + top.length - 1;

    addDataBars(sheet, 3, table.firstRow, lastTop);
    if (top.length)
      charts.push({
        title: chartTitle,
        type: "bar",
        series: [
          {
            name: text.kg,
            categories: columnRange(sheet, 2, table.firstRow, lastTop),
            values: columnRange(sheet, 3, table.firstRow, lastTop),
            color: primaryColor,
          },
        ],
        anchor: { col: chartColumn, row: start - 1, width: 8, height: 16 },
      });
    row = Math.max(table.nextRow, start + 17);
  };
  const provinceName = (item: SourcingReport["provinces"][number]) =>
    (language === "th" ? item.provinceLocal : null) ??
    item.province ??
    text.notAvailable;

  writeTop(
    t.topSuppliers,
    t.supplier,
    t.supplierChart,
    report.vendors,
    (item) => item.vendor ?? item.vendorKey ?? text.notAvailable,
  );
  writeTop(
    t.topSourcing,
    t.province,
    t.provinceChart,
    report.provinces,
    provinceName,
  );

  // Full lists, below the rest.
  row = writeHeading(sheet, row + 1, t.suppliersSheet);
  const supplierTable = writeTable(
    sheet,
    row,
    1,
    [
      { header: text.rank, align: "center" },
      { header: t.supplier },
      { header: t.vendorCode },
      { header: text.tons, format: formats.tonsDecimal },
      { header: text.drc, format: formats.percent },
      { header: text.share, format: formats.percent },
    ],
    report.vendors.map((item, index) => [
      index + 1,
      item.vendor ?? text.notAvailable,
      item.vendorKey ?? text.notAvailable,
      item.tons,
      item.drc,
      share(item.tons),
    ]),
    { banded: true },
  );

  addDataBars(sheet, 4, supplierTable.firstRow, supplierTable.lastRow);
  row = writeHeading(sheet, supplierTable.nextRow + 1, t.provincesSheet);
  const provinceTable = writeTable(
    sheet,
    row,
    1,
    [
      { header: text.rank, align: "center" },
      { header: t.province },
      { header: t.provinceLocal },
      { header: t.region },
      { header: text.tons, format: formats.tonsDecimal },
      { header: text.drc, format: formats.percent },
      { header: text.share, format: formats.percent },
    ],
    report.provinces.map((item, index) => [
      index + 1,
      item.province ?? text.notAvailable,
      item.provinceLocal ?? "",
      item.region ? thaiRegionLabel(item.region, language) : text.notAvailable,
      item.tons,
      item.drc,
      share(item.tons),
    ]),
    { banded: true },
  );

  addDataBars(sheet, 5, provinceTable.firstRow, provinceTable.lastRow);

  return { workbook, charts };
};
