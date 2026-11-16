import { describe, expect, it } from "vitest";

import { AreaNamer, areaNameKey } from "@/src/core/domain/areas/names";

const table = {
  provinces: { [areaNameKey("Surat Thani")]: "สุราษฎร์ธานี" },
  districts: { [areaNameKey("Surat Thani", "Phunphin")]: "พุนพิน" },
  subdistricts: {
    [areaNameKey("Surat Thani", "Phunphin", "Nong Sai")]: "หนองไทร",
  },
};

describe("AreaNamer", () => {
  it("gives Thai names on Thai pages, matching without case or extra spaces", () => {
    const names = new AreaNamer(table, "th");

    expect(names.province("SURAT  THANI")).toBe("สุราษฎร์ธานี");
    expect(names.district("Surat Thani", "phunphin")).toBe("พุนพิน");
    expect(names.subdistrict("Surat Thani", "Phunphin", "Nong Sai")).toBe(
      "หนองไทร",
    );
  });

  it("keeps English names on English pages, and unknown names as they are", () => {
    expect(new AreaNamer(table, "en").province("Surat Thani")).toBe(
      "Surat Thani",
    );
    expect(new AreaNamer(table, "th").province("N/A")).toBe("N/A");
    expect(new AreaNamer(table, "th").district("Yala", "Phunphin")).toBe(
      "Phunphin",
    );
    expect(new AreaNamer(null, "th").province("Surat Thani")).toBe(
      "Surat Thani",
    );
  });

  it("renames joined names part by part, smallest first", () => {
    const names = new AreaNamer(table, "th");

    expect(names.path("Nong Sai / Phunphin / Surat Thani")).toBe(
      "หนองไทร / พุนพิน / สุราษฎร์ธานี",
    );
    expect(names.path("Phunphin — Surat Thani", " — ")).toBe(
      "พุนพิน — สุราษฎร์ธานี",
    );
    expect(names.path("ภาคใต้", " — ")).toBe("ภาคใต้");
  });

  it("renames the area fields of rows, looking each up by the English names", () => {
    const [row] = new AreaNamer(table, "th").rows([
      {
        provinceName: "Surat Thani",
        districtName: "Phunphin",
        subdistrictName: "Nong Sai",
        totalVolumeTon: 3,
      },
    ]);

    expect(row).toEqual({
      provinceName: "สุราษฎร์ธานี",
      districtName: "พุนพิน",
      subdistrictName: "หนองไทร",
      totalVolumeTon: 3,
    });
  });
});
