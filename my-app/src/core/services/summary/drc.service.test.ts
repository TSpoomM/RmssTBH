import type { RowDataPacket } from "mysql2";
import type { Pool } from "mysql2/promise";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { DrcSummaryService as DrcSummaryServiceType } from "./drc.service";
import { materialTableName, quantityColumnName } from "./sql";

// Backs the "%DRC" page: the monthly trend, and the three vendor/factory/
// material breakdown pies. All three queries share the same validity filter
// (valid DRC readings with signed quantities), which every check here re-applies
// independently — the point is to catch the filter drifting between queries,
// not just typos in the averaging formula. Needs a real database; skips
// itself wherever DB_HOST isn't set (see purchasing.service.test.ts for why
// the service/db imports are deferred into beforeAll).
const hasDb = Boolean(process.env.DB_HOST);

// `DRC` is the lab-measured dry rubber content percentage on each line; valid
// readings are 1–100, and 0/blank/out-of-range values are excluded by every
// DRC query (see the shared `WHERE \`DRC\` BETWEEN 1 AND 100` in drc.service.ts).
const validDrcFilter = `\`DRC\` BETWEEN 1 AND 100`;

type WeightedDrcRow = RowDataPacket & {
  totalVolumeTon: number | string | null;
  averageDrc: number | string | null;
};

type VendorVolumeRow = RowDataPacket & {
  vendorKey: string | null;
  totalVolumeTon: number | string | null;
};

type VendorMaterialVolumeRow = VendorVolumeRow & {
  materialDescription: string;
};

const sumVolume = (rows: { totalVolumeTon: number }[]) =>
  rows.reduce((total, row) => total + row.totalVolumeTon, 0);

const expectCloseVolume = (actual: number, expected: number, message: string) => {
  const diff = Math.abs(actual - expected);

  expect(
    diff,
    `${message} (actual=${actual}, expected=${expected}, diff=${diff})`,
  ).toBeLessThan(1);
};

const expectCloseDrc = (actual: number, expected: number, message: string) => {
  const diff = Math.abs(actual - expected);

  expect(
    diff,
    `${message} (actual=${actual}, expected=${expected}, diff=${diff})`,
  ).toBeLessThan(0.05);
};

