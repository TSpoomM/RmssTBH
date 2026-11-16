import type { DrcDimension } from "@/src/core/models/dashboard/drcDrilldown.model";
import type { MaterialDrcSummaryModel } from "@/src/core/models/dashboard/qualityRisk.model";
import type { DrcDrilldownService as DrcDrilldownServiceType } from "../../core/services/summary/drcDrilldown.service";
import type { DrcSummaryService as DrcSummaryServiceType } from "../../core/services/summary/drc.service";
import type { Pool } from "mysql2/promise";
import type { RowDataPacket } from "mysql2";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { DrcSummary } from "@/src/core/domain/drcSummary";

// Needs the live database; skipped where DB_HOST isn't set (see
// purchasing.service.db.test.ts).
const hasDb = Boolean(process.env.DB_HOST);

const sumBy = <T>(
  rows: T[],
  key: (row: T) => string,
  value: (row: T) => number,
) => {
  const totals = new Map<string, number>();

  rows.forEach((row) =>
    totals.set(key(row), (totals.get(key(row)) ?? 0) + value(row)),
  );

  return totals;
};

describe.skipIf(!hasDb)("DrcDrilldownService — %DRC page drilldown", () => {
  let drilldown: DrcDrilldownServiceType;
  let drc: DrcSummaryServiceType;
  let dbPool: Pool;

  beforeAll(async () => {
    const [{ DrcDrilldownService }, { DrcSummaryService }, dbModule] =
      await Promise.all([
        import("../../core/services/summary/drcDrilldown.service"),
        import("../../core/services/summary/drc.service"),
        import("@/src/lib/db"),
      ]);

    drilldown = new DrcDrilldownService();
    drc = new DrcSummaryService();
    dbPool = dbModule.dbPool;
  });

  afterAll(() => dbPool.end());

  const pieData = async (
    dimension: DrcDimension,
  ): Promise<MaterialDrcSummaryModel[]> => {
    switch (dimension) {
      case "vendor":
        return drc.getMaterialDrcByVendor();
      case "factory":
        return drc.getMaterialDrcByFactory();
      case "material":
        return (await drc.getMaterialDrcByFactory()).map((row) => ({
          ...row,
          name: row.materialDescription,
          materialDescription: row.name,
        }));
      default:
        return drc.getMaterialDrcByArea(dimension);
    }
  };

  it.each<DrcDimension>([
    "vendor",
    "factory",
    "material",
    "region",
    "province",
    "district",
    "subdistrict",
  ])(
    "%s: covers the pie's entities, and their monthly volume adds up",
    async (dimension) => {
      const [pie, result] = await Promise.all([
        pieData(dimension),
        drilldown.getDrilldown(dimension),
      ]);
      const entities = DrcSummary.summarizeByEntity(pie);
      const monthlyVolume = sumBy(
        result.monthly,
        (row) => row.name,
        (row) => row.totalVolumeTon,
      );
      const partnerNames = new Set(result.partners.map((row) => row.name));

      expect([...monthlyVolume.keys()].sort()).toEqual(
        entities.map((entity) => entity.name).sort(),
      );
      expect([...partnerNames].sort()).toEqual(
        entities.map((entity) => entity.name).sort(),
      );
      entities.forEach((entity) => {
        // Lines without a document date have no month.
        expect(monthlyVolume.get(entity.name) ?? 0).toBeLessThanOrEqual(
          entity.totalVolumeTon + 0.001,
        );
        expect(monthlyVolume.get(entity.name) ?? 0).toBeGreaterThan(
          entity.totalVolumeTon * 0.99,
        );
      });
    },
  );

  // The lines %DRC counts, written out from tb_materials: no merged pond
  // batches (193…), no cancelled lines (the stored flag; drc.service's tests
  // check that flag against an independent search), and a line %DRC — its
  // quantity over its gross weight — between 1 and 100.
  const lineDrc = "`Qty in Un. of Entry` * 100 / NULLIF(`Gross weight`, 0)";
  const drcLines = `
    FROM tb_materials
    WHERE COALESCE(NULLIF(TRIM(\`Batch\`), ''), '') NOT LIKE '193%'
      AND \`drc_cancelled\` = 0
      AND ${lineDrc} BETWEEN 1 AND 100`;

  type WeightedRow = RowDataPacket & {
    month: string;
    volume: number | string;
    drc: number | string;
  };

  const expectClose = (
    actual: number,
    expected: number,
    tolerance: number,
    label: string,
  ) =>
    expect(
      Math.abs(actual - expected),
      `${label}: ${actual} vs ${expected}`,
    ).toBeLessThan(tolerance);

  it("the #1 vendor's monthly volume and %DRC match its lines", async () => {
    const [pie, { monthly }] = await Promise.all([
      drc.getMaterialDrcByVendor(),
      drilldown.getDrilldown("vendor"),
    ]);
    const [top] = DrcSummary.summarizeByEntity(pie).sort(
      (first, second) => second.totalVolumeTon - first.totalVolumeTon,
    );
    const vendorKey = pie.find((row) => row.name === top.name)?.vendorKey;

    expect(vendorKey, `vendor key of ${top.name}`).toBeTruthy();
    const [raw] = await dbPool.query<WeightedRow[]>(
      `SELECT DATE_FORMAT(\`Document Date\`, '%Y-%m') AS month,
         SUM(\`Qty in Un. of Entry\`) / 1000 AS volume,
         SUM(${lineDrc} * \`Qty in Un. of Entry\`) / SUM(\`Qty in Un. of Entry\`) AS drc
       ${drcLines}
         AND NULLIF(TRIM(\`Vendor\`), '') = ?
         AND \`Document Date\` IS NOT NULL
       GROUP BY month
       HAVING SUM(\`Qty in Un. of Entry\`) > 0
       ORDER BY month`,
      [vendorKey],
    );
    const months = monthly.filter((row) => row.name === top.name);

    expect(months.map((row) => row.month)).toEqual(raw.map((row) => row.month));
    months.forEach((row, index) => {
      expectClose(
        row.totalVolumeTon,
        Number(raw[index].volume),
        0.001,
        `${row.month} volume`,
      );
      expectClose(
        row.averageDrc,
        Number(raw[index].drc),
        0.001,
        `${row.month} %DRC`,
      );
    });
  });

  // The explorer lists entities by the pie's %DRC; weighting the months by
  // their volume must give the same number back.
  it.each<DrcDimension>(["vendor", "region", "province", "district"])(
    "%s: the months' %DRC, weighted by volume, is the entity's %DRC",
    async (dimension) => {
      const [pie, { monthly }] = await Promise.all([
        pieData(dimension),
        drilldown.getDrilldown(dimension),
      ]);

      DrcSummary.summarizeByEntity(pie).forEach((entity) => {
        const months = monthly.filter((row) => row.name === entity.name);
        const volume = months.reduce((sum, row) => sum + row.totalVolumeTon, 0);
        const weighted =
          months.reduce(
            (sum, row) => sum + row.averageDrc * row.totalVolumeTon,
            0,
          ) / volume;

        // Lines without a document date are in the pie but in no month.
        expectClose(weighted, entity.averageDrc, 0.05, entity.name);
      });
    },
  );

  it("the #1 vendor's deliveries are its documents with a positive net quantity", async () => {
    const { monthly, trips } = await drilldown.getDrilldown("vendor");
    const pie = await drc.getMaterialDrcByVendor();
    const [top] = DrcSummary.summarizeByEntity(pie).sort(
      (first, second) => second.totalVolumeTon - first.totalVolumeTon,
    );
    const vendorKey = pie.find((row) => row.name === top.name)?.vendorKey;
    const [raw] = await dbPool.query<WeightedRow[]>(
      `SELECT month, COUNT(*) AS volume
       FROM (
         SELECT DATE_FORMAT(MIN(\`Document Date\`), '%Y-%m') AS month,
           SUM(\`Qty in Un. of Entry\`) AS net
         FROM tb_materials
         WHERE COALESCE(NULLIF(TRIM(\`Batch\`), ''), '') NOT LIKE '193%'
           AND NULLIF(TRIM(\`Vendor\`), '') = ?
           AND NULLIF(TRIM(\`Material Document\`), '') IS NOT NULL
         GROUP BY NULLIF(TRIM(\`Material Document\`), '')
         HAVING net > 0
       ) AS delivery
       WHERE month IS NOT NULL
       GROUP BY month
       ORDER BY month`,
      [vendorKey],
    );
    const vendorTrips = trips.filter((row) => row.name === top.name);

    expect(monthly.some((row) => row.name === top.name)).toBe(true);
    expect(vendorTrips.map((row) => [row.month, row.trips])).toEqual(
      raw.map((row) => [row.month, Number(row.volume)]),
    );
  });

  it("the #1 vendor's largest source province matches its lines", async () => {
    const [pie, { partners }] = await Promise.all([
      drc.getMaterialDrcByVendor(),
      drilldown.getDrilldown("vendor"),
    ]);
    const [top] = DrcSummary.summarizeByEntity(pie).sort(
      (first, second) => second.totalVolumeTon - first.totalVolumeTon,
    );
    const vendorKey = pie.find((row) => row.name === top.name)?.vendorKey;
    const [first] = partners.filter((row) => row.name === top.name);
    const [[raw]] = await dbPool.query<WeightedRow[]>(
      `SELECT SUM(\`Qty in Un. of Entry\`) / 1000 AS volume,
         SUM(${lineDrc} * \`Qty in Un. of Entry\`) / SUM(\`Qty in Un. of Entry\`) AS drc
       ${drcLines}
         AND NULLIF(TRIM(\`Vendor\`), '') = ?
         AND UPPER(NULLIF(TRIM(\`Province Name\`), '')) = UPPER(?)`,
      [vendorKey, first.partnerName],
    );

    expectClose(first.totalVolumeTon, Number(raw.volume), 0.001, "volume");
    expectClose(first.averageDrc, Number(raw.drc), 0.001, "%DRC");
    expect(first.totalVolumeTon).toBeLessThanOrEqual(
      top.totalVolumeTon + 0.001,
    );
  });

  it("counts deliveries for the entities the months show", async () => {
    const { monthly, trips } = await drilldown.getDrilldown("vendor");
    const names = new Set(monthly.map((row) => row.name));

    expect(trips.length).toBeGreaterThan(0);
    expect(trips.every((row) => names.has(row.name) && row.trips > 0)).toBe(
      true,
    );
  });
});
