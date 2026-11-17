import type { RowDataPacket } from "mysql2";
import type { Pool } from "mysql2/promise";
import type { SourceAreaVolumeModel } from "@/src/core/models/purchasing";
import type {
  GeoArea,
  GeoPart,
  SourceProvince,
} from "@/src/core/domain/areas/sources";

import fs from "node:fs";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import {
  matchArea,
  partKey,
  placeParts,
  provinceKey,
  sourceChartRows,
  summarizeSourceAreas,
} from "@/src/core/domain/areas/sources";

// Checks the source map's volumes (purchasing page) against the database
// and against themselves: every province, district and subdistrict should
// add up, from the raw purchase lines to what the map and its chart show.
// Needs a real database; skipped where DB_HOST isn't set (see vitest.config.ts).
const hasDb = Boolean(process.env.DB_HOST);

type VolumeRow = RowDataPacket & { province: string; volume: string };

// Volumes are tons summed from kilograms, so allow for floating-point dust.
const tolerance = 0.001;

const expectVolume = (actual: number, expected: number, label: string) =>
  expect(
    Math.abs(actual - expected),
    `${label}: ${actual} vs ${expected}`,
  ).toBeLessThan(tolerance);

const sum = <T>(items: T[], volume: (item: T) => number) =>
  items.reduce((total, item) => total + volume(item), 0);

// Districts and subdistricts in capitals are the same place (as summarizing).
const areaKey = (name: string | null | undefined) =>
  name == null ? null : name.trim().toLowerCase().replace(/\s+/g, " ");

const readGeo = <Area extends GeoArea>(level: string) =>
  (
    JSON.parse(fs.readFileSync(`public/geo/${level}.json`, "utf8")) as {
      features: { properties: Area }[];
    }
  ).features.map((feature) => feature.properties);

