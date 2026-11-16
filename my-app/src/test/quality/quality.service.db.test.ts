import type { RowDataPacket } from "mysql2";
import type { Pool } from "mysql2/promise";
import type { QualityRiskService } from "../../core/services/summary/qualityRisk.service";
import type { QualityTrendService } from "../../core/services/summary/qualityTrend.service";
import type { TestingOverviewService } from "../../core/services/summary/testingOverview.service";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

// Backs the "quality" page: the KPI tiles (total documents, tested %, DRC
// coverage), the monthly trends, the test-coverage overview by factory and
// vendor, and the province/district/subdistrict/vendor quality tables. Needs
// a real database; skips itself wherever DB_HOST isn't set (see
// purchasing.service.db.test.ts for why the service/db imports are deferred
// into beforeAll).
const hasDb = Boolean(process.env.DB_HOST);

type TestColumn = "DRC" | "Dirt" | "N2" | "P0" | "P30" | "PRI" | "MV" | "Ash";

const testColumns: TestColumn[] = [
  "DRC",
  "Dirt",
  "N2",
  "P0",
  "P30",
  "PRI",
  "MV",
  "Ash",
];
const otherColumns = testColumns.filter((column) => column !== "DRC");

// The page's definitions, written out here independently of the services,
// straight from the purchase lines in tb_materials:
// - Lines of a closed pond's merged batch (Batch 193…) are left out.
// - A line's reading is NULL when untested: %DRC is its quantity over its
//   gross weight, kept between 1 and 100; every other test is its lab value,
//   with 0 meaning untested. Cancelled lines (`drc_cancelled`, marked when
//   the summaries are built) have no readings.
// - A document's value for a test weights its lines' readings by quantity.
// - Averages over documents weight each by the quantity it was measured on.
const purchaseLine = "COALESCE(NULLIF(TRIM(`Batch`), ''), '') NOT LIKE '193%'";
const quantity = "`Qty in Un. of Entry`";
const lineDrc = `${quantity} * 100 / NULLIF(\`Gross weight\`, 0)`;
const reading = (column: TestColumn) =>
  column === "DRC"
    ? `CASE WHEN \`drc_cancelled\` = 0 AND ${lineDrc} BETWEEN 1 AND 100 THEN ${lineDrc} END`
    : `CASE WHEN \`drc_cancelled\` = 0 THEN NULLIF(\`${column}\`, 0) END`;
const documentKey = "NULLIF(TRIM(`Material Document`), '')";

// One row per document in `where`: `v_<test>` its value, `q_<test>` the
// quantity it was measured on.
const documents = (where = "1 = 1") => `
  SELECT
    ${testColumns
      .map(
        (column) =>
          `SUM(${reading(column)} * ${quantity}) / NULLIF(SUM(CASE WHEN ${reading(column)} IS NOT NULL THEN ${quantity} END), 0) AS v_${column},
    SUM(CASE WHEN ${reading(column)} IS NOT NULL THEN ${quantity} END) AS q_${column}`,
      )
      .join(",\n    ")}
  FROM tb_materials
  WHERE ${purchaseLine} AND ${documentKey} IS NOT NULL AND (${where})
  GROUP BY ${documentKey}
`;
const hasOther = otherColumns
  .map((column) => `v_${column} IS NOT NULL`)
  .join(" OR ");

// Over the documents in `where`: how many, how many have the test, its
// quantity-weighted average, and how many count as tested (DRC and another).
const coverage = (column: TestColumn, where?: string) => `
  SELECT COUNT(*) AS total,
    COUNT(v_${column}) AS inspected,
    SUM(v_${column} * q_${column}) / NULLIF(SUM(CASE WHEN v_${column} IS NOT NULL THEN q_${column} END), 0) AS average,
    SUM(CASE WHEN v_DRC IS NOT NULL AND (${hasOther}) THEN 1 ELSE 0 END) AS tested,
    SUM(CASE WHEN ${hasOther} THEN 1 ELSE 0 END) AS withOther
  FROM (${documents(where)}) per_document
`;

