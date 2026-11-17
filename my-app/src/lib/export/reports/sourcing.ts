import type { ChartSpec } from "@/src/lib/export/charts";
import type { SourcingReport, VolumeDrc } from "@/src/core/models/report";
import type { ReportContext } from "./context";

import {
  addDataBars,
  addSheet,
  colors,
  columnRange,
  createWorkbook,
  formats,
  writeHeading,
  writeTable,
  writeTitle,
} from "@/src/lib/export/workbook";
import { thaiRegionLabel } from "@/src/core/domain/areas/regions";

const topCount = 10;
const regionColors = [
  "3E6B2F",
  "63A35C",
  "8DBF7A",
  "B7D7A8",
  "D7E8CF",
  "A5A5A5",
  "D9D9D9",
];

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
 * Sourcing & DRC: totals and regions with their charts, the top suppliers
 * and provinces (in kg, as the source report), and full lists on their own
 * sheets.
 */
export const buildSourcingWorkbook = (
  report: SourcingReport,
  { language, text, notes }: ReportContext,
) => {
  const t = text.sourcing;
  const workbook = createWorkbook();
  const charts: ChartSpec[] = [];
  const sheet = addSheet(workbook, t.sheet, [36, 15, 11, 11, 3]);
  const share = (tons: number) =>
    report.total.tons ? tons / report.total.tons : null;
  let row = writeTitle(sheet, t.title, notes);

  // Overview.
  row = writeHeading(sheet, row, t.summary);
  row = writeTable(
    sheet,
    row,
    1,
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
    1,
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
    const names = columnRange(sheet, 1, regions.firstRow, regions.lastRow - 1);

    charts.push(
      {
        title: t.regionChart,
        type: "column",
        series: [
          {
            name: text.tons,
            categories: names,
            values: columnRange(
              sheet,
              2,
              regions.firstRow,
              regions.lastRow - 1,
            ),
            color: "63A35C",
          },
          {
            name: text.drc,
            categories: names,
            values: columnRange(
              sheet,
              3,
              regions.firstRow,
              regions.lastRow - 1,
            ),
            color: colors.drc,
            kind: "line",
            secondary: true,
          },
        ],
        secondaryAxisFormat: "0%",
        anchor: { col: 5, row: regionStart - 3, width: 10, height: 18 },
      },
      {
        title: t.shareChart,
        type: "pie",
        series: [
          {
            name: text.tons,
            categories: names,
            values: columnRange(
              sheet,
              2,
              regions.firstRow,
              regions.lastRow - 1,
            ),
            color: "63A35C",
          },
        ],
        sliceColors: report.regions.map(
          (_, index) => regionColors[index % regionColors.length],
        ),
        anchor: { col: 15, row: regionStart - 3, width: 8, height: 18 },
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
        { header: nameHeader },
        { header: text.kg, format: formats.kg },
        { header: text.drc, format: formats.percent },
        { header: text.share, format: formats.percent },
      ],
      [
        ...top.map((item) => [
          name(item),
          item.tons * 1000,
          item.drc,
          share(item.tons),
        ]),
        ...(rows.length > topCount
          ? [[text.others, rest.tons * 1000, rest.drc, share(rest.tons)]]
          : []),
        [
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

    addDataBars(sheet, 2, table.firstRow, table.firstRow + top.length - 1);
    if (top.length)
      charts.push({
        title: chartTitle,
        type: "bar",
        series: [
          {
            name: text.kg,
            categories: columnRange(
              sheet,
              1,
              table.firstRow,
              table.firstRow + top.length - 1,
            ),
            values: columnRange(
              sheet,
              2,
              table.firstRow,
              table.firstRow + top.length - 1,
            ),
            color: "63A35C",
          },
        ],
        anchor: { col: 5, row: start - 1, width: 8, height: 16 },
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

  // Full lists.
  const suppliers = addSheet(
    workbook,
    t.suppliersSheet,
    [8, 14, 40, 14, 10, 10],
  );
  const supplierTable = writeTable(
    suppliers,
    writeTitle(suppliers, `${t.title} – ${t.suppliersSheet}`, notes),
    1,
    [
      { header: text.rank, align: "center" },
      { header: t.vendorCode },
      { header: t.supplier },
      { header: text.tons, format: formats.tonsDecimal },
      { header: text.drc, format: formats.percent },
      { header: text.share, format: formats.percent },
    ],
    report.vendors.map((item, index) => [
      index + 1,
      item.vendorKey ?? text.notAvailable,
      item.vendor ?? text.notAvailable,
      item.tons,
      item.drc,
      share(item.tons),
    ]),
    { banded: true },
  );

  addDataBars(suppliers, 4, supplierTable.firstRow, supplierTable.lastRow);
  const provinces = addSheet(
    workbook,
    t.provincesSheet,
    [8, 22, 22, 18, 14, 10, 10],
  );
  const provinceTable = writeTable(
    provinces,
    writeTitle(provinces, `${t.title} – ${t.provincesSheet}`, notes),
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

  addDataBars(provinces, 5, provinceTable.firstRow, provinceTable.lastRow);

  return { workbook, charts };
};