describe.skipIf(!hasDb)("source map volumes", () => {
  let dbPool: Pool;
  let rows: SourceAreaVolumeModel[];
  let provinces: SourceProvince[];

  beforeAll(async () => {
    const [{ PurchasingSummaryService }, dbModule] = await Promise.all([
      import("../../core/services/dashboard/purchasing"),
      import("@/src/lib/db"),
    ]);

    dbPool = dbModule.dbPool;
    rows = await new PurchasingSummaryService().getSourceAreaVolumes();
    provinces = summarizeSourceAreas(rows);
  });

  afterAll(() => dbPool.end());

  it("each province's volume matches the raw purchase lines", async () => {
    // Written out independently of the service: lines with a factory and a
    // province, leaving out closed ponds' merged batches (Batch 193…).
    const [raw] = await dbPool.query<VolumeRow[]>(`
      SELECT TRIM(\`batch_province_name\`) AS province,
        SUM(\`Qty in Un. of Entry\`) / 1000 AS volume
      FROM tb_materials
      WHERE NULLIF(TRIM(RIGHT(\`Name 1\`, 2)), '') IS NOT NULL
        AND NULLIF(TRIM(\`batch_province_name\`), '') IS NOT NULL
        AND COALESCE(NULLIF(TRIM(\`Batch\`), ''), '') NOT LIKE '193%'
      GROUP BY TRIM(\`batch_province_name\`)
    `);
    const expected = new Map<string, number>();

    raw.forEach((row) => {
      const key = provinceKey(row.province);

      expected.set(key, (expected.get(key) ?? 0) + Number(row.volume));
    });
    // Provinces whose lines net to nothing are left off the map.
    const shown = [...expected].filter(([, volume]) => volume > tolerance);

    expect(
      provinces.map((province) => provinceKey(province.name)).sort(),
    ).toEqual(shown.map(([key]) => key).sort());
    provinces.forEach((province) =>
      expectVolume(
        province.totalVolumeTon,
        expected.get(provinceKey(province.name)) ?? 0,
        province.name,
      ),
    );
    expectVolume(
      sum(provinces, (province) => province.totalVolumeTon),
      sum(shown, ([, volume]) => volume),
      "all provinces",
    );
  });

  it("a province's districts, subdistricts and rubber types each add up to it", () => {
    provinces.forEach((province) => {
      const volume = (part: { totalVolumeTon: number }) => part.totalVolumeTon;

      expectVolume(
        sum(province.districts, volume),
        province.totalVolumeTon,
        `${province.name} districts`,
      );
      expectVolume(
        sum(province.subdistricts, volume),
        province.totalVolumeTon,
        `${province.name} subdistricts`,
      );
      expectVolume(
        sum(province.materials, volume),
        province.totalVolumeTon,
        `${province.name} rubber types`,
      );
    });
  });

  it("a district's subdistricts add up to it", () => {
    provinces.forEach((province) =>
      province.districts.forEach((district) => {
        const subdistricts = province.subdistricts.filter(
          (subdistrict) =>
            areaKey(subdistrict.district) === areaKey(district.name),
        );

        expectVolume(
          sum(subdistricts, (part) => part.totalVolumeTon),
          district.totalVolumeTon,
          `${province.name} / ${district.name ?? "(unknown)"}`,
        );
      }),
    );
  });

  it("the chart's bars match the province, district and subdistrict volumes", () => {
    const barTotals = (level: "province" | "district" | "subdistrict") => {
      const totals = new Map<string, number>();

      sourceChartRows(rows, level).forEach((row) =>
        totals.set(
          row.category,
          (totals.get(row.category) ?? 0) + row.totalVolumeTon,
        ),
      );

      return totals;
    };
    const provinceBars = barTotals("province");
    const districtBars = barTotals("district");
    const subdistrictBars = barTotals("subdistrict");

    expect(provinceBars.size).toBe(provinces.length);
    provinces.forEach((province) => {
      expectVolume(
        provinceBars.get(province.name) ?? 0,
        province.totalVolumeTon,
        `${province.name} bar`,
      );
      province.districts.forEach((district) => {
        if (district.name === null) return;
        expectVolume(
          districtBars.get(`${district.name} — ${province.name}`) ?? 0,
          district.totalVolumeTon,
          `${district.name} — ${province.name} bar`,
        );
      });
      province.subdistricts.forEach((subdistrict) => {
        if (subdistrict.name === null || subdistrict.district === null) return;
        const category = `${subdistrict.name} — ${subdistrict.district} — ${province.name}`;

        expectVolume(
          subdistrictBars.get(category) ?? 0,
          subdistrict.totalVolumeTon,
          `${category} bar`,
        );
      });
    });
  });

  it("the map places every province, and districts and subdistricts only inside their own province", () => {
    const provinceAreas = readGeo<GeoArea>("provinces");
    const districts = readGeo<GeoPart>("districts");
    const subdistricts = readGeo<GeoPart>("subdistricts");
    let districtVolume = 0;
    let placedDistrictVolume = 0;

    provinces.forEach((province) => {
      const area = matchArea(provinceAreas, province.local, province.name);

      expect(area, `${province.name} is on the map`).toBeDefined();
      if (!area) return;
      const own = {
        districts: districts.filter((part) => part.province === area.code),
        subdistricts: subdistricts.filter(
          (part) => part.province === area.code,
        ),
      };

      for (const level of ["district", "subdistrict"] as const) {
        const parts =
          level === "district" ? province.districts : province.subdistricts;
        const placed = placeParts(parts, level, own);

        // Each part lands on one area of its own province, and no area holds
        // more than the parts placed on it.
        placed.forEach((part) => expect(part.province).toBe(area.code));
        parts.forEach((part) => {
          if (level === "district" && part.name !== null) {
            districtVolume += part.totalVolumeTon;
            if (placed.has(partKey(part))) {
              placedDistrictVolume += part.totalVolumeTon;
            }
          }
        });
      }
    });
    // Nearly every named district's volume finds its place on the map; the
    // rest are districts the data files under the wrong province.
    expect(placedDistrictVolume / districtVolume).toBeGreaterThan(0.98);
  });
});