type CoverageRow = RowDataPacket & {
  total: number | string;
  inspected: number | string;
  average: number | string | null;
  tested: number | string;
  withOther: number | string;
};

const expectClose = (
  actual: number,
  expected: number,
  tolerance: number,
  message: string,
) => {
  const diff = Math.abs(actual - expected);

  expect(
    diff,
    `${message} (actual=${actual}, expected=${expected}, diff=${diff})`,
  ).toBeLessThan(tolerance);
};

// The quality page reads three services; the tests reach them through one object.
type QualityServices = Pick<
  QualityTrendService,
  "getMonthlyMaterialQuality" | "getMonthlyQualityByMaterial"
> &
  Pick<
    TestingOverviewService,
    | "getMaterialQualityOverview"
    | "getMaterialTestingOverviewByFactory"
    | "getMaterialTestingOverviewByVendor"
  > &
  Pick<QualityRiskService, "getMaterialQualityRisk">;

describe.skipIf(!hasDb)("Quality services — quality page numbers", () => {
  let service: QualityServices;
  let dbPool: Pool;

  const queryCoverage = async (
    column: TestColumn,
    where?: string,
    params: unknown[] = [],
  ) => {
    const [[row]] = await dbPool.query<CoverageRow[]>(
      coverage(column, where),
      params,
    );

    return {
      total: Number(row.total),
      inspected: Number(row.inspected),
      average: row.average === null ? null : Number(row.average),
      tested: Number(row.tested ?? 0),
      withOther: Number(row.withOther ?? 0),
    };
  };

  beforeAll(async () => {
    const [
      { QualityTrendService },
      { TestingOverviewService },
      { QualityRiskService },
      dbModule,
    ] = await Promise.all([
      import("../../core/services/summary/qualityTrend.service"),
      import("../../core/services/summary/testingOverview.service"),
      import("../../core/services/summary/qualityRisk.service"),
      import("@/src/lib/db"),
    ]);
    const trend = new QualityTrendService();
    const testing = new TestingOverviewService();
    const risk = new QualityRiskService();

    service = {
      getMonthlyMaterialQuality: () => trend.getMonthlyMaterialQuality(),
      getMonthlyQualityByMaterial: () => trend.getMonthlyQualityByMaterial(),
      getMaterialQualityOverview: () => testing.getMaterialQualityOverview(),
      getMaterialTestingOverviewByFactory: () =>
        testing.getMaterialTestingOverviewByFactory(),
      getMaterialTestingOverviewByVendor: (...args) =>
        testing.getMaterialTestingOverviewByVendor(...args),
      getMaterialQualityRisk: (...args) => risk.getMaterialQualityRisk(...args),
    };
    dbPool = dbModule.dbPool;
  });

  afterAll(() => dbPool.end());

  it("monthly DRC trend matches the documents of that month", async () => {
    const monthly = await service.getMonthlyMaterialQuality();
    const month = monthly.at(-1)?.month;

    expect(month).toBeDefined();
    const raw = await queryCoverage(
      "DRC",
      "DATE_FORMAT(`Document Date`, '%Y-%m') = ?",
      [month],
    );
    const drc = monthly.find(
      (row) => row.month === month && row.testName === "DRC",
    );

    expect(drc?.inspectedCount).toBe(raw.inspected);
    expectClose(
      drc!.coveragePercent,
      (raw.inspected / raw.total) * 100,
      0.01,
      "monthly DRC coverage",
    );
    expectClose(
      drc!.averageValue ?? 0,
      raw.average ?? 0,
      0.01,
      "monthly DRC average",
    );
  });

  it("monthly rubber-type trend uses each rubber type's documents", async () => {
    const grouped = await service.getMonthlyQualityByMaterial();
    const sample = grouped.find(
      (row) => row.testName === "DRC" && row.inspectedCount > 0,
    );

    expect(sample).toBeDefined();
    const raw = await queryCoverage(
      "DRC",
      "DATE_FORMAT(`Document Date`, '%Y-%m') = ? AND COALESCE(NULLIF(TRIM(`Material Description`), ''), 'N/A') = ?",
      [sample!.month, sample!.groupKey],
    );

    expect(sample!.documentCount).toBe(raw.total);
    expect(sample!.inspectedCount).toBe(raw.inspected);
    expectClose(
      sample!.averageValue ?? 0,
      raw.average ?? 0,
      0.01,
      "rubber-type monthly DRC average",
    );
  });

  // Every test in one check, so reading the wrong column for any one of them
  // shows up as that test's numbers being wrong.
  it.each(testColumns)(
    "the overview's %s coverage and average match the documents",
    async (column) => {
      const overview = await service.getMaterialQualityOverview();
      const row = overview.find((item) => item.testName === column);

      expect(row, `no "${column}" row in the overview`).toBeDefined();
      const raw = await queryCoverage(column);

      expect(row!.inspectedCount).toBe(raw.inspected);
      expectClose(
        row!.coveragePercent,
        (raw.inspected / raw.total) * 100,
        0.01,
        `${column} coverage`,
      );
      expectClose(
        row!.averageValue,
        raw.average ?? 0,
        0.01,
        `${column} average`,
      );
    },
  );

  it("uses the same all-document denominator in the KPI and overview", async () => {
    const [overview, byFactory] = await Promise.all([
      service.getMaterialQualityOverview(),
      service.getMaterialTestingOverviewByFactory(),
    ]);
    const factoryDocuments = byFactory.reduce(
      (sum, row) => sum + row.totalCount,
      0,
    );
    const raw = await queryCoverage("DRC");
    const drc = overview.find((row) => row.testName === "DRC");

    // Every document has a factory, so the factories' documents are all of them.
    expect(factoryDocuments).toBe(raw.total);
    expect(drc?.coveragePercent).toBeCloseTo(
      ((drc?.inspectedCount ?? 0) / raw.total) * 100,
    );
    expect(
      byFactory.reduce(
        (sum, row) =>
          sum +
          row.tests.find((test) => test.testName === "DRC")!.inspectedCount,
        0,
      ),
    ).toBe(drc?.inspectedCount);
  });

  it("testedDocumentCount never exceeds totalCount for any factory", async () => {
    const byFactory = await service.getMaterialTestingOverviewByFactory();

    byFactory.forEach((factory) => {
      expect(
        factory.testedDocumentCount,
        `factory "${factory.factoryLabel}" has more tested documents than total documents`,
      ).toBeLessThanOrEqual(factory.totalCount);
    });
  });

  // "Tested" means a valid %DRC plus at least one other test: the numerator
  // behind the page's tested-documents KPI.
  it("each factory's tested documents and coverage match its documents", async () => {
    const byFactory = await service.getMaterialTestingOverviewByFactory();

    expect(byFactory.length).toBeGreaterThan(0);
    for (const factory of byFactory) {
      const raw = await queryCoverage(
        "DRC",
        "NULLIF(TRIM(RIGHT(`Name 1`, 2)), '') = ?",
        [factory.factoryCode],
      );

      expect(factory.totalCount, factory.factoryLabel).toBe(raw.total);
      expect(factory.testedDocumentCount, factory.factoryLabel).toBe(
        raw.tested,
      );
      expect(factory.otherTestDocumentCount, factory.factoryLabel).toBe(
        raw.withOther,
      );
      const drc = factory.tests.find((test) => test.testName === "DRC")!;

      expect(drc.inspectedCount, factory.factoryLabel).toBe(raw.inspected);
      expectClose(
        drc.averageValue,
        raw.average ?? 0,
        0.01,
        `${factory.factoryLabel} %DRC`,
      );
    }
  });

  it("the largest vendor's tested documents and volume match its documents", async () => {
    const [sample] = await service.getMaterialTestingOverviewByVendor();

    expect(sample).toBeDefined();
    const raw = await queryCoverage("DRC", "NULLIF(TRIM(`Vendor`), '') = ?", [
      sample.vendorKey,
    ]);
    const [[volume]] = await dbPool.query<CoverageRow[]>(
      `SELECT SUM(${quantity}) / 1000 AS average FROM tb_materials
       WHERE ${purchaseLine} AND ${documentKey} IS NOT NULL
         AND NULLIF(TRIM(\`Vendor\`), '') = ?`,
      [sample.vendorKey],
    );

    expect(sample.totalCount).toBe(raw.total);
    expect(sample.testedDocumentCount).toBe(raw.tested);
    expect(
      sample.tests.find((test) => test.testName === "DRC")?.inspectedCount,
    ).toBe(raw.inspected);
    expectClose(
      sample.totalVolumeTon,
      Number(volume.average),
      0.001,
      "vendor volume",
    );
  });

  // The area and vendor tables' %DRC weights every tested line by its
  // quantity, as the %DRC page does.
  it("the quality tables' %DRC and tested documents match each area's documents", async () => {
    const risk = await service.getMaterialQualityRisk();
    const samples = [
      {
        row: risk.province[0],
        where: "NULLIF(TRIM(`Province Name`), '') = ?",
        params: [risk.province[0].provinceName],
      },
      {
        row: risk.district[0],
        where:
          "NULLIF(TRIM(`Province Name`), '') = ? AND NULLIF(TRIM(`District Name`), '') = ?",
        params: [risk.district[0].provinceName, risk.district[0].districtName],
      },
      {
        row: risk.subdistrict[0],
        where:
          "NULLIF(TRIM(`Province Name`), '') = ? AND NULLIF(TRIM(`District Name`), '') = ? AND NULLIF(TRIM(`Origin Name`), '') = ?",
        params: [
          risk.subdistrict[0].provinceName,
          risk.subdistrict[0].districtName,
          risk.subdistrict[0].subdistrictName,
        ],
      },
      {
        row: risk.vendor[0],
        where:
          "COALESCE(NULLIF(TRIM(`Vendor Name`), ''), NULLIF(TRIM(`Vendor`), '')) = ?",
        params: [risk.vendor[0].vendorName],
      },
    ];

    for (const { row, where, params } of samples) {
      const raw = await queryCoverage("DRC", where, params);
      const label = params.join(" / ");

      expect(row.documentCount, label).toBe(raw.total);
      expect(row.testedDocumentCount, label).toBe(raw.tested);
      expectClose(row.drc, raw.average ?? 0, 0.01, `${label} %DRC`);
    }
  });

  it("defaults to 10 areas by DRC and 10 vendors by purchase volume", async () => {
    const risk = await service.getMaterialQualityRisk();

    for (const rows of [risk.province, risk.district, risk.subdistrict]) {
      expect(rows.length).toBeGreaterThan(1);
      expect(rows.length).toBeLessThanOrEqual(10);
      for (let index = 1; index < rows.length; index += 1) {
        expect(rows[index - 1].drc).toBeGreaterThanOrEqual(rows[index].drc);
      }
    }
    expect(risk.vendor).toHaveLength(10);
    for (let index = 1; index < risk.vendor.length; index += 1) {
      expect(risk.vendor[index - 1].totalVolumeTon).toBeGreaterThanOrEqual(
        risk.vendor[index].totalVolumeTon,
      );
    }
  });

  it("can return all quality rows so another column can rank beyond the default top 10", async () => {
    const limited = await service.getMaterialQualityRisk();
    const all = await service.getMaterialQualityRisk(null);

    for (const mode of [
      "province",
      "district",
      "subdistrict",
      "vendor",
    ] as const) {
      expect(all[mode].length).toBeGreaterThanOrEqual(limited[mode].length);
      expect(all[mode].slice(0, 10)).toEqual(limited[mode]);
    }
    expect(all.vendor.length).toBeGreaterThan(10);
  });
});
