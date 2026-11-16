import type { SourceAreaVolumeModel } from "@/src/core/models/dashboard/provinceMaterialVolume.model";

import { describe, expect, it } from "vitest";

import { parseAreaMode, parseRankingMode } from "@/src/lib/dashboardMode";
import {
  sourceRegionChartRows,
  summarizeSourceRegions,
} from "@/src/lib/sourceMap";
import {
  labelRegionRows,
  thaiRegionLabel,
  thaiRegionNameForProvince,
} from "@/src/lib/thaiRegions";

const row = (
  provinceName: string,
  totalVolumeTon: number,
  materialDescription = "Cup lump",
): SourceAreaVolumeModel => ({
  provinceName,
  provinceNameLocal: null,
  districtName: null,
  districtNameLocal: null,
  subdistrictName: null,
  subdistrictNameLocal: null,
  materialDescription,
  totalVolumeTon,
});

describe("regions (ภาค)", () => {
  it("is an area mode, before province", () => {
    expect(parseAreaMode("region")).toBe("region");
    expect(parseRankingMode("region")).toBe("region");
  });

  it("names regions in the page language, and unknown provinces as unknown", () => {
    expect(thaiRegionLabel("south", "th")).toBe("ภาคใต้");
    expect(thaiRegionLabel("south", "en")).toBe("South");
    expect(thaiRegionLabel("unknown", "th")).toBe("ไม่ระบุภาค");
    expect(thaiRegionNameForProvince("SURAT THANI", "th")).toBe("ภาคใต้");
    expect(thaiRegionNameForProvince("Chon Buri", "en")).toBe("East");
    expect(thaiRegionNameForProvince("Atlantis", "en")).toBe("Unknown region");
    expect(
      labelRegionRows([{ name: "north", totalVolumeTon: 1 }], "th"),
    ).toEqual([{ name: "ภาคเหนือ", totalVolumeTon: 1 }]);
  });

  it("sums each region from its provinces, largest first", () => {
    const rows = [
      row("Songkhla", 5),
      row("Yala", 3, "Latex"),
      row("Chiang Rai", 4),
      row("Atlantis", 1),
    ];
    const regions = summarizeSourceRegions(rows, "en");

    expect(
      regions.map((region) => [region.code, region.totalVolumeTon]),
    ).toEqual([
      ["south", 8],
      ["north", 4],
      ["unknown", 1],
    ]);
    expect(regions[0].provinces.map((province) => province.name)).toEqual([
      "Songkhla",
      "Yala",
    ]);
    expect(
      regions.reduce((sum, region) => sum + region.totalVolumeTon, 0),
    ).toBe(13);
    expect(sourceRegionChartRows(rows, "th")[0]).toEqual({
      category: "ภาคใต้",
      materialDescription: "Cup lump",
      totalVolumeTon: 5,
    });
  });
});
