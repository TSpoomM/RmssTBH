import type { RowDataPacket } from "mysql2";
import type { Pool } from "mysql2/promise";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { VendorSummaryService as VendorSummaryServiceType } from "./vendor.service";
import { materialTableName, quantityColumnName } from "./sql";

// Backs both the "top-vendors" page (getTopVendors, getMaterialVolumeByVendor,
// getTopVendorsByFactory) and the "risk" page (getVendorDependencyRisk,
// getMonthlyVendorDependency). Needs a real database, so it skips itself
// wherever DB_HOST isn't set — see purchasing.service.test.ts for why the
// imports below are deferred into beforeAll instead of top-level.
const hasDb = Boolean(process.env.DB_HOST);

type VendorTotalRow = RowDataPacket & {
  vendor: string | null;
  totalVolumeTon: number | string | null;
};

type FilterSampleRow = RowDataPacket & {
  factoryCode: string;
  materialDescription: string;
  month: string;
};

type DateSampleRow = RowDataPacket & { date: string };

type FactoryShareRow = RowDataPacket & {
  factoryCode: string | null;
  topVendor: string | null;
  topVendorTon: number | string | null;
  topTwoTon: number | string | null;
  factoryTotalTon: number | string | null;
};

const sumVolume = (rows: { totalVolumeTon: number }[]) =>
  rows.reduce((total, row) => total + row.totalVolumeTon, 0);

// Both sides are independently-rounded sums of the same "ton" unit, so allow
// a sliver of floating-point/rounding slack rather than requiring bit-exact
// equality.
const expectCloseVolume = (actual: number, expected: number, message: string) => {
  const diff = Math.abs(actual - expected);

  expect(
    diff,
    `${message} (actual=${actual}, expected=${expected}, diff=${diff})`,
  ).toBeLessThan(1);
};

