import type { RowDataPacket } from "mysql2";
import type { Pool } from "mysql2/promise";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { QualitySummaryService as QualitySummaryServiceType } from "./quality.service";
import { materialTableName } from "./sql";

// Backs the "quality" page: the 4 KPI tiles (total documents, tested %, DRC
// coverage, lowest coverage), the test-coverage overview, and the
// province/district/vendor quality-risk tables. Needs a real database; skips
// itself wherever DB_HOST isn't set (see purchasing.service.test.ts for why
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
  inspected: number;
  average: number | string | null;
};
type TestedCountRow = RowDataPacket & { tested: number; withOther: number; total: number };
type AverageRow = RowDataPacket & { average: number | string | null };

const expectClose = (actual: number, expected: number, tolerance: number, message: string) => {
  const diff = Math.abs(actual - expected);

  expect(
    diff,
    `${message} (actual=${actual}, expected=${expected}, diff=${diff})`,
  ).toBeLessThan(tolerance);
};

describe.skipIf(!hasDb)("QualitySummaryService — quality page numbers", () => {
  let service: QualitySummaryServiceType;
  let dbPool: Pool;

  beforeAll(async () => {
    const [{ QualitySummaryService }, dbModule] = await Promise.all([
      import("./quality.service"),
      import("@/src/lib/db"),
    ]);

    service = new QualitySummaryService();
    dbPool = dbModule.dbPool;
  });

  afterAll(() => dbPool.end());

  // getMaterialQualityOverview() groups by *document* (one row per unique
  // `Material Document`, not per material line), unlike every volume query
  // elsewhere which groups by material/vendor/factory. This checks the
  // overview's implicit "total documents" denominator (used for every
  // coveragePercent) against an independent COUNT(DISTINCT Material
  // Document), to make sure the page's "เอกสารรับซื้อทั้งหมด"-style
  // percentages aren't silently counting material *lines* instead of
  // documents.
  // IMPORTANT: a `Material Document` can span several material lines (rows),
  // so the service's `document_quality` CTE first averages each column
  // *within* a document, and only then averages those per-document figures
  // across documents. A flat `AVG(...)` over raw rows is NOT the same number
  // whenever a document's lines disagree (and several columns here do vary
  // line-to-line within one document) — every independent query below
  // reproduces that same two-step shape for a true comparison, instead of
  // silently checking a different (flatter) statistic.
  const perDocumentAverage = (column: TestColumn) => `
    SELECT AVG(${testExpression(column)}) AS value
    FROM \`${materialTableName}\`
    WHERE NULLIF(TRIM(\`Material Document\`), '') IS NOT NULL
    GROUP BY NULLIF(TRIM(\`Material Document\`), '')
  `;

  it("getMaterialQualityOverview's coverage % is computed over distinct documents, not rows", async () => {
    const overview = await service.getMaterialQualityOverview();
    const drcRow = overview.find((row) => row.testName === "DRC");

    expect(drcRow, "no DRC row in getMaterialQualityOverview").toBeDefined();

    const [[totalDocs]] = await dbPool.query<DocumentCountRow[]>(`
      SELECT COUNT(DISTINCT NULLIF(TRIM(\`Material Document\`), '')) AS count
      FROM \`${materialTableName}\`
      WHERE NULLIF(TRIM(\`Material Document\`), '') IS NOT NULL
    `);
    const [[drcCoverage]] = await dbPool.query<CoverageRow[]>(`
      SELECT COUNT(value) AS inspected, AVG(value) AS average
      FROM (${perDocumentAverage("DRC")}) per_document
    `);
    const expectedCoverage = (drcCoverage.inspected / totalDocs.count) * 100;

    expect(drcRow!.inspectedCount).toBe(drcCoverage.inspected);
    expectClose(drcRow!.coveragePercent, expectedCoverage, 0.1, "DRC coveragePercent");
    expectClose(drcRow!.averageValue, Number(drcCoverage.average ?? 0), 0.05, "DRC averageValue");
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

      expect(row, `no "${column}" row in getMaterialQualityOverview`).toBeDefined();

      const [[totalDocs]] = await dbPool.query<DocumentCountRow[]>(`
        SELECT COUNT(DISTINCT NULLIF(TRIM(\`Material Document\`), '')) AS count
        FROM \`${materialTableName}\`
        WHERE NULLIF(TRIM(\`Material Document\`), '') IS NOT NULL
      `);
      const [[coverage]] = await dbPool.query<CoverageRow[]>(`
        SELECT COUNT(value) AS inspected, AVG(value) AS average
        FROM (${perDocumentAverage(column)}) per_document
      `);
      const expectedCoverage = (coverage.inspected / totalDocs.count) * 100;

      expect(row!.inspectedCount).toBe(coverage.inspected);
      expectClose(row!.coveragePercent, expectedCoverage, 0.1, `${column} coveragePercent`);
      expectClose(row!.averageValue, Number(coverage.average ?? 0), 0.05, `${column} averageValue`);
    },
  );

  // The quality page's "เอกสารรับซื้อทั้งหมด" and "เอกสารที่ทดสอบ" KPI tiles are
  // NOT read from getMaterialQualityOverview — they're derived in
  // quality/page.tsx by summing `totalCount` / `testedDocumentCount` across
  // every row of getMaterialTestingOverviewByFactory(). That query groups by
  // (factory, document) instead of just document, so a document whose rows
  // span more than one factory code would be double-counted when summed —
  // this checks the summed total against the document-level count used by
  // the overview query, to catch that kind of drift between the two KPIs
  // shown side by side on the page.
  it("sum of per-factory totalCount matches the overview's distinct-document count", async () => {
    const [overview, byFactory] = await Promise.all([
      service.getMaterialQualityOverview(),
      service.getMaterialTestingOverviewByFactory(),
    ]);
    const summedTotalCount = byFactory.reduce((sum, row) => sum + row.totalCount, 0);

    const [[totalDocs]] = await dbPool.query<DocumentCountRow[]>(`
      SELECT COUNT(DISTINCT NULLIF(TRIM(\`Material Document\`), '')) AS count
      FROM \`${materialTableName}\`
      WHERE NULLIF(TRIM(\`Material Document\`), '') IS NOT NULL
    `);

    // Not a tolerance check: report the exact numbers either way, since any
    // gap here directly explains a visible inconsistency between the two
    // KPI tiles on the page (and a factory-less document, same root cause as
    // the purchasing page's province gap, would show up here too).
    expect(
      summedTotalCount,
      `sum(getMaterialTestingOverviewByFactory[].totalCount)=${summedTotalCount} vs ` +
        `distinct documents=${totalDocs.count} vs overview's own total ` +
        `(from coveragePercent=100% basis, see DRC row inspectedCount/coveragePercent*100)=` +
        `${Math.round((overview[0].inspectedCount / overview[0].coveragePercent) * 100)}`,
    ).toBe(totalDocs.count);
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

    expect(sample, "getMaterialTestingOverviewByFactory returned no rows").toBeDefined();

    const [[raw]] = await dbPool.query<TestedCountRow[]>(
      `
        SELECT
          SUM(CASE WHEN hasDrc AND hasOther THEN 1 ELSE 0 END) AS tested,
          SUM(CASE WHEN hasOther THEN 1 ELSE 0 END) AS withOther,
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

    expect(sample, "getMaterialQualityRisk returned no province rows").toBeDefined();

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

    expectClose(sample.drc, Number(raw?.average ?? 0), 0.05, `plain-average %DRC for "${sample.provinceName}"`);
  });
});
