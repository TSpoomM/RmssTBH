import type { LanguageMode } from "@/src/lib/navigation";

/**
 * The Thai name of every province, district and subdistrict in the data, by
 * its English name (and those of the areas it lies in). The data gives each
 * English name exactly one Thai name, so swapping one for the other changes
 * only how a name reads, never what is grouped or counted.
 */
export type AreaNameTable = {
  provinces: Record<string, string>;
  districts: Record<string, string>;
  subdistricts: Record<string, string>;
};

/** How an English name is looked up: without case or extra spaces. */
export const areaNameKey = (...names: (string | null | undefined)[]) =>
  names
    .map((name) => (name ?? "").trim().replace(/\s+/g, " ").toUpperCase())
    .join("|");

type Name = string | null | undefined;

/**
 * Names areas in the page language: their Thai names on Thai pages, the
 * English names otherwise. A name missing from the table (blank, "N/A",
 * "ไม่ระบุ") is shown as it is.
 */
export class AreaNamer {
  constructor(
    private readonly table: AreaNameTable | null,
    readonly language: LanguageMode,
  ) {}

  private find(group: keyof AreaNameTable, key: string, name: Name) {
    if (this.language !== "th" || !this.table || !name) return name;

    return this.table[group][key] ?? name;
  }

  province<T extends Name>(province: T): T {
    return this.find("provinces", areaNameKey(province), province) as T;
  }

  district<T extends Name>(province: Name, district: T): T {
    return this.find(
      "districts",
      areaNameKey(province, district),
      district,
    ) as T;
  }

  subdistrict<T extends Name>(
    province: Name,
    district: Name,
    subdistrict: T,
  ): T {
    return this.find(
      "subdistricts",
      areaNameKey(province, district, subdistrict),
      subdistrict,
    ) as T;
  }

  /**
   * A name joined from an area and the areas it lies in, smallest first
   * ("Subdistrict / District / Province"), as the area views name them.
   */
  path(name: string, separator = " / ") {
    const parts = name.split(separator);

    if (parts.length === 1) return this.province(name);
    if (parts.length === 2) {
      const [district, province] = parts;

      return [this.district(province, district), this.province(province)].join(
        separator,
      );
    }
    if (parts.length === 3) {
      const [subdistrict, district, province] = parts;

      return [
        this.subdistrict(province, district, subdistrict),
        this.district(province, district),
        this.province(province),
      ].join(separator);
    }

    return name;
  }

  /** Renames each row's area name fields, keeping every other field. */
  rows<
    T extends {
      provinceName?: Name;
      districtName?: Name;
      subdistrictName?: Name;
    },
  >(rows: T[]): T[] {
    if (this.language !== "th") return rows;

    return rows.map((row) => ({
      ...row,
      ...("provinceName" in row
        ? { provinceName: this.province(row.provinceName) }
        : {}),
      ...("districtName" in row
        ? { districtName: this.district(row.provinceName, row.districtName) }
        : {}),
      ...("subdistrictName" in row
        ? {
            subdistrictName: this.subdistrict(
              row.provinceName,
              row.districtName,
              row.subdistrictName,
            ),
          }
        : {}),
    }));
  }
}