describe.skipIf(!hasDb)("VendorSummaryService — top-vendors & risk page numbers", () => {
  let service: VendorSummaryServiceType;
  let dbPool: Pool;

  beforeAll(async () => {
    const [{ VendorSummaryService }, dbModule] = await Promise.all([
      import("./vendor.service"),
      import("@/src/lib/db"),
    ]);

    service = new VendorSummaryService();
    dbPool = dbModule.dbPool;
  });

  afterAll(() => dbPool.end());

  // The "ผู้ขายอันดับ 1" KPI on top-vendors is literally getTopVendors()[0].
  // This re-derives the #1 vendor from scratch (group by the same vendor key
  // the service uses, sum, sort) to make sure LIMIT 1 is really picking the
  // true max and not, say, an off-by-one from a different sort column.
  it("getTopVendors' #1 vendor and volume match an independent recomputation", async () => {
    const topVendors = await service.getTopVendors(10);
    const top = topVendors[0];

    expect(top, "getTopVendors returned no rows").toBeDefined();

    const [[raw]] = await dbPool.query<VendorTotalRow[]>(`
      SELECT
        COALESCE(MIN(NULLIF(TRIM(\`Vendor Name\`), '')), NULLIF(TRIM(\`Vendor\`), '')) AS vendor,
        COALESCE(SUM(\`${quantityColumnName}\`), 0) / 1000 AS totalVolumeTon
      FROM \`${materialTableName}\`
      WHERE NULLIF(TRIM(\`Vendor\`), '') IS NOT NULL
      GROUP BY NULLIF(TRIM(\`Vendor\`), '')
      ORDER BY totalVolumeTon DESC
      LIMIT 1
    `);

    expect(top.vendor).toBe(raw?.vendor);
    expectCloseVolume(
      top.totalVolumeTon,
      Number(raw?.totalVolumeTon ?? 0),
      "getTopVendors()[0].totalVolumeTon",
    );
  });

  // getTopVendors() ranks are assigned in JS as `index + 1` after the SQL
  // already sorted by totalVolumeTon DESC — this just confirms that ordering
  // survived the round trip (ranks are sequential and volumes are
  // non-increasing), since a ranking bug here would misrank every chart that
  // reads `.rank`.
  it("getTopVendors ranks are sequential and volumes are non-increasing", async () => {
    const topVendors = await service.getTopVendors(10);

    topVendors.forEach((vendor, index) => {
      expect(vendor.rank).toBe(index + 1);

      if (index > 0) {
        expect(vendor.totalVolumeTon).toBeLessThanOrEqual(
          topVendors[index - 1].totalVolumeTon,
        );
      }
    });
  });

  it("rank limits change the vendor list and per-factory lists", async () => {
    const [top3, top20, factory3, factory20] = await Promise.all([
      service.getTopVendors(3),
      service.getTopVendors(20),
      service.getTopVendorsByFactory(3),
      service.getTopVendorsByFactory(20),
    ]);

    expect(top3).toHaveLength(3);
    expect(top20).toHaveLength(20);
    expect(top3.map((row) => row.vendorKey)).toEqual(
      top20.slice(0, 3).map((row) => row.vendorKey),
    );
    expect(factory3.every((row) => row.rank <= 3)).toBe(true);
    expect(factory20.every((row) => row.rank <= 20)).toBe(true);
    expect(factory20.length).toBeGreaterThan(factory3.length);
  });

  // getMaterialVolumeByVendor() feeds the stacked "top vendors" bar chart —
  // it groups by (vendor, material) instead of just vendor, so this checks
  // that re-aggregating it back up to one total per vendor reproduces
  // getTopVendors()'s per-vendor totals (same vendor key, same volume),
  // i.e. the two queries agree on how much each vendor bought even though
  // they're grouped differently.
  it("getMaterialVolumeByVendor re-aggregates to the same per-vendor totals as getTopVendors", async () => {
    const [topVendors, byMaterial] = await Promise.all([
      service.getTopVendors(10),
      service.getMaterialVolumeByVendor(),
    ]);
    const totalsByVendor = new Map<string, number>();

    byMaterial.forEach((row) => {
      totalsByVendor.set(
        row.vendorKey,
        (totalsByVendor.get(row.vendorKey) ?? 0) + row.totalVolumeTon,
      );
    });

    topVendors.forEach((vendor) => {
      expectCloseVolume(
        totalsByVendor.get(vendor.vendorKey) ?? 0,
        vendor.totalVolumeTon,
        `sum(getMaterialVolumeByVendor) for "${vendor.vendorKey}" should equal getTopVendors' total`,
      );
    });
  });

  it("filtered top vendors and rubber types reconcile by vendor code", async () => {
    const [samples] = await dbPool.query<FilterSampleRow[]>(`
      SELECT
        NULLIF(TRIM(RIGHT(\`Name 1\`, 2)), '') AS factoryCode,
        COALESCE(NULLIF(TRIM(\`Material Description\`), ''), 'N/A') AS materialDescription,
        DATE_FORMAT(\`Document Date\`, '%Y-%m') AS month
      FROM \`${materialTableName}\`
      WHERE NULLIF(TRIM(\`Vendor\`), '') IS NOT NULL
        AND \`Document Date\` IS NOT NULL
      GROUP BY factoryCode, materialDescription, month
      HAVING factoryCode IS NOT NULL AND SUM(\`${quantityColumnName}\`) > 0
      ORDER BY SUM(\`${quantityColumnName}\`) DESC
      LIMIT 1
    `);
    const sample = samples[0];
    expect(sample).toBeDefined();

    const { VendorSummaryService } = await import("./vendor.service");
    const filtered = new VendorSummaryService({
      factoryCodes: [sample.factoryCode],
      materialDescriptions: [sample.materialDescription],
      fromDate: `${sample.month}-01`,
      toDate: new Date(Date.UTC(Number(sample.month.slice(0, 4)), Number(sample.month.slice(5, 7)), 0)).toISOString().slice(0, 10),
    });
    const [topVendors, byMaterial] = await Promise.all([
      filtered.getTopVendors(10),
      filtered.getMaterialVolumeByVendor(),
    ]);
    const totals = new Map<string, number>();
    byMaterial.forEach((row) => {
      totals.set(row.vendorKey, (totals.get(row.vendorKey) ?? 0) + row.totalVolumeTon);
      expect(row.materialDescription).toBe(sample.materialDescription);
    });
    expect(topVendors.length).toBeGreaterThan(0);
    topVendors.forEach((vendor) => {
      expectCloseVolume(
        totals.get(vendor.vendorKey) ?? 0,
        vendor.totalVolumeTon,
        `filtered net tons for vendor ${vendor.vendorKey}`,
      );
    });
  });

  it("includes the selected end date and excludes other days", async () => {
    const [[sample]] = await dbPool.query<DateSampleRow[]>(`
      SELECT DATE_FORMAT(\`Document Date\`, '%Y-%m-%d') AS date
      FROM \`${materialTableName}\`
      WHERE \`Document Date\` IS NOT NULL
        AND NULLIF(TRIM(\`Vendor\`), '') IS NOT NULL
      LIMIT 1
    `);
    expect(sample).toBeDefined();

    const { VendorSummaryService } = await import("./vendor.service");
    const filtered = new VendorSummaryService({
      fromDate: sample.date,
      toDate: sample.date,
    });
    const byMaterial = await filtered.getMaterialVolumeByVendor();
    const [[raw]] = await dbPool.query<(RowDataPacket & { totalVolumeTon: number })[]>(
      `SELECT COALESCE(SUM(\`${quantityColumnName}\`), 0) / 1000 AS totalVolumeTon
       FROM \`${materialTableName}\`
       WHERE \`Document Date\` >= ?
         AND \`Document Date\` < DATE_ADD(?, INTERVAL 1 DAY)
         AND NULLIF(TRIM(\`Vendor\`), '') IS NOT NULL`,
      [sample.date, sample.date],
    );

    expect(byMaterial.length).toBeGreaterThan(0);
    expectCloseVolume(
      sumVolume(byMaterial),
      Number(raw.totalVolumeTon),
      `volume on ${sample.date}`,
    );
  });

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
              AND NULLIF(TRIM(\`Vendor\`), '') IS NOT NULL
            GROUP BY NULLIF(TRIM(RIGHT(\`Name 1\`, 2)), ''), NULLIF(TRIM(\`Vendor\`), '')
          ) vendor_volume
        ) ranked
        GROUP BY factoryCode
      `,
      [sample.factoryCode],
    );

    const expectedShare =
      (Number(raw?.topVendorTon ?? 0) / Number(raw?.factoryTotalTon || 1)) * 100;

    expect(
      Math.abs(sample.topVendorShare - expectedShare),
      `topVendorShare for factory "${sample.factoryCode}" (actual=${sample.topVendorShare}, expected=${expectedShare})`,
    ).toBeLessThan(0.1);
    const expectedTopTwoShare =
      (Number(raw?.topTwoTon ?? 0) / Number(raw?.factoryTotalTon || 1)) * 100;
    expect(Math.abs(sample.topTwoShare - expectedTopTwoShare)).toBeLessThan(0.1);
  });

  // riskLevel is derived purely from topVendorShare via fixed 50/30
  // thresholds (see getRiskLevel in vendor.service.ts) — this just confirms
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
      expect(factory.topTwoShare).toBeGreaterThanOrEqual(factory.topVendorShare);
      expect(factory.topTwoShare).toBeLessThanOrEqual(100.01);
    });
  });
});
