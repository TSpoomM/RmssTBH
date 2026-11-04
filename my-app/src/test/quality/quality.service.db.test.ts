import type { RowDataPacket } from "mysql2";
import type { Pool } from "mysql2/promise";
import type { QualityRiskService } from "../../core/services/summary/qualityRisk.service";
import type { QualityTrendService } from "../../core/services/summary/qualityTrend.service";
import type { TestingOverviewService } from "../../core/services/summary/testingOverview.service";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { materialTableName } from "../../core/services/summary/sql";

// Backs the "quality" page: the 4 KPI tiles (total documents, tested %, DRC
// coverage, lowest coverage), the test-coverage overview, and the
// province/district/vendor quality-risk tables. Needs a real database; skips
// itself wherever DB_HOST isn't set (see purchasing.service.db.test.ts for why
// the service/db imports are deferred into beforeAll).
const hasDb = Boolean(process.env.DB_HOST);

type TestColumn = "DRC" | "Dirt" | "N2" | "P0" | "P30" | "PRI" | "MV" | "Ash";

// Mirrors the per-test SQL fragments inside getMaterialQualityOverview /
// getMaterialTestingOverviewByFactory: DRC's validity window is 1–100,
// everything else just excludes 0 (treated as "not measured").
const testExpression = (column: TestColumn) =>
  column === "DRC"
    ? "CASE WHEN `DRC` BETWEEN 1 AND 100 THEN `DRC` END"
    : `NULLIF(\`${column}\`, 0)`;

