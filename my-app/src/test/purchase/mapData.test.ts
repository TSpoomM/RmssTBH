import type { SourceAreaVolumeModel } from "@/src/core/models/purchasing";

import { describe, expect, it } from "vitest";

import { SourceMapData } from "@/src/components/pages/purchase/sourceMap/data";
import { areaNameKey } from "@/src/core/domain/areas/names";

const row = (
  provinceName: string,
  districtName: string,
  subdistrictName: string,
  materialDescription: string,
  totalVolumeTon: number,
): SourceAreaVolumeModel => ({
  provinceName,
  districtName,
  subdistrictName,
  provinceNameLocal: null,
  districtNameLocal: null,
  subdistrictNameLocal: null,
  materialDescription,
  totalVolumeTon,
});

const rows = [
  row("Yala", "Bannang Sata", "Bang Lang", "CUPLUMP", 5),
  row("Yala", "Kabang", "Kabang", "LATEX", 3),
  row("Surat Thani", "Phunphin", "Nong Sai", "CUPLUMP", 4),
];

const make = (input = rows) => {
  const data = new SourceMapData();

  data.update({
    rows: input,
    areaNames: {
      provinces: { [areaNameKey("Yala")]: "ยะลา" },
      districts: {},
      subdistricts: {},
    },
    language: "th",
    shapes: {},
    pinLabels: ["จ.", "อ.", "ต."],
    unknownName: "ไม่ระบุ",
  });

  return data;
};

describe("SourceMapData", () => {
  it("lists the whole country's parts largest first, summing rubber types", () => {
    const data = make();

    expect(data.total()).toBe(12);
    expect(
      data
        .allPartsAt("district")
        .map(({ province, part }) => [
          province,
          part.name,
          part.totalVolumeTon,
        ]),
    ).toEqual([
      ["Yala", "Bannang Sata", 5],
      ["Surat Thani", "Phunphin", 4],
      ["Yala", "Kabang", 3],
    ]);
    expect(
      data
        .allPartsAt("material")
        .map(({ part }) => [part.name, part.totalVolumeTon]),
    ).toEqual([
      ["CUPLUMP", 9],
      ["LATEX", 3],
    ]);
  });

  it("keeps the same results while its inputs are the same", () => {
    const data = make();
    const first = data.allPartsAt("subdistrict");

    data.update({
      rows,
      areaNames: { provinces: {}, districts: {}, subdistricts: {} },
      language: "th",
      shapes: {},
      pinLabels: ["จ.", "อ.", "ต."],
      unknownName: "ไม่ระบุ",
    });
    expect(data.allPartsAt("subdistrict")).toBe(first);
    expect(data.provinces()).toBe(data.provinces());
  });

  it("names areas in the page language and waits for shapes to place them", () => {
    const data = make();

    expect(data.names().province("Yala")).toBe("ยะลา");
    expect(data.places()).toBeNull();
    expect(data.placement("district")).toBeNull();
    expect(data.regionLayer()).toBeNull();
    expect(data.regions().map((region) => region.code)).toEqual(["south"]);
  });
});
