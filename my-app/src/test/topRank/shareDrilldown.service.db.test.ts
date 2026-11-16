import type { RowDataPacket } from "mysql2";
import type { Pool } from "mysql2/promise";
import type { ShareDrilldownService as ShareDrilldownServiceType } from "../../core/services/summary/shareDrilldown.service";
import type { VendorSummaryService as VendorSummaryServiceType } from "../../core/services/summary/vendor.service";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

// Needs the live database; skipped where DB_HOST isn't set (see
// purchasing.service.db.test.ts).
const hasDb = Boolean(process.env.DB_HOST);

describe.skipIf(!hasDb)("ShareDrilldownService — top rank drilldown", () => {
  let service: ShareDrilldownServiceType;
  let vendors: VendorSummaryServiceType;
  let dbPool: Pool;

  beforeAll(async () => {
    const [{ ShareDrilldownService }, { VendorSummaryService }, dbModule] =
      await Promise.all([
        import("../../core/services/summary/shareDrilldown.service"),
        import("../../core/services/summary/vendor.service"),
        import("@/src/lib/db"),
      ]);

    service = new ShareDrilldownService();
    vendors = new VendorSummaryService();
    dbPool = dbModule.dbPool;
  });

  afterAll(() => dbPool.end());

  it("drills into the same top vendors the page ranks", async () => {
    const [top, drilldown] = await Promise.all([
      vendors.getTopVendors(10),
      service.getVendorDrilldown(10),
    ]);
    const owners = new Set(drilldown.province?.map((row) => row.ownerKey));

    expect(Object.keys(drilldown).sort()).toEqual([
      "factory",
      "material",
      "province",
    ]);
    expect([...owners].sort()).toEqual(
      top.map((vendor) => vendor.vendorKey).sort(),
    );
  });

  it("splits the #1 vendor's whole volume by province and by rubber type", async () => {
    const [top] = await vendors.getTopVendors(1);
    const drilldown = await service.getVendorDrilldown(1);
    const total = (part: "province" | "material") =>
      (drilldown[part] ?? [])
        .filter((row) => row.ownerKey === top.vendorKey)
        .reduce((sum, row) => sum + row.totalVolumeTon, 0);

    expect(total("province")).toBeCloseTo(top.totalVolumeTon, 3);
    expect(total("material")).toBeCloseTo(top.totalVolumeTon, 3);
  });

  // Every rubber type and province has a name ("N/A" when blank), so a
  // factory's or rubber type's parts add up to its whole volume, recomputed
  // here from the purchase lines (lines with a factory, no merged pond
  // batches).
  it.each([
    {
      owner: "factory" as const,
      key: "NULLIF(TRIM(RIGHT(`Name 1`, 2)), '')",
      parts: ["material", "province"] as const,
    },
    {
      owner: "material" as const,
      key: "COALESCE(NULLIF(TRIM(`Material Description`), ''), 'N/A')",
      parts: ["factory", "province"] as const,
    },
  ])(
    "each $owner's parts add up to its volume in the purchase lines",
    async ({ owner, key, parts }) => {
      const drilldown =
        owner === "factory"
          ? await service.getFactoryDrilldown()
          : await service.getMaterialDrilldown();
      const [raw] = await dbPool.query<
        (RowDataPacket & { ownerKey: string; volume: number | string })[]
      >(
        `SELECT ${key} AS ownerKey, SUM(\`Qty in Un. of Entry\`) / 1000 AS volume
         FROM tb_materials
         WHERE COALESCE(NULLIF(TRIM(\`Batch\`), ''), '') NOT LIKE '193%'
           AND NULLIF(TRIM(RIGHT(\`Name 1\`, 2)), '') IS NOT NULL
         GROUP BY ownerKey`,
      );
      const expected = new Map(
        raw.map((row) => [row.ownerKey, Number(row.volume)]),
      );

      for (const part of parts) {
        const totals = new Map<string, number>();

        (drilldown[part] ?? []).forEach((row) =>
          totals.set(
            row.ownerKey,
            (totals.get(row.ownerKey) ?? 0) + row.totalVolumeTon,
          ),
        );
        expect(totals.size, `${owner} owners by ${part}`).toBeGreaterThan(0);
        totals.forEach((volume, ownerKey) =>
          expect(
            Math.abs(volume - (expected.get(ownerKey) ?? 0)),
            `${owner} ${ownerKey} by ${part}: ${volume} vs ${expected.get(ownerKey)}`,
          ).toBeLessThan(0.01),
        );
      }
    },
  );

  it("breaks each top province down by vendor, factory and rubber type", async () => {
    const drilldown = await service.getProvinceDrilldown(5);

    for (const part of ["vendor", "factory", "material"] as const) {
      const owners = new Set(drilldown[part]?.map((row) => row.ownerKey));

      expect(owners.size).toBe(5);
    }
  });
});
