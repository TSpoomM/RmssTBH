import type { RowDataPacket } from "mysql2";
import type { Pool } from "mysql2/promise";
import type { PurchasingSummaryService as PurchasingSummaryServiceType } from "../../core/services/dashboard/purchasing";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import {
  materialTableName,
  quantityColumnName,
} from "../../core/services/dashboard/sql";

import { encodeAreaPath } from "@/src/lib/dashboard/areas";
import {
  getProvincesForRegions,
  getThaiRegionForProvince,
  thaiRegions,
} from "@/src/core/domain/areas/regions";

type CountRow = RowDataPacket & { count: number };
type TotalRow = RowDataPacket & { total: number | string | null };
type AreaSampleRow = RowDataPacket & {
  province: string;
  provinceLocal: string;
  district: string;
  districtLocal: string;
  subdistrict: string;
  subdistrictLocal: string;
};

// These compare the service's numbers against independently-written SQL and
// against each other, so they need a real database. Skip rather than fail
// wherever DB_HOST isn't set (CI, a machine without .env/VPN access) — see
// vitest.config.ts for how `.env` gets loaded locally. Everything that would
// touch the DB (even just importing "@/src/lib/db", which opens a pool as
// soon as it's loaded) is deferred into `beforeAll` below, which `skipIf`
// never runs, so an unconfigured machine never pays for any of this.
const hasDb = Boolean(process.env.DB_HOST);

// The purchase lines the dashboards count: every line except those of a
// closed pond's merged batch (Batch 193…), which move rubber already
// counted under its original batches. Written out here rather than imported,
// so the check stays independent of the service.
const purchaseLines = `FROM \`${materialTableName}\` WHERE COALESCE(NULLIF(TRIM(\`Batch\`), ''), '') NOT LIKE '193%'`;

const findStat = (
  stats: Awaited<ReturnType<PurchasingSummaryServiceType["getSummaryStats"]>>,
  id: string,
) => {
  const stat = stats.find((item) => item.id === id);

  if (!stat) {
    throw new Error(`Missing stat "${id}"`);
  }

  return stat.value;
};

const sumVolume = (rows: { totalVolumeTon: number }[]) =>
  rows.reduce((total, row) => total + row.totalVolumeTon, 0);

// The independently grouped totals should agree with the KPI.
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

