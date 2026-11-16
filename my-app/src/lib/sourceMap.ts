import type { SourceAreaVolumeModel } from "@/src/core/models/dashboard/provinceMaterialVolume.model";

import {
  getThaiRegionForProvince,
  thaiRegionLabel,
} from "@/src/lib/thaiRegions";

/**
 * Matches a province name in the data to one on the map. The two spell some
 * names apart ("Buriram" and "Buri Ram", "Phang Nga" and "Phangnga"), and the
 * data writes some in capitals ("SURAT THANI"), so only the letters count.
 */
export const provinceKey = (name: string) =>
  name.toLowerCase().replace(/[^a-z]/g, "");

// Districts and subdistricts written in capitals are the same place too.
const areaKey = (name: string | null) =>
  name === null ? null : name.trim().toLowerCase().replace(/\s+/g, " ");

/** One district, subdistrict or rubber type of a province; null is unknown. */
export type SourceAreaShare = {
  name: string | null;
  /** The district a subdistrict is in. */
  district?: string | null;
  /** The Thai names of the area and its district, which place it on the map. */
  local?: string | null;
  districtLocal?: string | null;
  totalVolumeTon: number;
};

export type SourceProvince = {
  name: string;
  /** The Thai name, which places the province on the map. */
  local: string | null;
  totalVolumeTon: number;
  districts: SourceAreaShare[];
  subdistricts: SourceAreaShare[];
  materials: SourceAreaShare[];
};

/** Sums volumes by key and names each group after its largest spelling. */
class Spellings {
  private volumes = new Map<string, number>();

  add(name: string, volume: number) {
    this.volumes.set(name, (this.volumes.get(name) ?? 0) + volume);
  }

  get name() {
    return [...this.volumes].sort(
      (first, second) => second[1] - first[1],
    )[0][0];
  }
}

// The spellings of each of a group's names (its name, its Thai name, ...).
class GroupSpellings {
  private names = new Map<string, Spellings>();

  add(field: string, name: string | null | undefined, volume: number) {
    if (name === null || name === undefined) return;
    const spellings = this.names.get(field) ?? new Spellings();

    spellings.add(name, volume);
    this.names.set(field, spellings);
  }

  get(field: string) {
    return this.names.get(field)?.name ?? null;
  }
}

const byVolume = (first: SourceAreaShare, second: SourceAreaShare) =>
  second.totalVolumeTon - first.totalVolumeTon;

type Column = (row: SourceAreaVolumeModel) => string | null;

type AreaColumns = {
  name: Column;
  local?: Column;
  district?: Column;
  districtLocal?: Column;
};

// Groups `rows` by name (and district), keeping the parts with a positive
// volume, largest first, each with its Thai names where the columns give one.
const sumBy = (rows: SourceAreaVolumeModel[], columns: AreaColumns) => {
  const parts = new Map<string, { names: GroupSpellings; volume: number }>();

  rows.forEach((row) => {
    const name = columns.name(row);
    const district = columns.district?.(row) ?? null;
    const id = JSON.stringify([areaKey(name), areaKey(district)]);
    const part = parts.get(id) ?? { names: new GroupSpellings(), volume: 0 };
    const volume = row.totalVolumeTon;

    part.names.add("name", name, volume);
    part.names.add("district", district, volume);
    part.names.add("local", columns.local?.(row), volume);
    part.names.add("districtLocal", columns.districtLocal?.(row), volume);
    part.volume += volume;
    parts.set(id, part);
  });

  return [...parts.values()]
    .filter((part) => part.volume > 0)
    .map(
      ({ names, volume }): SourceAreaShare => ({
        name: names.get("name"),
        ...(columns.district ? { district: names.get("district") } : {}),
        ...(columns.local ? { local: names.get("local") } : {}),
        ...(columns.districtLocal
          ? { districtLocal: names.get("districtLocal") }
          : {}),
        totalVolumeTon: volume,
      }),
    )
    .sort(byVolume);
};

/**
 * Each province's volume with its districts, subdistricts and rubber types,
 * largest province first. Spellings of the same province are one province.
 * Provinces without a positive volume are left out.
 */