describe.skipIf(!hasDb)("DrcSummaryService — %DRC page numbers", () => {
  let service: DrcSummaryServiceType;
  let dbPool: Pool;

  beforeAll(async () => {
    const [{ DrcSummaryService }, dbModule] = await Promise.all([
      import("./drc.service"),
      import("@/src/lib/db"),
    ]);

    service = new DrcSummaryService();
    dbPool = dbModule.dbPool;
  });

  afterAll(() => dbPool.end());

  // getMaterialDrcByFactory()'s averageDrc is volume-weighted
  // (SUM(DRC*Qty)/SUM(Qty)), not a plain AVG(DRC) — a factory that moves a
  // little high-DRC and a lot of low-DRC material should read close to the
  // low-DRC number, not the midpoint. This recomputes both the weighted
  // volume and the weighted average for one factory directly from raw rows
  // and checks they match, to make sure the weighting wasn't accidentally
  // dropped (e.g. a plain AVG(DRC) would silently pass every other test here
  // but give a materially wrong number on the page).
  it("getMaterialDrcByFactory's weighted average matches an independent recomputation", async () => {
    const byFactory = await service.getMaterialDrcByFactory();
    const sample = byFactory[0];

    expect(sample, "getMaterialDrcByFactory returned no rows").toBeDefined();

    // The label is built by formatFactoryLabel as "<name> (<code>)" (or just
    // "<code>" with no name) — pull the real factory code back out of it so
    // the independent query below filters on the exact same factory, instead
    // of guessing which factory this row belongs to.
    const codeMatch = sample.name.match(/\(([^)]+)\)$/);
    const factoryCode = codeMatch ? codeMatch[1] : sample.name;

    // Sum every material row the service returned for this factory, so the
    // comparison covers the same "whole factory" the independent query does.
    const factoryTotal = byFactory
      .filter((row) => row.name === sample.name)
      .reduce(
        (totals, row) => ({
          totalVolumeTon: totals.totalVolumeTon + row.totalVolumeTon,
          weightedDrc: totals.weightedDrc + row.averageDrc * row.totalVolumeTon,
        }),
        { totalVolumeTon: 0, weightedDrc: 0 },
      );

    // Independently recompute the *whole factory's* weighted DRC (across all
    // its materials) straight from the table.
    const [[raw]] = await dbPool.query<WeightedDrcRow[]>(
      `
        SELECT
          SUM(netQty) / 1000 AS totalVolumeTon,
          SUM(weightedDrc) / NULLIF(SUM(netQty), 0) AS averageDrc
        FROM (
          SELECT
            SUM(\`${quantityColumnName}\`) AS netQty,
            SUM(\`DRC\` * \`${quantityColumnName}\`) AS weightedDrc
          FROM \`${materialTableName}\`
          WHERE ${validDrcFilter}
            AND NULLIF(TRIM(RIGHT(\`Name 1\`, 2)), '') = ?
          GROUP BY COALESCE(NULLIF(TRIM(\`Material Description\`), ''), 'N/A')
          HAVING SUM(\`${quantityColumnName}\`) > 0
        ) AS material_totals
      `,
      [factoryCode],
    );

    expectCloseVolume(
      factoryTotal.totalVolumeTon,
      Number(raw?.totalVolumeTon ?? 0),
      `total volume for "${sample.name}" (across all its materials)`,
    );
    expectCloseDrc(
      factoryTotal.weightedDrc / factoryTotal.totalVolumeTon,
      Number(raw?.averageDrc ?? 0),
      `weighted average %DRC for "${sample.name}"`,
    );
  });

  // getMaterialDrcByVendor(limit) first picks the top-`limit` vendors *by
  // net volume among rows with a valid DRC reading*, then computes each one's
  // %DRC — it is deliberately not "top vendors overall" (a vendor could ship
  // a lot of material with no DRC test and still show up low here). This
  // confirms the vendor_totals subquery's filter really matches the outer
  // query's filter, by independently picking the top-5 vendors under the
  // same condition and checking the service returns exactly that set.
  it("getMaterialDrcByVendor picks the top vendors by DRC-valid volume, not by overall volume", async () => {
    const limit = 5;
    const byVendor = await service.getMaterialDrcByVendor(limit);
    const vendorNames = new Set(byVendor.map((row) => row.name));

    expect(vendorNames.size, "expected vendors to be grouped under <= limit names").toBeLessThanOrEqual(limit);

    const [rawVendors] = await dbPool.query<VendorVolumeRow[]>(
      `
        SELECT
          COALESCE(MIN(NULLIF(TRIM(\`Vendor Name\`), '')), NULLIF(TRIM(\`Vendor\`), '')) AS vendorKey,
          COALESCE(SUM(\`${quantityColumnName}\`), 0) / 1000 AS totalVolumeTon
        FROM \`${materialTableName}\`
        WHERE ${validDrcFilter}
          AND NULLIF(TRIM(\`Vendor\`), '') IS NOT NULL
        GROUP BY NULLIF(TRIM(\`Vendor\`), '')
        HAVING SUM(\`${quantityColumnName}\`) > 0
        ORDER BY totalVolumeTon DESC
        LIMIT ?
      `,
      [limit],
    );
    const expectedNames = new Set(rawVendors.map((row) => row.vendorKey));

    expect(vendorNames).toEqual(expectedNames);
  });

  it("vendor material volumes use signed quantities so returns cancel purchases", async () => {
    const byVendor = await service.getMaterialDrcByVendor();
    const [rawRows] = await dbPool.query<VendorMaterialVolumeRow[]>(`
      SELECT
        NULLIF(TRIM(\`Vendor\`), '') AS vendorKey,
        COALESCE(NULLIF(TRIM(\`Material Description\`), ''), 'N/A') AS materialDescription,
        SUM(\`${quantityColumnName}\`) / 1000 AS totalVolumeTon
      FROM \`${materialTableName}\`
      WHERE ${validDrcFilter}
      GROUP BY NULLIF(TRIM(\`Vendor\`), ''),
        COALESCE(NULLIF(TRIM(\`Material Description\`), ''), 'N/A')
    `);
    const expected = new Map(
      rawRows.map((row) => [
        JSON.stringify([row.vendorKey, row.materialDescription]),
        Number(row.totalVolumeTon ?? 0),
      ]),
    );

    byVendor.forEach((row) => {
      expect(row.vendorKey).toBeTruthy();
      expect(row.totalVolumeTon).toBeGreaterThan(0);
      expectCloseVolume(
        row.totalVolumeTon,
        expected.get(JSON.stringify([row.vendorKey, row.materialDescription])) ?? 0,
        `net volume for ${row.vendorKey} / ${row.materialDescription}`,
      );
    });
  });

  // getMonthlyDrcByFactory() feeds the trend line AND (via weightedMonthlySeries
  // in drc/page.tsx) the "%DRC เดือนล่าสุด" / "เปลี่ยนแปลง" KPI tiles. This checks
  // one (month, factory) cell against an independent recomputation, so a bug
  // in the month/factory GROUP BY wouldn't just skew the chart but would be
  // caught here even though the KPI tiles only ever show the latest month.
  it("getMonthlyDrcByFactory matches an independent recomputation for the latest month", async () => {
    const monthly = await service.getMonthlyDrcByFactory();

    expect(monthly.length, "getMonthlyDrcByFactory returned no rows").toBeGreaterThan(0);

    const latestMonth = monthly.reduce((latest, row) =>
      row.month > latest ? row.month : latest, monthly[0].month);
    const sample = monthly.find((row) => row.month === latestMonth);

    expect(sample, `no row for latest month "${latestMonth}"`).toBeDefined();

    const [[raw]] = await dbPool.query<WeightedDrcRow[]>(
      `
        SELECT
          COALESCE(SUM(\`${quantityColumnName}\`), 0) / 1000 AS totalVolumeTon,
          SUM(\`DRC\` * \`${quantityColumnName}\`) / NULLIF(SUM(\`${quantityColumnName}\`), 0) AS averageDrc
        FROM \`${materialTableName}\`
        WHERE ${validDrcFilter}
          AND \`Posting Date\` IS NOT NULL
          AND DATE_FORMAT(\`Posting Date\`, '%Y-%m') = ?
          AND NULLIF(TRIM(RIGHT(\`Name 1\`, 2)), '') = ?
      `,
      [sample!.month, sample!.factoryCode],
    );

    expectCloseVolume(
      sample!.totalVolumeTon,
      Number(raw?.totalVolumeTon ?? 0),
      `volume for ${sample!.month} / factory ${sample!.factoryCode}`,
    );
    expectCloseDrc(
      sample!.averageDrc,
      Number(raw?.averageDrc ?? 0),
      `%DRC for ${sample!.month} / factory ${sample!.factoryCode}`,
    );
  });

  // getMaterialDrcByFactory and getMonthlyDrcByFactory apply the same
  // valid DRC filter and net positive group rule, but the monthly query adds
  // `Posting Date IS NOT NULL` on top (it has to, to group by month). If any
  // DRC-valid rows have a blank posting date, the factory breakdown would
  // include tonnage that never appears anywhere on the monthly trend line —
  // this check surfaces that gap rather than letting the two charts quietly
  // disagree on total tonnage.
  it("getMaterialDrcByFactory and getMonthlyDrcByFactory cover the same total DRC-valid volume", async () => {
    const [byFactory, monthly] = await Promise.all([
      service.getMaterialDrcByFactory(),
      service.getMonthlyDrcByFactory(),
    ]);

    expectCloseVolume(
      sumVolume(byFactory),
      sumVolume(monthly),
      "sum(getMaterialDrcByFactory) vs sum(getMonthlyDrcByFactory) — a gap means some " +
        "DRC-valid rows have no Posting Date and are missing from the monthly trend",
    );
  });
});
