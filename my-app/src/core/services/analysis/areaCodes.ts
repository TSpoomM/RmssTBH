import type { AreaNameTable } from "@/src/core/domain/areas/names";
import type { GeoArea, GeoPart } from "@/src/core/domain/areas/sources";

import { readFile } from "node:fs/promises";
import path from "node:path";

import { AreaNamer } from "@/src/core/domain/areas/names";
import { isThaiRegionId } from "@/src/core/domain/areas/regions";
import { matchArea } from "@/src/core/domain/areas/sources";

// The provinces and districts on the source map (public/geo, built by
// `yarn geo:build`): their codes and names only, read once per server.
type MapAreas = { provinces: GeoArea[]; districts: GeoPart[] };

let mapAreas: Promise<MapAreas> | undefined;

const readAreas = async <Area>(level: string) => {
  const file = path.join(process.cwd(), "public", "geo", `${level}.json`);
  const collection = JSON.parse(await readFile(file, "utf8")) as {
    features: { properties: Area }[];
  };

  return collection.features.map((feature) => feature.properties);
};

const loadMapAreas = () =>
  (mapAreas ??= Promise.all([
    readAreas<GeoArea>("provinces"),
    readAreas<GeoPart>("districts"),
  ])
    .then(([provinces, districts]) => ({ provinces, districts }))
    .catch((error: unknown) => {
      mapAreas = undefined;
      throw error;
    }));

/**
 * Finds the area on the source map that a row of data names, by the area's
 * English name and its Thai name from the data, as the source map itself
 * places them. Areas it cannot place get no code and stay off the map.
 */
export class AreaCoder {
  private readonly provinceCodes = new Map<string, string | undefined>();

  private constructor(
    private readonly areas: MapAreas,
    private readonly thai: AreaNamer,
  ) {}

  static async create(names: AreaNameTable | null) {
    return new AreaCoder(await loadMapAreas(), new AreaNamer(names, "th"));
  }

  /** A region's code is its id. */
  region(region: string | null | undefined) {
    return region && isThaiRegionId(region) ? region : undefined;
  }

  province(province: string | null | undefined) {
    if (!province) return undefined;
    if (!this.provinceCodes.has(province)) {
      this.provinceCodes.set(
        province,
        matchArea(this.areas.provinces, this.thai.province(province), province)
          ?.code,
      );
    }

    return this.provinceCodes.get(province);
  }

  district(
    province: string | null | undefined,
    district: string | null | undefined,
  ) {
    const provinceCode = this.province(province);

    if (!provinceCode || !district) return undefined;

    return matchArea(
      this.areas.districts.filter((area) => area.province === provinceCode),
      this.thai.district(province, district),
      district,
    )?.code;
  }

  /** An area named as a path, smallest first: "District / Province". */
  path(name: string) {
    const parts = name.split(" / ");

    return parts.length === 2
      ? this.district(parts[1], parts[0])
      : this.province(parts[0]);
  }
}