describe.skipIf(!hasDb)(
  "PurchasingSummaryService — purchasing page numbers",
  () => {
    let service: PurchasingSummaryServiceType;
    let dbPool: Pool;

    beforeAll(async () => {
      const [{ PurchasingSummaryService }, dbModule] = await Promise.all([
        import("../../core/services/dashboard/purchasing"),
        import("@/src/lib/db"),
      ]);

      service = new PurchasingSummaryService();
      dbPool = dbModule.dbPool;
    });

    afterAll(() => dbPool.end());

    it("total purchase volume matches an independent recomputation", async () => {
      const stats = await service.getSummaryStats();
      const totalVolume = findStat(stats, "total-volume");

      const [[raw]] = await dbPool.query<TotalRow[]>(
        `SELECT COALESCE(SUM(\`${quantityColumnName}\`), 0) / 1000 AS total ${purchaseLines}`,
      );
      const expected = Number(raw?.total ?? 0);

      expect(totalVolume).toBe(expected);
    });

    it("area autocomplete options and combined filters target the selected location", async () => {
      const [[sample]] = await dbPool.query<AreaSampleRow[]>(`
      SELECT TRIM(\`batch_province_name\`) AS province,
             TRIM(\`batch_province_name_local\`) AS provinceLocal,
             TRIM(\`batch_district_name\`) AS district,
             TRIM(\`batch_district_name_local\`) AS districtLocal,
             TRIM(\`batch_origin_name\`) AS subdistrict,
             TRIM(\`batch_origin_name_local\`) AS subdistrictLocal
      FROM \`${materialTableName}\`
      WHERE NULLIF(TRIM(\`batch_province_name\`), '') IS NOT NULL
        AND NULLIF(TRIM(\`batch_district_name\`), '') IS NOT NULL
        AND NULLIF(TRIM(\`batch_origin_name\`), '') IS NOT NULL
        AND NULLIF(TRIM(\`batch_province_name_local\`), '') IS NOT NULL
        AND NULLIF(TRIM(\`batch_district_name_local\`), '') IS NOT NULL
        AND NULLIF(TRIM(\`batch_origin_name_local\`), '') IS NOT NULL
      LIMIT 1
    `);

      expect(sample).toBeDefined();

      const options = await service.getFilterOptions();

      expect(
        options.provinces.filter(
          (option) => !getThaiRegionForProvince(option.value),
        ),
      ).toEqual([]);
      expect(options.regions).toContainEqual({
        value: "south",
        label: "South",
        localLabel: "ภาคใต้",
      });
      const district = encodeAreaPath([sample.province, sample.district]);
      const subdistrict = encodeAreaPath([
        sample.province,
        sample.district,
        sample.subdistrict,
      ]);

      expect(options.provinces).toContainEqual({
        value: sample.province,
        label: sample.province,
        localLabel: sample.provinceLocal,
      });
      expect(options.districts).toContainEqual({
        value: district,
        label: `${sample.district} — ${sample.province}`,
        localLabel: `${sample.districtLocal} — ${sample.provinceLocal}`,
      });
      expect(options.subdistricts).toContainEqual({
        value: subdistrict,
        label: `${sample.subdistrict} — ${sample.district} — ${sample.province}`,
        localLabel: `${sample.subdistrictLocal} — ${sample.districtLocal} — ${sample.provinceLocal}`,
      });

      const { PurchasingSummaryService } = await import(
        "../../core/services/dashboard/purchasing"
      );
      const filtered = new PurchasingSummaryService({
        provinces: [sample.province],
        districts: [district],
        subdistricts: [subdistrict],
      });
      const stats = await filtered.getSummaryStats();
      const [[raw]] = await dbPool.query<TotalRow[]>(
        `
      SELECT COALESCE(SUM(\`${quantityColumnName}\`), 0) / 1000 AS total
      FROM \`${materialTableName}\`
      WHERE NULLIF(TRIM(\`batch_province_name\`), '') = ?
        AND COALESCE(NULLIF(TRIM(\`Batch\`), ''), '') NOT LIKE '193%'
        AND NULLIF(TRIM(\`batch_district_name\`), '') = ?
        AND NULLIF(TRIM(\`batch_origin_name\`), '') = ?
    `,
        [sample.province, sample.district, sample.subdistrict],
      );

      expectCloseVolume(
        findStat(stats, "total-volume"),
        Number(raw?.total ?? 0),
        "filtered area total",
      );
    });

    it("region filter totals match the provinces assigned to that region", async () => {
      // Spacing varies between romanisations ("Chon Buri" / "Chonburi"), so it is ignored.
      const provinces = getProvincesForRegions(["south"]).map((province) =>
        province.replaceAll(" ", "").toLowerCase(),
      );

      expect(
        thaiRegions.reduce(
          (total, region) => total + region.provinces.length,
          0,
        ),
      ).toBe(77);
      const filtered = new (
        await import("../../core/services/dashboard/purchasing")
      ).PurchasingSummaryService({
        regions: ["south"],
      });
      const stats = await filtered.getSummaryStats();
      const [[raw]] = await dbPool.query<TotalRow[]>(
        `
      SELECT COALESCE(SUM(\`${quantityColumnName}\`), 0) / 1000 AS total
      FROM \`${materialTableName}\`
      WHERE LOWER(REPLACE(\`batch_province_name\`, ' ', '')) IN (${provinces.map(() => "?").join(", ")})
        AND COALESCE(NULLIF(TRIM(\`Batch\`), ''), '') NOT LIKE '193%'
    `,
        provinces,
      );

      expectCloseVolume(
        findStat(stats, "total-volume"),
        Number(raw?.total ?? 0),
        "south region total",
      );
    });

    it("vendor count matches an independent recomputation", async () => {
      const stats = await service.getSummaryStats();
      const vendorCount = findStat(stats, "vendor-count");

      const [[raw]] = await dbPool.query<CountRow[]>(
        `SELECT COUNT(DISTINCT NULLIF(TRIM(\`Vendor\`), '')) AS count ${purchaseLines}`,
      );

      expect(vendorCount).toBe(Number(raw?.count ?? 0));
    });

    it("province count matches an independent recomputation", async () => {
      const stats = await service.getSummaryStats();
      const provinceCount = findStat(stats, "province-count");

      const [[raw]] = await dbPool.query<CountRow[]>(
        `SELECT COUNT(DISTINCT NULLIF(TRIM(\`batch_province_name\`), '')) AS count ${purchaseLines}`,
      );

      expect(provinceCount).toBe(Number(raw?.count ?? 0));
    });

    it("factory count matches an independent recomputation", async () => {
      const stats = await service.getSummaryStats();
      const factoryCount = findStat(stats, "factory-count");

      const [[raw]] = await dbPool.query<CountRow[]>(
        `SELECT COUNT(DISTINCT NULLIF(TRIM(RIGHT(\`Name 1\`, 2)), '')) AS count ${purchaseLines}`,
      );

      expect(factoryCount).toBe(Number(raw?.count ?? 0));
    });

    it("volume by material adds back up to the total volume KPI", async () => {
      const [stats, byMaterial] = await Promise.all([
        service.getSummaryStats(),
        service.getVolumeByMaterial(),
      ]);

      expectCloseVolume(
        sumVolume(byMaterial),
        findStat(stats, "total-volume"),
        "sum(getVolumeByMaterial) should equal the total-volume KPI",
      );
    });

    // The "share by factory" pie and the total-volume KPI are shown side by
    // side on the page; if a row has no identifiable factory, the breakdown
    // query drops it (HAVING factoryCode IS NOT NULL) while the KPI still
    // counts it — this test is what would catch that gap.
    it("volume by factory adds back up to the total volume KPI", async () => {
      const [stats, byFactory] = await Promise.all([
        service.getSummaryStats(),
        service.getPurchaseVolumeByFactory(),
      ]);

      expectCloseVolume(
        sumVolume(byFactory),
        findStat(stats, "total-volume"),
        "sum(getPurchaseVolumeByFactory) should equal the total-volume KPI",
      );
    });

    // Same shape of check for the province source chart.
    it("province source volumes add back up to the total volume KPI", async () => {
      const [stats, byProvince] = await Promise.all([
        service.getSummaryStats(),
        service.getProvinceSourceVolumes(),
      ]);

      expectCloseVolume(
        sumVolume(byProvince),
        findStat(stats, "total-volume"),
        "sum(getProvinceSourceVolumes) should equal the total-volume KPI",
      );
    });

    // And the province x material breakdown that feeds the stacked bar chart.
    it("material volume by province and factory adds back up to the total volume KPI", async () => {
      const [stats, byProvinceMaterial] = await Promise.all([
        service.getSummaryStats(),
        service.getMaterialVolumeByProvinceAndFactory(),
      ]);

      expectCloseVolume(
        sumVolume(byProvinceMaterial),
        findStat(stats, "total-volume"),
        "sum(getMaterialVolumeByProvinceAndFactory) should equal the total-volume KPI",
      );
    });

    it("district and subdistrict source volumes match rows with complete area paths", async () => {
      for (const areaType of ["district", "subdistrict"] as const) {
        const rows = await service.getMaterialVolumeByAreaAndFactory(areaType);
        const [[raw]] = await dbPool.query<TotalRow[]>(`
        SELECT COALESCE(SUM(\`${quantityColumnName}\`), 0) / 1000 AS total
        FROM \`${materialTableName}\`
        WHERE NULLIF(TRIM(RIGHT(\`Name 1\`, 2)), '') IS NOT NULL
          AND COALESCE(NULLIF(TRIM(\`Batch\`), ''), '') NOT LIKE '193%'
          AND NULLIF(TRIM(\`batch_province_name\`), '') IS NOT NULL
          AND NULLIF(TRIM(\`batch_district_name\`), '') IS NOT NULL
          ${areaType === "subdistrict" ? "AND NULLIF(TRIM(`batch_origin_name`), '') IS NOT NULL" : ""}
      `);

        expect(rows.length).toBeGreaterThan(0);
        expectCloseVolume(
          sumVolume(rows),
          Number(raw?.total ?? 0),
          `${areaType} source volume`,
        );
        expect(
          rows.every(
            (row) => row.provinceName !== "-" && row.districtName !== "-",
          ),
        ).toBe(true);
        if (areaType === "subdistrict") {
          expect(rows.every((row) => Boolean(row.subdistrictName))).toBe(true);
        }
      }
    });

    it("per-factory volumes add up to the same total as the monthly-by-factory breakdown", async () => {
      const [byFactory, monthly] = await Promise.all([
        service.getPurchaseVolumeByFactory(),
        service.getMonthlyPurchaseVolume(),
      ]);

      expectCloseVolume(
        sumVolume(monthly),
        sumVolume(byFactory),
        "sum(getMonthlyPurchaseVolume) should equal sum(getPurchaseVolumeByFactory)",
      );
    });

    it("monthly rubber-type volume uses Document Date and matches the source rows", async () => {
      const monthly = await service.getMonthlyPurchaseVolumeByMaterial();

      expect(monthly.length).toBeGreaterThan(0);

      const sample = monthly[0];
      const [[raw]] = await dbPool.query<TotalRow[]>(
        `
      SELECT COALESCE(SUM(\`${quantityColumnName}\`), 0) / 1000 AS total
      FROM \`${materialTableName}\`
      WHERE DATE_FORMAT(\`Document Date\`, '%Y-%m') = ?
        AND COALESCE(NULLIF(TRIM(\`Batch\`), ''), '') NOT LIKE '193%'
        AND COALESCE(NULLIF(TRIM(\`Material Description\`), ''), 'N/A') = ?
    `,
        [sample.month, sample.materialDescription],
      );

      expectCloseVolume(
        sample.totalVolumeTon,
        Number(raw?.total ?? 0),
        `rubber type ${sample.materialDescription} in ${sample.month}`,
      );
    });
  },
);
