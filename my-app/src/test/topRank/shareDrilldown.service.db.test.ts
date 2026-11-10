import type { RowDataPacket } from "mysql2";
import type { Pool } from "mysql2/promise";
import type { ShareDrilldownService as ShareDrilldownServiceType } from "../../core/services/summary/shareDrilldown.service";
import type { VendorSummaryService as VendorSummaryServiceType } from "../../core/services/summary/vendor.service";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import {
  materialTableName,
  quantityColumnName,
} from "../../core/services/summary/sql";

type CountRow = RowDataPacket & { count: number | string };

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
    const owners = new Set(drilldown.breakdown.map((row) => row.ownerKey));

    expect([...owners].sort()).toEqual(
      top.map((vendor) => vendor.vendorKey).sort(),
    );
  });

  it("counts the #1 vendor's deliveries from the raw lines", async () => {
    const [top] = await vendors.getTopVendors(1);
    const drilldown = await service.getVendorDrilldown(1);
    const trips = drilldown.trips
      .filter((row) => row.ownerKey === top.vendorKey)
      .reduce((sum, row) => sum + row.trips, 0);
    const [[expected]] = await dbPool.query<CountRow[]>(
      `
        SELECT COUNT(*) AS count FROM (
          SELECT TRIM(\`Material Document\`) AS document
          FROM \`${materialTableName}\`
          WHERE NULLIF(TRIM(\`Vendor\`), '') = ?
            AND NULLIF(TRIM(\`Material Document\`), '') IS NOT NULL
            AND \`Document Date\` IS NOT NULL
          GROUP BY TRIM(\`Material Document\`)
          HAVING SUM(\`${quantityColumnName}\`) > 0
        ) AS delivery
      `,
      [top.vendorKey],
    );

    expect(trips).toBeGreaterThan(0);
    expect(trips).toBe(Number(expected.count));
  });

  it("breaks each top province down by vendor", async () => {
    const drilldown = await service.getProvinceDrilldown(5);
    const owners = new Set(drilldown.breakdown.map((row) => row.ownerKey));

    expect(owners.size).toBe(5);
    expect(drilldown.trips.every((row) => row.trips > 0)).toBe(true);
  });
});