export const summarizeSourceAreas = (
  rows: SourceAreaVolumeModel[],
): SourceProvince[] => {
  const byProvince = new Map<
    string,
    { names: GroupSpellings; rows: SourceAreaVolumeModel[] }
  >();

  rows.forEach((row) => {
    const key = provinceKey(row.provinceName);
    const province = byProvince.get(key) ?? {
      names: new GroupSpellings(),
      rows: [],
    };

    province.names.add("name", row.provinceName, row.totalVolumeTon);
    province.names.add("local", row.provinceNameLocal, row.totalVolumeTon);
    province.rows.push(row);
    byProvince.set(key, province);
  });

  return [...byProvince.values()]
    .map(({ names, rows: provinceRows }) => ({
      name: names.get("name") ?? "-",
      local: names.get("local"),
      totalVolumeTon: provinceRows.reduce(
        (sum, row) => sum + row.totalVolumeTon,
        0,
      ),
      districts: sumBy(provinceRows, {
        name: (row) => row.districtName,
        local: (row) => row.districtNameLocal,
      }),
      subdistricts: sumBy(provinceRows, {
        name: (row) => row.subdistrictName,
        local: (row) => row.subdistrictNameLocal,
        district: (row) => row.districtName,
        districtLocal: (row) => row.districtNameLocal,
      }),
      materials: sumBy(provinceRows, {
        name: (row) => row.materialDescription,
      }),
    }))
    .filter((province) => province.totalVolumeTon > 0)
    .sort((first, second) => second.totalVolumeTon - first.totalVolumeTon);
};

/** One bar segment of the source chart: an area's volume of one rubber type. */
export type SourceChartRow = {
  category: string;
  materialDescription: string;
  totalVolumeTon: number;
};

/**
 * The volume of each province, district ("District — Province") or
 * subdistrict ("Subdistrict — District — Province") by rubber type, for the
 * stacked bar chart. Rows without a name at that level are left out.
 * Spellings of the same place are one place, named as the rest of the page
 * names it: a province after its larger spelling across the whole province,
 * a district across the whole district.
 */
export const sourceChartRows = (
  rows: SourceAreaVolumeModel[],
  level: "province" | "district" | "subdistrict",
): SourceChartRow[] => {
  // Outermost first: province, district, subdistrict.
  const columns = (
    [
      (row) => row.provinceName,
      (row) => row.districtName,
      (row) => row.subdistrictName,
    ] satisfies Column[]
  ).slice(0, { province: 1, district: 2, subdistrict: 3 }[level]);
  // Each place's key is its own name and those of the places it is in.
  const keysOf = (row: SourceAreaVolumeModel) => {
    const keys: string[] = [];
    const parts: (string | null)[] = [];

    for (const [index, column] of columns.entries()) {
      const name = column(row);

      if (name === null) break;
      parts.push(index === 0 ? provinceKey(name) : areaKey(name));
      keys.push(JSON.stringify(parts));
    }

    return keys;
  };
  const spellings = new Map<string, Spellings>();

  rows.forEach((row) =>
    keysOf(row).forEach((key, index) => {
      const found = spellings.get(key) ?? new Spellings();

      found.add(columns[index](row) as string, row.totalVolumeTon);
      spellings.set(key, found);
    }),
  );

  return rows.flatMap((row) => {
    const keys = keysOf(row);

    if (keys.length < columns.length) return [];

    return [
      {
        category: keys
          .map((key) => (spellings.get(key) as Spellings).name)
          .reverse()
          .join(" — "),
        materialDescription: row.materialDescription,
        totalVolumeTon: row.totalVolumeTon,
      },
    ];
  });
};

/** A province, district or subdistrict on the map. */
export type GeoArea = {
  code: string;
  th: string;
  en: string;
};

/** A district or subdistrict on the map. */
export type GeoPart = GeoArea & {
  /** The province it is in. */
  province: string;
  /** The district a subdistrict is in. */
  district?: string;
};

/** One province's districts and, when needed, its subdistricts. */
export type ProvinceParts = { districts: GeoPart[]; subdistricts: GeoPart[] };

/**
 * Compares Thai names without spaces or the words for province, district
 * and subdistrict, which one side may write and the other leave out.
 */
export const thaiKey = (name: string) =>
  name
    .normalize("NFC")
    .replace(/\s+/g, "")
    .replace(/^(จังหวัด|จ\.|กิ่งอำเภอ|อำเภอ|อ\.|เขต|ตำบล|ต\.|แขวง)/, "");

// Whether one name becomes the other with at most `limit` letters added,
// removed or changed.
const editsWithin = (first: string, second: string, limit: number) => {
  if (Math.abs(first.length - second.length) > limit) return false;
  let previous = Array.from({ length: second.length + 1 }, (_, index) => index);

  for (let row = 1; row <= first.length; row += 1) {
    const current = [row];

    for (let column = 1; column <= second.length; column += 1) {
      current[column] = Math.min(
        previous[column] + 1,
        current[column - 1] + 1,
        previous[column - 1] + (first[row - 1] === second[column - 1] ? 0 : 1),
      );
    }
    previous = current;
  }

  return previous[second.length] <= limit;
};

