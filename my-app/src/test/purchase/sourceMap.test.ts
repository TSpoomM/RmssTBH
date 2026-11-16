import type { SourceAreaVolumeModel } from "@/src/core/models/dashboard/provinceMaterialVolume.model";
import type { GeoPart } from "@/src/lib/sourceMap";

import { describe, expect, it } from "vitest";

import {
  matchArea,
  partKey,
  placeParts,
  provinceKey,
  sourceChartRows,
  summarizeSourceAreas,
} from "@/src/lib/sourceMap";

const row = (
  provinceName: string,
  districtName: string | null,
  subdistrictName: string | null,
  materialDescription: string,
  totalVolumeTon: number,
  local: [string | null, string | null, string | null] = [null, null, null],
): SourceAreaVolumeModel => ({
  provinceName,
  districtName,
  subdistrictName,
  provinceNameLocal: local[0],
  districtNameLocal: local[1],
  subdistrictNameLocal: local[2],
  materialDescription,
  totalVolumeTon,
});

describe("provinceKey", () => {
  it("matches the data's province names to the map's spelling", () => {
    expect(provinceKey("Buriram")).toBe(provinceKey("Buri Ram"));
    expect(provinceKey("Phang Nga")).toBe(provinceKey("Phangnga"));
    expect(provinceKey("Chonburi")).toBe(provinceKey("Chon Buri"));
    expect(provinceKey("Yala")).not.toBe(provinceKey("Trang"));
  });
});

describe("summarizeSourceAreas", () => {
  it("sums each province down to districts, subdistricts and rubber types", () => {
    const [yala, trang, ...rest] = summarizeSourceAreas([
      row("Trang", "Mueang", "Tha Ngio", "Cup lump", 5),
      row("Yala", "Bannang Sata", "Tham Thalu", "Cup lump", 7),
      row("Yala", "Bannang Sata", "Tham Thalu", "CL Crepe", 3),
      row("Yala", "Raman", "Kayu Boko", "Cup lump", 4),
      row("Yala", null, null, "Cup lump", 1),
      row("Satun", "La-ngu", "Kamphaeng", "Cup lump", -2),
    ]);

    expect(rest).toEqual([]);
    expect(trang.name).toBe("Trang");
    expect(yala.totalVolumeTon).toBe(15);
    expect(yala.districts).toEqual([
      { name: "Bannang Sata", local: null, totalVolumeTon: 10 },
      { name: "Raman", local: null, totalVolumeTon: 4 },
      { name: null, local: null, totalVolumeTon: 1 },
    ]);
    expect(yala.subdistricts[0]).toEqual({
      name: "Tham Thalu",
      district: "Bannang Sata",
      local: null,
      districtLocal: null,
      totalVolumeTon: 10,
    });
    expect(yala.materials).toEqual([
      { name: "Cup lump", totalVolumeTon: 12 },
      { name: "CL Crepe", totalVolumeTon: 3 },
    ]);
  });

  it("treats spellings in capitals as the same place, named after the larger one", () => {
    const [suratThani, ...rest] = summarizeSourceAreas([
      row("Surat Thani", "Phunphin", "Nong Sai", "Cup lump", 40),
      row("SURAT THANI", "PHUNPHIN", "NONG SAI", "Cup lump", 3),
      row("SURAT THANI", "THA CHANG", null, "Cup lump", 2),
    ]);

    expect(rest).toEqual([]);
    expect(suratThani.name).toBe("Surat Thani");
    expect(suratThani.totalVolumeTon).toBe(45);
    expect(suratThani.districts).toEqual([
      { name: "Phunphin", local: null, totalVolumeTon: 43 },
      { name: "THA CHANG", local: null, totalVolumeTon: 2 },
    ]);
    expect(suratThani.subdistricts[0]).toEqual({
      name: "Nong Sai",
      district: "Phunphin",
      local: null,
      districtLocal: null,
      totalVolumeTon: 43,
    });
  });

  it("keeps the Thai names, which place each area on the map", () => {
    const [yala] = summarizeSourceAreas([
      row("Yala", "Raman", "Kayu Boko", "Cup lump", 4, [
        "ยะลา",
        "รามัน",
        "กายูบอเกาะ",
      ]),
    ]);

    expect(yala.local).toBe("ยะลา");
    expect(yala.districts[0].local).toBe("รามัน");
    expect(yala.subdistricts[0]).toMatchObject({
      local: "กายูบอเกาะ",
      districtLocal: "รามัน",
    });
  });
});

