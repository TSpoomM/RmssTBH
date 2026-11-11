import type { RowDataPacket } from "mysql2";
import type { Pool } from "mysql2/promise";
import type { DrcSummaryService as DrcSummaryServiceType } from "../../core/services/summary/drc.service";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import {
  cancelledDrcLineQuery,
  lineDrcExpression,
  materialTableName,
  quantityColumnName,
  purchaseBatchPredicate,
  validDrcPredicate,
} from "../../core/services/summary/sql";

// The %DRC lines rebuilt from the purchase lines, leaving out the cancelled
// lines by id, so the service's summary and stored flags are checked against
// an independent result.
const buildDrcLineSource = (cancelledLineIds: number[]) => `(
  SELECT material.*, ${lineDrcExpression} AS lineDrc
  FROM \`${materialTableName}\` AS material
  WHERE ${purchaseBatchPredicate}
  ${cancelledLineIds.length ? `AND material.rmss_record_id NOT IN (${cancelledLineIds.join(", ")})` : ""}
)`;

// Backs the "%DRC" page: the monthly trend, and the three vendor/factory/
// material breakdown pies. All three queries share the same validity filter
// (valid DRC readings with signed quantities), which every check here re-applies
// independently — the point is to catch the filter drifting between queries,
// not just typos in the averaging formula. Needs a real database; skips
// itself wherever DB_HOST isn't set (see purchasing.service.db.test.ts for why
// the service/db imports are deferred into beforeAll).
const hasDb = Boolean(process.env.DB_HOST);

// `lineDrc` is each line's quantity over its gross weight, read from the
// batch-netted lines built in beforeAll (cancelled lines already removed);
// valid readings are 1–100, and 0/blank/out-of-range values are excluded by
// every DRC query.
const validDrcFilter = validDrcPredicate;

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

