import type { RowDataPacket } from "mysql2";
import type { Pool } from "mysql2/promise";
import type { AnalysisMetricService as AnalysisMetricServiceType } from "../../core/services/analysis/analysisMetric.service";
import type { DrcSummaryService as DrcSummaryServiceType } from "../../core/services/summary/drc.service";
import type { QualityRiskService as QualityRiskServiceType } from "../../core/services/summary/qualityRisk.service";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { analysisMetrics } from "@/src/core/domain/analysisMetrics";
import { regionExpression } from "@/src/core/services/summary/sql";
import { defaultWidgetSettings } from "@/src/lib/analysisWidgets";
import { getThaiRegionForProvince } from "@/src/lib/thaiRegions";

// The region (ภาค) views group provinces; each region must hold exactly its
// provinces, so the regions add up to the provinces. Needs the live
// database; skipped where DB_HOST isn't set.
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

describe.skipIf(!hasDb)("regions — every page's ภาค view", () => {
  let dbPool: Pool;
  let drc: DrcSummaryServiceType;
  let quality: QualityRiskServiceType;
  let analysis: AnalysisMetricServiceType;

  beforeAll(async () => {
    const [drcModule, qualityModule, analysisModule, dbModule] =
      await Promise.all([
        import("../../core/services/summary/drc.service"),
        import("../../core/services/summary/qualityRisk.service"),
        import("../../core/services/analysis/analysisMetric.service"),
        import("@/src/lib/db"),
      ]);

    drc = new drcModule.DrcSummaryService();
    quality = new qualityModule.QualityRiskService();
    analysis = new analysisModule.AnalysisMetricService({}, "en");
    dbPool = dbModule.dbPool;
  });

  afterAll(() => dbPool.end());

  it("the SQL puts every province in the same region as the region filter", async () => {
    const [rows] = await dbPool.query<
      (RowDataPacket & { province: string; region: string })[]
    >(
      `SELECT DISTINCT NULLIF(TRIM(\`Province Name\`), '') AS province,
         ${regionExpression} AS region
       FROM tb_materials
       WHERE NULLIF(TRIM(\`Province Name\`), '') IS NOT NULL`,
    );

    expect(rows.length).toBeGreaterThan(0);
    rows.forEach((row) =>
      expect(row.region, row.province).toBe(
        getThaiRegionForProvince(row.province) ?? "unknown",
      ),
    );
  });

  it("%DRC by region: each region's volume is its provinces' %DRC volume", async () => {
    const [regions, provinces] = await Promise.all([
      drc.getMaterialDrcByArea("region", 100),
      drc.getMaterialDrcByArea("province", 1000),
    ]);
    const regionTotals = sumBy(
      regions,
      (row) => row.name,
      (row) => row.totalVolumeTon,
    );
    const expected = sumBy(
      provinces,
      (row) => getThaiRegionForProvince(row.name) ?? "unknown",
      (row) => row.totalVolumeTon,
    );

    expect([...regionTotals.keys()].sort()).toEqual(
      [...expected.keys()].sort(),
    );
    regionTotals.forEach((volume, region) =>
      expect(
        Math.abs(volume - (expected.get(region) ?? 0)),
        region,
      ).toBeLessThan(0.01),
    );
  });

  it("quality by region: each region's volume is its provinces' volume", async () => {
    const risk = await quality.getMaterialQualityRisk(null);
    const regionTotals = sumBy(
      risk.region,
      (row) => row.regionName ?? "",
      (row) => row.totalVolumeTon,
    );
    const expected = sumBy(
      risk.province,
      (row) => getThaiRegionForProvince(row.provinceName) ?? "unknown",
      (row) => row.totalVolumeTon,
    );

    expect(regionTotals.size).toBeGreaterThan(0);
    expect([...regionTotals.keys()].sort()).toEqual(
      [...expected.keys()].sort(),
    );
    regionTotals.forEach((volume, region) =>
      expect(
        Math.abs(volume - (expected.get(region) ?? 0)),
        region,
      ).toBeLessThan(0.01),
    );
  });

  it("analysis: volume by region totals the same as volume by province", async () => {
    const load = (id: string) => {
      const metric = analysisMetrics.find((item) => item.id === id);

      if (!metric) throw new Error(id);

      return analysis.load(metric, defaultWidgetSettings(metric));
    };
    const [byRegion, byProvince] = await Promise.all([
      load("volume-by-region"),
      load("volume-by-province"),
    ]);

    expect(byRegion?.kind).toBe("ranking");
    expect(
      Math.abs((byRegion?.summary ?? 0) - (byProvince?.summary ?? Number.NaN)),
    ).toBeLessThan(0.01);
  });
});