const area = (code: string, th: string, en = ""): GeoPart => ({
  code,
  th,
  en,
  province: "95",
});

describe("matchArea", () => {
  const yala = [
    area("9501", "เมืองยะลา", "Mueang Yala"),
    area("9508", "กรงปีนัง", "Krong Pinang"),
    area("9503", "บันนังสตา", "Bannang Sata"),
  ];

  it("matches Thai names, ignoring spaces and the word for district", () => {
    expect(matchArea(yala, "อำเภอ บันนังสตา")?.code).toBe("9503");
  });

  it("matches a name one letter apart", () => {
    expect(matchArea(yala, "กรงปินัง")?.code).toBe("9508");
    expect(matchArea([area("9310", "ป่าพยอม")], "ป่าพะยอม")?.code).toBe("9310");
  });

  it("matches a name the map cuts short or writes without เมือง", () => {
    expect(
      matchArea([area("8401", "เมืองสุราษฎร์ธาน")], "เมืองสุราษฎร์ธานี")?.code,
    ).toBe("8401");
    expect(matchArea([area("3801", "บึงกาฬ")], "เมืองบึงกาฬ")?.code).toBe(
      "3801",
    );
  });

  it("falls back to the English name, and finds nothing for another province's district", () => {
    expect(matchArea(yala, null, "Mueang Yala")?.code).toBe("9501");
    expect(matchArea(yala, "เลิงนกทา", "Loeng Nok Tha")).toBeUndefined();
  });

  it("never picks between two near matches", () => {
    expect(
      matchArea([area("1", "บางไทร"), area("2", "บางไทย")], "บางไท"),
    ).toBeUndefined();
  });
});

describe("placeParts", () => {
  const sub = (code: string, th: string, district: string): GeoPart => ({
    code,
    th,
    en: "",
    province: "95",
    district,
  });
  const areas = {
    districts: [area("9501", "เมืองยะลา"), area("9502", "รามัน")],
    subdistricts: [
      sub("950101", "สะเตง", "9501"),
      sub("950201", "กายูบอเกาะ", "9502"),
      sub("950202", "สะเตง", "9502"),
    ],
  };

  it("places districts by their Thai names", () => {
    const part = { name: "Raman", local: "รามัน", totalVolumeTon: 1 };

    expect(placeParts([part], "district", areas).get(partKey(part))?.code).toBe(
      "9502",
    );
  });

  it("looks for a subdistrict in its own district first", () => {
    const part = {
      name: "Sateng",
      district: "Raman",
      local: "สะเตง",
      districtLocal: "รามัน",
      totalVolumeTon: 1,
    };

    expect(
      placeParts([part], "subdistrict", areas).get(partKey(part))?.code,
    ).toBe("950202");
  });

  it("finds a subdistrict anywhere in the province when its district is unknown", () => {
    const part = {
      name: "Kayu Boko",
      district: null,
      local: "กายูบอเกาะ",
      districtLocal: null,
      totalVolumeTon: 1,
    };

    expect(
      placeParts([part], "subdistrict", areas).get(partKey(part))?.code,
    ).toBe("950201");
  });
});

describe("sourceChartRows", () => {
  const rows = [
    row("Yala", "Raman", "Kayu Boko", "Cup lump", 4),
    row("YALA", "RAMAN", null, "CL Crepe", 1),
    row("Yala", null, null, "Cup lump", 2),
  ];

  it("labels each area with the places it is in, under one spelling", () => {
    expect(sourceChartRows(rows, "district")).toEqual([
      {
        category: "Raman — Yala",
        materialDescription: "Cup lump",
        totalVolumeTon: 4,
      },
      {
        category: "Raman — Yala",
        materialDescription: "CL Crepe",
        totalVolumeTon: 1,
      },
    ]);
  });

  it("names a province as the whole province spells it, not one district", () => {
    // Raman's only row spells the province in capitals; the province is
    // still "Yala", as it is everywhere else on the page.
    const categories = sourceChartRows(
      [
        row("Yala", "Bannang Sata", null, "Cup lump", 10),
        row("YALA", "RAMAN", "KAYU BOKO", "Cup lump", 1),
      ],
      "subdistrict",
    ).map((item) => item.category);

    expect(categories).toEqual(["KAYU BOKO — RAMAN — Yala"]);
  });

  it("leaves out rows without a name at that level", () => {
    expect(
      sourceChartRows(rows, "subdistrict").map((item) => item.category),
    ).toEqual(["Kayu Boko — Raman — Yala"]);
    expect(sourceChartRows(rows, "province")).toHaveLength(3);
  });
});