const expectCloseVolume = (
  actual: number,
  expected: number,
  message: string,
) => {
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
  let drcLineSource: string;

  // Finding the cancelled lines ranks every cancelled batch, which is slow on
  // the shared database, hence the longer hook timeout.
  beforeAll(async () => {
    const [{ DrcSummaryService }, dbModule] = await Promise.all([
      import("../../core/services/summary/drc.service"),
      import("@/src/lib/db"),
    ]);

    service = new DrcSummaryService();
    dbPool = dbModule.dbPool;

    const [cancelledLines] = await dbPool.query<
      (RowDataPacket & { rmss_record_id: number })[]
    >(cancelledDrcLineQuery);

    drcLineSource = buildDrcLineSource(
      cancelledLines.map((row) => row.rmss_record_id),
    );
  }, 120_000);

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
            SUM(lineDrc * \`${quantityColumnName}\`) AS weightedDrc
          FROM ${drcLineSource} AS drc_lines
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

  // Pick the highest-volume vendors among rows with valid DRC readings.
  it("getMaterialDrcByVendor picks the top vendors by DRC-valid volume, not by overall volume", async () => {
    const limit = 5;
    const byVendor = await service.getMaterialDrcByVendor(limit);
    const vendorNames = new Set(byVendor.map((row) => row.name));

    expect(vendorNames.size).toBeLessThanOrEqual(limit);

    const [rawVendors] = await dbPool.query<VendorVolumeRow[]>(
      `
        SELECT
          COALESCE(MIN(NULLIF(TRIM(\`Vendor Name\`), '')), NULLIF(TRIM(\`Vendor\`), '')) AS vendorKey,
          COALESCE(SUM(\`${quantityColumnName}\`), 0) / 1000 AS totalVolumeTon
        FROM ${drcLineSource} AS drc_lines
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
      FROM ${drcLineSource} AS drc_lines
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
        expected.get(
          JSON.stringify([row.vendorKey, row.materialDescription]),
        ) ?? 0,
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

    expect(
      monthly.length,
      "getMonthlyDrcByFactory returned no rows",
    ).toBeGreaterThan(0);

    const latestMonth = monthly.reduce(
      (latest, row) => (row.month > latest ? row.month : latest),
      monthly[0].month,
    );
    const sample = monthly.find((row) => row.month === latestMonth);

    expect(sample, `no row for latest month "${latestMonth}"`).toBeDefined();

    const [[raw]] = await dbPool.query<WeightedDrcRow[]>(
      `
        SELECT
          COALESCE(SUM(\`${quantityColumnName}\`), 0) / 1000 AS totalVolumeTon,
          SUM(lineDrc * \`${quantityColumnName}\`) / NULLIF(SUM(\`${quantityColumnName}\`), 0) AS averageDrc
        FROM ${drcLineSource} AS drc_lines
        WHERE ${validDrcFilter}
          AND \`Document Date\` IS NOT NULL
          AND DATE_FORMAT(\`Document Date\`, '%Y-%m') = ?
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

  it("monthly vendor trend uses the same top 10 vendors as the breakdown", async () => {
    const [monthly, byVendor] = await Promise.all([
      service.getMonthlyDrcByVendor(),
      service.getMaterialDrcByVendor(),
    ]);
    const expected = new Set(byVendor.map((row) => row.vendorKey));

    expect(new Set(monthly.map((row) => row.vendorKey))).toEqual(expected);
    expect(monthly.every((row) => row.totalVolumeTon > 0)).toBe(true);
  });

  it("monthly rubber-type trend matches a direct weighted DRC calculation", async () => {
    const monthly = await service.getMonthlyDrcByMaterial();
    const sample = monthly.at(-1);

    expect(sample, "getMonthlyDrcByMaterial returned no rows").toBeDefined();

    const [[raw]] = await dbPool.query<WeightedDrcRow[]>(
      `
        SELECT
          SUM(\`${quantityColumnName}\`) / 1000 AS totalVolumeTon,
          SUM(lineDrc * \`${quantityColumnName}\`) /
            NULLIF(SUM(\`${quantityColumnName}\`), 0) AS averageDrc
        FROM ${drcLineSource} AS drc_lines
        WHERE ${validDrcFilter}
          AND DATE_FORMAT(\`Document Date\`, '%Y-%m') = ?
          AND COALESCE(NULLIF(TRIM(\`Material Description\`), ''), 'N/A') = ?
      `,
      [sample!.month, sample!.materialDescription],
    );

    expectCloseVolume(
      sample!.totalVolumeTon,
      Number(raw?.totalVolumeTon ?? 0),
      "monthly rubber-type volume",
    );
    expectCloseDrc(
      sample!.averageDrc,
      Number(raw?.averageDrc ?? 0),
      "monthly rubber-type %DRC",
    );
  });

  it("province, district, and subdistrict pies return volume-weighted DRC", async () => {
    for (const area of ["province", "district", "subdistrict"] as const) {
      const rows = await service.getMaterialDrcByArea(area);
      const names = new Set(rows.map((row) => row.name));

      expect(rows.length, `${area} has no DRC rows`).toBeGreaterThan(0);
      expect(
        names.size,
        `${area} exceeds the top 10: ${[...names].join(", ")}`,
      ).toBeLessThanOrEqual(10);
      expect(rows.every((row) => row.totalVolumeTon > 0)).toBe(true);
    }

    const province = (await service.getMaterialDrcByArea("province"))[0];
    const [[raw]] = await dbPool.query<WeightedDrcRow[]>(
      `
        SELECT
          SUM(\`${quantityColumnName}\`) / 1000 AS totalVolumeTon,
          SUM(lineDrc * \`${quantityColumnName}\`) /
            NULLIF(SUM(\`${quantityColumnName}\`), 0) AS averageDrc
        FROM ${drcLineSource} AS drc_lines
        WHERE ${validDrcFilter} AND NULLIF(TRIM(\`Province Name\`), '') = ?
      `,
      [province.name],
    );
    const provinceRows = (
      await service.getMaterialDrcByArea("province")
    ).filter((row) => row.name === province.name);
    const volume = sumVolume(provinceRows);
    const weightedDrc =
      provinceRows.reduce(
        (sum, row) => sum + row.averageDrc * row.totalVolumeTon,
        0,
      ) / volume;

    expectCloseVolume(
      volume,
      Number(raw?.totalVolumeTon ?? 0),
      "province volume",
    );
    expectCloseDrc(weightedDrc, Number(raw?.averageDrc ?? 0), "province %DRC");
    // Three area queries plus a raw check against the remote database; under a
    // full parallel run they can take longer than the default 30s.
  }, 120_000);

  // getMaterialDrcByFactory and getMonthlyDrcByFactory apply the same
  // valid DRC filter and net positive group rule, but the monthly query adds
  // `Document Date IS NOT NULL` on top (it has to, to group by month). If any
  // DRC-valid rows have a blank document date, the factory breakdown would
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
        "DRC-valid rows have no Document Date and are missing from the monthly trend",
    );
  });
});