type DocumentCountRow = RowDataPacket & { count: number };
type CoverageRow = RowDataPacket & {
  total: number;
  inspected: number;
  average: number | string | null;
};
type TestedCountRow = RowDataPacket & {
  tested: number;
  withOther: number;
  total: number;
  drcInspected: number;
};
type AverageRow = RowDataPacket & { average: number | string | null };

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

  it("monthly DRC trend matches document-level values", async () => {
    const monthly = await service.getMonthlyMaterialQuality();
    const month = monthly[0]?.month;

    expect(month).toBeDefined();

    const [rows] = await dbPool.query<CoverageRow[]>(
      `
      SELECT COUNT(*) AS total, COUNT(drc) AS inspected, AVG(drc) AS average
      FROM (
        SELECT AVG(CASE WHEN \`DRC\` BETWEEN 1 AND 100 THEN \`DRC\` END) AS drc
        FROM \`${materialTableName}\`
        WHERE DATE_FORMAT(\`Document Date\`, '%Y-%m') = ?
          AND NULLIF(TRIM(\`Material Document\`), '') IS NOT NULL
        GROUP BY NULLIF(TRIM(\`Material Document\`), '')
      ) documents
    `,
      [month],
    );
    const drc = monthly.find(
      (row) => row.month === month && row.testName === "DRC",
    );

    expect(drc?.inspectedCount).toBe(Number(rows[0]?.inspected));
    expectClose(
      drc!.coveragePercent,
      (Number(rows[0]?.inspected) / Number(rows[0]?.total)) * 100,
      0.01,
      "monthly DRC coverage",
    );
    expectClose(
      drc!.averageValue ?? 0,
      Number(rows[0]?.average ?? 0),
      0.01,
      "monthly DRC average",
    );
  });

  it("monthly material trend uses each rubber type's documents", async () => {
    const grouped = await service.getMonthlyQualityByMaterial();
    const sample = grouped.find(
      (row) => row.testName === "DRC" && row.inspectedCount > 0,
    );

    expect(sample).toBeDefined();

    const [[raw]] = await dbPool.query<CoverageRow[]>(
      `
      SELECT COUNT(*) AS total, COUNT(drc) AS inspected, AVG(drc) AS average
      FROM (
        SELECT AVG(CASE WHEN \`DRC\` BETWEEN 1 AND 100 THEN \`DRC\` END) AS drc
        FROM \`${materialTableName}\`
        WHERE DATE_FORMAT(\`Document Date\`, '%Y-%m') = ?
          AND COALESCE(NULLIF(TRIM(\`Material Description\`), ''), 'N/A') = ?
          AND NULLIF(TRIM(\`Material Document\`), '') IS NOT NULL
        GROUP BY NULLIF(TRIM(\`Material Document\`), '')
      ) documents
    `,
      [sample!.month, sample!.groupKey],
    );

    expect(sample!.documentCount).toBe(Number(raw.total));
    expect(sample!.inspectedCount).toBe(Number(raw.inspected));
    expectClose(
      sample!.coveragePercent,
      (Number(raw.inspected) / Number(raw.total)) * 100,
      0.01,
      "material monthly DRC coverage",
    );
    expectClose(
      sample!.averageValue ?? 0,
      Number(raw.average ?? 0),
      0.01,
      "material monthly DRC average",
    );
  });

  // Recompute each test's coverage across all purchase documents.
  const perDocumentAverage = (column: TestColumn) => `
    SELECT AVG(${testExpression(column)}) AS value
    FROM \`${materialTableName}\`
    WHERE NULLIF(TRIM(\`Material Document\`), '') IS NOT NULL
    GROUP BY NULLIF(TRIM(\`Material Document\`), '')
  `;

  it("getMaterialQualityOverview's DRC coverage uses all documents", async () => {
    const overview = await service.getMaterialQualityOverview();
    const drcRow = overview.find((row) => row.testName === "DRC");

    expect(drcRow, "no DRC row in getMaterialQualityOverview").toBeDefined();

    const [[drcCoverage]] = await dbPool.query<CoverageRow[]>(`
      SELECT COUNT(*) AS total, COUNT(value) AS inspected, AVG(value) AS average
      FROM (${perDocumentAverage("DRC")}) per_document
    `);
    const expectedCoverage = (drcCoverage.inspected / drcCoverage.total) * 100;

    expect(drcRow!.inspectedCount).toBe(drcCoverage.inspected);
    expectClose(
      drcRow!.coveragePercent,
      expectedCoverage,
      0.1,
      "DRC coveragePercent",
    );
    expectClose(
      drcRow!.averageValue,
      Number(drcCoverage.average ?? 0),
      0.05,
      "DRC averageValue",
    );
  });

  // Every non-DRC test (Dirt, N2, P0, P30, PRI, MV, Ash) uses the same
  // "exclude 0" rule (NULLIF(col, 0)) rather than DRC's 1–100 window. This
  // loop checks all seven in one pass against the same independent-query
  // shape, so a column name typo in any one of the UNION ALL branches in
  // getMaterialQualityOverview (e.g. reading `P0` for the `P30` row) would
  // show up as that specific test's numbers being wrong.
  it.each<TestColumn>(["Dirt", "N2", "P0", "P30", "PRI", "MV", "Ash"])(
    "getMaterialQualityOverview's %s coverage/average matches an independent recomputation",
    async (column) => {
      const overview = await service.getMaterialQualityOverview();
      const row = overview.find((item) => item.testName === column);

      expect(
        row,
        `no "${column}" row in getMaterialQualityOverview`,
      ).toBeDefined();

      const [[coverage]] = await dbPool.query<CoverageRow[]>(`
        SELECT COUNT(*) AS total, COUNT(value) AS inspected, AVG(value) AS average
        FROM (${perDocumentAverage(column)}) per_document
      `);
      const expectedCoverage = (coverage.inspected / coverage.total) * 100;

      expect(row!.inspectedCount).toBe(coverage.inspected);
      expectClose(
        row!.coveragePercent,
        expectedCoverage,
        0.1,
        `${column} coveragePercent`,
      );
      expectClose(
        row!.averageValue,
        Number(coverage.average ?? 0),
        0.05,
        `${column} averageValue`,
      );
    },
  );

  it("uses the same all-document denominator in the KPI and overview", async () => {
    const [overview, byFactory] = await Promise.all([
      service.getMaterialQualityOverview(),
      service.getMaterialTestingOverviewByFactory(),
    ]);
    const summedTotalCount = byFactory.reduce(
      (sum, row) => sum + row.totalCount,
      0,
    );

    const [[totalDocs]] = await dbPool.query<DocumentCountRow[]>(`
      SELECT COUNT(DISTINCT NULLIF(TRIM(\`Material Document\`), '')) AS count
      FROM \`${materialTableName}\`
      WHERE NULLIF(TRIM(\`Material Document\`), '') IS NOT NULL
    `);

    expect(summedTotalCount).toBe(totalDocs.count);
    const drc = overview.find((row) => row.testName === "DRC");

    expect(drc?.coveragePercent).toBeCloseTo(
      ((drc?.inspectedCount ?? 0) / summedTotalCount) * 100,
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

  // testedDocumentCount requires a valid DRC and at least one of the seven
  // other test columns. This is the numerator
  // behind the quality page's "เอกสารที่ทดสอบ" (%) KPI. This just sanity-checks
  // the invariant that must hold regardless of the data: you can't have more
  // tested documents than total documents at any factory.
  it("testedDocumentCount never exceeds totalCount for any factory", async () => {
    const byFactory = await service.getMaterialTestingOverviewByFactory();

    byFactory.forEach((factory) => {
      expect(
        factory.testedDocumentCount,
        `factory "${factory.factoryLabel}" has more tested documents than total documents`,
      ).toBeLessThanOrEqual(factory.totalCount);
    });
  });

  // Same invariant, independently recomputed for one factory: "tested" is
  // defined as valid DRC plus at least one of Dirt/N2/P0/P30/PRI/MV/Ash.
  // This re-derives the count directly (not by trusting the
  // service's own OR condition) to make sure that definition — and not some
  // other column — is really what's driving the page's % figure.
  it("testedDocumentCount for one factory matches an independent recomputation", async () => {
    const byFactory = await service.getMaterialTestingOverviewByFactory();
    const sample = byFactory[0];

    expect(
      sample,
      "getMaterialTestingOverviewByFactory returned no rows",
    ).toBeDefined();

    const [[raw]] = await dbPool.query<TestedCountRow[]>(
      `
        SELECT
          SUM(CASE WHEN hasDrc AND hasOther THEN 1 ELSE 0 END) AS tested,
          SUM(CASE WHEN hasOther THEN 1 ELSE 0 END) AS withOther,
          SUM(CASE WHEN hasDrc THEN 1 ELSE 0 END) AS drcInspected,
          COUNT(*) AS total
        FROM (
          -- "Tested" means at least one row *in this document* has a non-zero
          -- value for one of these columns — MAX(...) IS NOT NULL over the
          -- group captures that; picking an arbitrary row's raw column value
          -- (no aggregate) would read one unspecified row per MySQL's lenient
          -- GROUP BY, not "any row in the group".
          SELECT
            MAX(CASE WHEN \`DRC\` BETWEEN 1 AND 100 THEN 1 ELSE 0 END) = 1 AS hasDrc,
            (
              MAX(NULLIF(\`N2\`, 0)) IS NOT NULL OR MAX(NULLIF(\`P0\`, 0)) IS NOT NULL OR
              MAX(NULLIF(\`P30\`, 0)) IS NOT NULL OR MAX(NULLIF(\`PRI\`, 0)) IS NOT NULL OR
              MAX(NULLIF(\`MV\`, 0)) IS NOT NULL OR MAX(NULLIF(\`Dirt\`, 0)) IS NOT NULL OR
              MAX(NULLIF(\`Ash\`, 0)) IS NOT NULL
            ) AS hasOther
          FROM \`${materialTableName}\`
          WHERE NULLIF(TRIM(RIGHT(\`Name 1\`, 2)), '') = ?
            AND NULLIF(TRIM(\`Material Document\`), '') IS NOT NULL
          GROUP BY NULLIF(TRIM(\`Material Document\`), '')
        ) per_document
      `,
      [sample.factoryCode],
    );

    expect(sample.testedDocumentCount).toBe(Number(raw?.tested ?? 0));
    expect(sample.otherTestDocumentCount).toBe(Number(raw?.withOther ?? 0));
    expect(sample.totalCount).toBe(Number(raw?.total ?? 0));
    expect(
      sample.tests.find((test) => test.testName === "DRC")?.inspectedCount,
    ).toBe(Number(raw?.drcInspected ?? 0));
    sample.tests.forEach((test) => {
      expect(test.coveragePercent).toBeCloseTo(
        (test.inspectedCount / sample.totalCount) * 100,
      );
    });
  });

  it("testedDocumentCount for a vendor also requires DRC and another test", async () => {
    const vendors = await service.getMaterialTestingOverviewByVendor();
    const sample = vendors[0];

    expect(sample).toBeDefined();

    const [[raw]] = await dbPool.query<TestedCountRow[]>(
      `
        SELECT
          SUM(hasDrc AND hasOther) AS tested,
          SUM(hasOther) AS withOther,
          SUM(hasDrc) AS drcInspected,
          COUNT(*) AS total
        FROM (
          SELECT
            MAX(CASE WHEN \`DRC\` BETWEEN 1 AND 100 THEN 1 ELSE 0 END) = 1 AS hasDrc,
            MAX(
              NULLIF(\`N2\`, 0) IS NOT NULL OR NULLIF(\`P0\`, 0) IS NOT NULL OR
              NULLIF(\`P30\`, 0) IS NOT NULL OR NULLIF(\`PRI\`, 0) IS NOT NULL OR
              NULLIF(\`MV\`, 0) IS NOT NULL OR NULLIF(\`Dirt\`, 0) IS NOT NULL OR
              NULLIF(\`Ash\`, 0) IS NOT NULL
            ) = 1 AS hasOther
          FROM \`${materialTableName}\`
          WHERE NULLIF(TRIM(\`Vendor\`), '') = ?
            AND NULLIF(TRIM(\`Material Document\`), '') IS NOT NULL
          GROUP BY NULLIF(TRIM(\`Material Document\`), '')
        ) per_document
      `,
      [sample.vendorKey],
    );

    expect(sample.testedDocumentCount).toBe(Number(raw?.tested ?? 0));
    expect(sample.totalCount).toBe(Number(raw?.total ?? 0));
    expect(
      sample.tests.find((test) => test.testName === "DRC")?.inspectedCount,
    ).toBe(Number(raw?.drcInspected ?? 0));
    sample.tests.forEach((test) => {
      expect(test.coveragePercent).toBeCloseTo(
        (test.inspectedCount / sample.totalCount) * 100,
      );
    });
  });

  // getMaterialQualityRisk()'s province table groups documents by Province
  // Name only; its "drc" column is a plain (unweighted) AVG(DRC) across those
  // documents, unlike the volume-weighted averages on the %DRC page — this
  // isn't a bug, but it IS a different definition of "average %DRC" than the
  // drc page uses for the same raw column, so this test exists to pin down
  // *which* average this table is actually showing (plain, not
  // volume-weighted) rather than assume it matches the other page.
  it("quality risk table's province DRC average is a plain (unweighted) average", async () => {
    const risk = await service.getMaterialQualityRisk();
    const sample = risk.province[0];

    expect(
      sample,
      "getMaterialQualityRisk returned no province rows",
    ).toBeDefined();

    const [[raw]] = await dbPool.query<AverageRow[]>(
      `
        SELECT AVG(drc) AS average
        FROM (
          SELECT AVG(CASE WHEN \`DRC\` BETWEEN 1 AND 100 THEN \`DRC\` END) AS drc
          FROM \`${materialTableName}\`
          WHERE NULLIF(TRIM(\`Province Name\`), '') = ?
            AND NULLIF(TRIM(\`Material Document\`), '') IS NOT NULL
          GROUP BY NULLIF(TRIM(\`Material Document\`), '')
        ) per_document
      `,
      [sample.provinceName],
    );

    expectClose(
      sample.drc,
      Number(raw?.average ?? 0),
      0.05,
      `plain-average %DRC for "${sample.provinceName}"`,
    );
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

  it("counts tested documents in province, district, subdistrict, and vendor quality tables", async () => {
    const risk = await service.getMaterialQualityRisk();
    const samples = [
      {
        row: risk.province[0],
        condition: "NULLIF(TRIM(`Province Name`), '') = ?",
        params: [risk.province[0].provinceName],
      },
      {
        row: risk.district[0],
        condition:
          "NULLIF(TRIM(`Province Name`), '') = ? AND NULLIF(TRIM(`District Name`), '') = ?",
        params: [risk.district[0].provinceName, risk.district[0].districtName],
      },
      {
        row: risk.subdistrict[0],
        condition:
          "NULLIF(TRIM(`Province Name`), '') = ? AND NULLIF(TRIM(`District Name`), '') = ? AND NULLIF(TRIM(`Origin Name`), '') = ?",
        params: [
          risk.subdistrict[0].provinceName,
          risk.subdistrict[0].districtName,
          risk.subdistrict[0].subdistrictName,
        ],
      },
      {
        row: risk.vendor[0],
        condition: "NULLIF(TRIM(`Vendor Name`), '') = ?",
        params: [risk.vendor[0].vendorName],
      },
    ];

    for (const { row, condition, params } of samples) {
      const [[counts]] = await dbPool.query<TestedCountRow[]>(
        `SELECT COUNT(*) AS total,
          SUM(hasDrc = 1 AND hasOther = 1) AS tested
        FROM (
          SELECT
            MAX(CASE WHEN \`DRC\` BETWEEN 1 AND 100 THEN 1 ELSE 0 END) AS hasDrc,
            MAX(CASE WHEN
              NULLIF(\`Dirt\`, 0) IS NOT NULL OR NULLIF(\`N2\`, 0) IS NOT NULL OR
              NULLIF(\`P0\`, 0) IS NOT NULL OR NULLIF(\`P30\`, 0) IS NOT NULL OR
              NULLIF(\`PRI\`, 0) IS NOT NULL OR NULLIF(\`MV\`, 0) IS NOT NULL OR
              NULLIF(\`Ash\`, 0) IS NOT NULL THEN 1 ELSE 0 END) AS hasOther
          FROM \`${materialTableName}\`
          WHERE ${condition}
            AND NULLIF(TRIM(\`Material Document\`), '') IS NOT NULL
          GROUP BY NULLIF(TRIM(\`Material Document\`), '')
        ) per_document`,
        params,
      );

      expect(row.documentCount).toBe(Number(counts.total));
      expect(row.testedDocumentCount).toBe(Number(counts.tested));
    }
  });
});
