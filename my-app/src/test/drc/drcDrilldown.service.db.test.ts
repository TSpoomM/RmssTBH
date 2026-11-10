import type { DrcDimension } from "@/src/core/models/dashboard/drcDrilldown.model";
import type { MaterialDrcSummaryModel } from "@/src/core/models/dashboard/qualityRisk.model";
import type { DrcDrilldownService as DrcDrilldownServiceType } from "../../core/services/summary/drcDrilldown.service";
import type { DrcSummaryService as DrcSummaryServiceType } from "../../core/services/summary/drc.service";
import type { Pool } from "mysql2/promise";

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
});
