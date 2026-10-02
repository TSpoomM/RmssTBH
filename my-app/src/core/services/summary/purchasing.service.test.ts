import type { RowDataPacket } from "mysql2";
import type { Pool } from "mysql2/promise";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { PurchasingSummaryService as PurchasingSummaryServiceType } from "./purchasing.service";
import { materialTableName, quantityColumnName } from "./sql";

type CountRow = RowDataPacket & { count: number };
type TotalRow = RowDataPacket & { total: number | string | null };

// These compare the service's numbers against independently-written SQL and
// against each other, so they need a real database. Skip rather than fail
// wherever DB_HOST isn't set (CI, a machine without .env/VPN access) — see
// vitest.config.ts for how `.env` gets loaded locally. Everything that would
// touch the DB (even just importing "@/src/lib/db", which opens a pool as
// soon as it's loaded) is deferred into `beforeAll` below, which `skipIf`
// never runs, so an unconfigured machine never pays for any of this.
const hasDb = Boolean(process.env.DB_HOST);

const findStat = (
  stats: Awaited<ReturnType<PurchasingSummaryServiceType["getSummaryStats"]>>,
  id: string,
) => {
  const stat = stats.find((item) => item.id === id);

  if (!stat) {
    throw new Error(`Missing stat "${id}"`);
  }

  return Number(stat.value.replace(/,/g, ""));
};

const sumVolume = (rows: { totalVolumeTon: number }[]) =>
  rows.reduce((total, row) => total + row.totalVolumeTon, 0);

// Loose equality: both sides round to whole tons independently (the KPI tile
// formats with 0 decimals), so allow a sliver of rounding slack.
const expectCloseVolume = (actual: number, expected: number, message: string) => {
  const diff = Math.abs(actual - expected);

  expect(
    diff,
    `${message} (actual=${actual}, expected=${expected}, diff=${diff})`,
  ).toBeLessThan(1);
};

describe.skipIf(!hasDb)("PurchasingSummaryService — purchasing page numbers", () => {
  let service: PurchasingSummaryServiceType;
  let dbPool: Pool;

  beforeAll(async () => {
    const [{ PurchasingSummaryService }, dbModule] = await Promise.all([
      import("./purchasing.service"),
      import("@/src/lib/db"),
    ]);

    service = new PurchasingSummaryService();
    dbPool = dbModule.dbPool;
  });

  afterAll(() => dbPool.end());

  it("total purchase volume matches an independent recomputation", async () => {
    const stats = await service.getSummaryStats("en");
    const totalVolume = findStat(stats, "total-volume");

    const [[raw]] = await dbPool.query<TotalRow[]>(
      `SELECT COALESCE(SUM(\`${quantityColumnName}\`), 0) / 1000 AS total FROM \`${materialTableName}\``,
    );
    const expected = Math.round(Number(raw?.total ?? 0));

    expect(totalVolume).toBe(expected);
  });

  it("vendor count matches an independent recomputation", async () => {
    const stats = await service.getSummaryStats("en");
    const vendorCount = findStat(stats, "vendor-count");

    const [[raw]] = await dbPool.query<CountRow[]>(
      `SELECT COUNT(DISTINCT NULLIF(TRIM(\`Vendor\`), '')) AS count FROM \`${materialTableName}\``,
    );

    expect(vendorCount).toBe(Number(raw?.count ?? 0));
  });

  it("province count matches an independent recomputation", async () => {
    const stats = await service.getSummaryStats("en");
    const provinceCount = findStat(stats, "province-count");

    const [[raw]] = await dbPool.query<CountRow[]>(
      `SELECT COUNT(DISTINCT NULLIF(TRIM(\`Province Name\`), '')) AS count FROM \`${materialTableName}\``,
    );

    expect(provinceCount).toBe(Number(raw?.count ?? 0));
  });

  it("factory count matches an independent recomputation", async () => {
    const stats = await service.getSummaryStats("en");
    const factoryCount = findStat(stats, "factory-count");

    const [[raw]] = await dbPool.query<CountRow[]>(
      `SELECT COUNT(DISTINCT NULLIF(TRIM(RIGHT(\`Name 1\`, 2)), '')) AS count FROM \`${materialTableName}\``,
    );

    expect(factoryCount).toBe(Number(raw?.count ?? 0));
  });

  it("volume by material adds back up to the total volume KPI", async () => {
    const [stats, byMaterial] = await Promise.all([
      service.getSummaryStats("en"),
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
      service.getSummaryStats("en"),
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
      service.getSummaryStats("en"),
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
      service.getSummaryStats("en"),
      service.getMaterialVolumeByProvinceAndFactory(),
    ]);

    expectCloseVolume(
      sumVolume(byProvinceMaterial),
      findStat(stats, "total-volume"),
      "sum(getMaterialVolumeByProvinceAndFactory) should equal the total-volume KPI",
    );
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
});