// The ways a Thai name may match, strictest first.
const matchers: ((name: string, area: string) => boolean)[] = [
  (name, area) => name === area,
  // "เมืองบึงกาฬ" in the data is "บึงกาฬ" on the map.
  (name, area) => name.replace(/^เมือง/, "") === area.replace(/^เมือง/, ""),
  // The map cuts a few long names short ("เมืองสุราษฎร์ธาน").
  (name, area) =>
    Math.min(name.length, area.length) >= 4 &&
    Math.abs(name.length - area.length) <= 2 &&
    (name.startsWith(area) || area.startsWith(name)),
  // One letter apart: "กรงปินัง" and "กรงปีนัง", "ป่าพะยอม" and "ป่าพยอม".
  (name, area) =>
    Math.min(name.length, area.length) >= 4 && editsWithin(name, area, 1),
];

/**
 * The area among `areas` (the provinces, or one province's districts or one
 * district's subdistricts) named `local` in Thai, or else `name` in English.
 * Each way of matching is tried in turn, strictest first, and only a single
 * match counts, so a near miss never picks between two places.
 */
export const matchArea = <Area extends GeoArea>(
  areas: Area[],
  local: string | null | undefined,
  name?: string | null,
): Area | undefined => {
  if (local) {
    const key = thaiKey(local);

    for (const matches of matchers) {
      const found = areas.filter((area) => matches(key, thaiKey(area.th)));

      if (found.length === 1) return found[0];
      if (found.length > 1) return undefined;
    }
  }
  if (!name) return undefined;
  const key = provinceKey(name);
  const found = areas.filter((area) => provinceKey(area.en) === key);

  return found.length === 1 ? found[0] : undefined;
};

/** Tells the parts of a province apart: a subdistrict by its district too. */
export const partKey = (part: SourceAreaShare) =>
  JSON.stringify([part.district ?? null, part.name]);

/**
 * Where each district or subdistrict of a province is on the map, by
 * `partKey`, among that province's own areas. A subdistrict is looked for
 * in its own district first, then anywhere in the province. Parts not found
 * are left out.
 */
export const placeParts = (
  parts: SourceAreaShare[],
  level: "district" | "subdistrict",
  { districts, subdistricts }: ProvinceParts,
) => {
  const placed = new Map<string, GeoPart>();

  parts.forEach((part) => {
    if (part.name === null) return;
    let found: GeoPart | undefined;

    if (level === "district") {
      found = matchArea(districts, part.local, part.name);
    } else {
      const district = matchArea(districts, part.districtLocal, part.district);

      found =
        (district &&
          matchArea(
            subdistricts.filter((area) => area.district === district.code),
            part.local,
            part.name,
          )) ||
        matchArea(subdistricts, part.local, part.name);
    }
    if (found) placed.set(partKey(part), found);
  });

  return placed;
};

/** A region (ภาค): its provinces and rubber types, largest first. */
export type SourceRegion = {
  /** The region's id, which is also its code on the map. */
  code: string;
  name: string;
  totalVolumeTon: number;
  provinces: SourceAreaShare[];
  materials: SourceAreaShare[];
};

/** The region of a row's province, by the region filter's grouping. */
const regionCodeOf = (row: SourceAreaVolumeModel) =>
  getThaiRegionForProvince(row.provinceName) ?? "unknown";

/**
 * Every region's volume, summed from its provinces' lines, largest first;
 * provinces outside the region list are one "unknown" region, so the regions
 * add up to every province.
 */
export const summarizeSourceRegions = (
  rows: SourceAreaVolumeModel[],
  language: "th" | "en",
): SourceRegion[] => {
  const byRegion = new Map<string, SourceAreaVolumeModel[]>();

  rows.forEach((row) => {
    const code = regionCodeOf(row);

    byRegion.set(code, [...(byRegion.get(code) ?? []), row]);
  });

  return [...byRegion]
    .map(([code, regionRows]) => ({
      code,
      name: thaiRegionLabel(code, language),
      totalVolumeTon: regionRows.reduce(
        (sum, row) => sum + row.totalVolumeTon,
        0,
      ),
      provinces: sumBy(regionRows, {
        name: (row) => row.provinceName,
        local: (row) => row.provinceNameLocal,
      }),
      materials: sumBy(regionRows, {
        name: (row) => row.materialDescription,
      }),
    }))
    .filter((region) => region.totalVolumeTon > 0)
    .sort((first, second) => second.totalVolumeTon - first.totalVolumeTon);
};

/** Each region's volume by rubber type, for the stacked bar chart. */
export const sourceRegionChartRows = (
  rows: SourceAreaVolumeModel[],
  language: "th" | "en",
): SourceChartRow[] =>
  rows.map((row) => ({
    category: thaiRegionLabel(regionCodeOf(row), language),
    materialDescription: row.materialDescription,
    totalVolumeTon: row.totalVolumeTon,
  }));
