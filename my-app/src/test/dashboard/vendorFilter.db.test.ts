import type { Pool } from "mysql2/promise";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

// Needs the live database; skipped where DB_HOST isn't set (see
// purchasing.service.db.test.ts).
const hasDb = Boolean(process.env.DB_HOST);

describe.skipIf(!hasDb)("vendor dashboard filter", () => {
  let dbPool: Pool;

  beforeAll(async () => {
    dbPool = (await import("@/src/lib/db")).dbPool;
  });

  afterAll(() => dbPool.end());

  it("offers every vendor and narrows the data to the chosen ones", async () => {
    const { VendorSummaryService } = await import(
      "../../core/services/summary/vendor.service"
    );
    const unfiltered = new VendorSummaryService();
    const [options, top] = await Promise.all([
      unfiltered.getFilterOptions(),
      unfiltered.getTopVendors(3),
    ]);
    const chosen = top.slice(1, 3);

    expect(options.vendors.length).toBeGreaterThan(0);
    chosen.forEach((vendor) =>
      expect(options.vendors.map((option) => option.value)).toContain(
        vendor.vendorKey,
      ),
    );

    const filtered = await new VendorSummaryService({
      vendors: chosen.map((vendor) => vendor.vendorKey),
    }).getTopVendors(10);

    expect(filtered).toEqual(
      chosen.map((vendor, index) => ({ ...vendor, rank: index + 1 })),
    );
  });
});
