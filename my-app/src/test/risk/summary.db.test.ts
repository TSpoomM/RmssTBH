import type { RowDataPacket } from "mysql2";
import type { Pool } from "mysql2/promise";
import type { VendorSummaryService as VendorSummaryServiceType } from "../../core/services/dashboard/vendors";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import {
  materialTableName,
  quantityColumnName,
} from "../../core/services/dashboard/sql";

const hasDb = Boolean(process.env.DB_HOST);

type FactoryShareRow = RowDataPacket & {
  factoryCode: string | null;
  topVendor: string | null;
  topVendorTon: number | string | null;
  topTwoTon: number | string | null;
  factoryTotalTon: number | string | null;
};

describe.skipIf(!hasDb)("VendorSummaryService risk page numbers", () => {
  let service: VendorSummaryServiceType;
  let dbPool: Pool;

  beforeAll(async () => {
    const [{ VendorSummaryService }, dbModule] = await Promise.all([
      import("../../core/services/dashboard/vendors"),
      import("@/src/lib/db"),
    ]);

    service = new VendorSummaryService();
    dbPool = dbModule.dbPool;
  });

  afterAll(() => dbPool.end());

  // getVendorDependencyRisk()'s topVendorShare is "this factory's biggest
  // vendor's volume ÷ this factory's total volume × 100" computed inside a
  // window-function query. This re-derives both the numerator and
  // denominator with a separate, non-windowed query for one factory (the
  // first one returned) and checks the percentage matches, to make sure the
  // PARTITION BY/ROW_NUMBER() logic is actually scoped per factory and not,
  // e.g., accidentally computing a global share.
  it("getVendorDependencyRisk's topVendorShare matches an independent recomputation for one factory", async () => {
    const risk = await service.getVendorDependencyRisk();
    const sample = risk[0];

    expect(sample, "getVendorDependencyRisk returned no rows").toBeDefined();

    const [[raw]] = await dbPool.query<FactoryShareRow[]>(
      `
        SELECT
          factoryCode,
          MAX(CASE WHEN rn = 1 THEN vendorKey END) AS topVendor,
          MAX(CASE WHEN rn = 1 THEN totalVolumeTon END) AS topVendorTon,
          SUM(CASE WHEN rn <= 2 THEN totalVolumeTon ELSE 0 END) AS topTwoTon,
          SUM(totalVolumeTon) AS factoryTotalTon
        FROM (
          SELECT
            factoryCode,
            vendorKey,
            totalVolumeTon,
            ROW_NUMBER() OVER (ORDER BY totalVolumeTon DESC) AS rn
          FROM (
            SELECT
              NULLIF(TRIM(RIGHT(\`Name 1\`, 2)), '') AS factoryCode,
              NULLIF(TRIM(\`Vendor\`), '') AS vendorKey,
              COALESCE(SUM(\`${quantityColumnName}\`), 0) / 1000 AS totalVolumeTon
            FROM \`${materialTableName}\`
            WHERE NULLIF(TRIM(RIGHT(\`Name 1\`, 2)), '') = ?
              AND COALESCE(NULLIF(TRIM(\`Batch\`), ''), '') NOT LIKE '193%'
              AND NULLIF(TRIM(\`Vendor\`), '') IS NOT NULL
            GROUP BY NULLIF(TRIM(RIGHT(\`Name 1\`, 2)), ''), NULLIF(TRIM(\`Vendor\`), '')
          ) vendor_volume
        ) ranked
        GROUP BY factoryCode
      `,
      [sample.factoryCode],
    );

    const expectedShare =
      (Number(raw?.topVendorTon ?? 0) / Number(raw?.factoryTotalTon || 1)) *
      100;

    expect(
      Math.abs(sample.topVendorShare - expectedShare),
      `topVendorShare for factory "${sample.factoryCode}" (actual=${sample.topVendorShare}, expected=${expectedShare})`,
    ).toBeLessThan(0.1);
    const expectedTopTwoShare =
      (Number(raw?.topTwoTon ?? 0) / Number(raw?.factoryTotalTon || 1)) * 100;

    expect(Math.abs(sample.topTwoShare - expectedTopTwoShare)).toBeLessThan(
      0.1,
    );
  });

  // riskLevel is derived purely from topVendorShare via fixed 50/30
  // thresholds (see getRiskLevel in services/dashboard/vendors.ts) — this just confirms
  // every row's label agrees with its own number, so a factory showing
  // "สูง" (high) on the page always has >= 50% concentration, etc. A
  // mismatch here would mean the threshold constants drifted from the ones
  // documented on the risk page's footnote.
  it("getVendorDependencyRisk's riskLevel matches its own topVendorShare thresholds", async () => {
    const risk = await service.getVendorDependencyRisk();

    risk.forEach((factory) => {
      if (factory.topVendorShare >= 50) {
        expect(factory.riskLevel).toBe("high");
      } else if (factory.topVendorShare >= 30) {
        expect(factory.riskLevel).toBe("medium");
      } else {
        expect(factory.riskLevel).toBe("low");
      }
    });
  });

  it("getVendorDependencyRisk's topTwoShare includes the second vendor", async () => {
    const risk = await service.getVendorDependencyRisk();

    expect(
      risk.some((factory) => factory.topTwoShare > factory.topVendorShare),
    ).toBe(true);
    risk.forEach((factory) => {
      expect(factory.topTwoShare).toBeGreaterThanOrEqual(
        factory.topVendorShare,
      );
      expect(factory.topTwoShare).toBeLessThanOrEqual(100.01);
    });
  });
  // The monthly chart: in each month, each factory's biggest vendor's share
  // of that factory's volume, recomputed for the latest month without
  // window functions.
  it("the monthly top-vendor share matches the latest month's lines", async () => {
    const monthly = await service.getMonthlyVendorDependency();
    const month = monthly.at(-1)?.month;

    expect(month).toBeTruthy();
    const [raw] = await dbPool.query<
      (RowDataPacket & { factoryCode: string; share: number | string })[]
    >(
      `SELECT factoryCode, MAX(volume) / SUM(volume) * 100 AS share
       FROM (
         SELECT NULLIF(TRIM(RIGHT(\`Name 1\`, 2)), '') AS factoryCode,
           NULLIF(TRIM(\`Vendor\`), '') AS vendorKey,
           SUM(\`${quantityColumnName}\`) AS volume
         FROM \`${materialTableName}\`
         WHERE DATE_FORMAT(\`Document Date\`, '%Y-%m') = ?
           AND COALESCE(NULLIF(TRIM(\`Batch\`), ''), '') NOT LIKE '193%'
         GROUP BY factoryCode, vendorKey
         HAVING factoryCode IS NOT NULL AND vendorKey IS NOT NULL
       ) AS vendor_volume
       GROUP BY factoryCode
       ORDER BY factoryCode`,
      [month],
    );
    const latest = monthly.filter((row) => row.month === month);

    expect(latest.map((row) => row.factoryCode)).toEqual(
      raw.map((row) => row.factoryCode),
    );
    latest.forEach((row, index) => {
      const expected = Number(raw[index].share);

      expect(
        Math.abs(row.topVendorShare - expected),
        `${month} ${row.factoryCode}: ${row.topVendorShare} vs ${expected}`,
      ).toBeLessThan(0.01);
    });
  });
});
