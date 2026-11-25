import type { SourceAreaVolumeModel } from "@/src/core/models/purchasing";
import type { LanguageMode } from "@/src/lib/navigation";
import type {
  GeoArea,
  GeoPart,
  SourceAreaShare,
  SourceProvince,
  SourceRegion,
} from "@/src/core/domain/areas/sources";
import type { GeoLevel, GeoShapes } from "@/src/lib/geoShapes";
import type {
  SourceMapLayer,
  SourceMapRegion,
} from "@/src/components/pages/purchase/sourceMap/renderer";

import { AreaNamer, type AreaNameTable } from "@/src/core/domain/areas/names";
import {
  matchArea,
  partKey,
  placeParts,
  summarizeSourceAreas,
  summarizeSourceRegions,
} from "@/src/core/domain/areas/sources";

/** What the panel lists and maps. */
export type Level =
  | "region"
  | "province"
  | "district"
  | "subdistrict"
  | "material";

/** The levels the map can show below provinces. */
export type PartLevel = "district" | "subdistrict";

/** The levels listed as parts of a province (or of the whole country). */
export type ListLevel = Exclude<Level, "province" | "region">;

export const isPartLevel = (level: Level): level is PartLevel =>
  level === "district" || level === "subdistrict";

// The shapes each level needs: districts place subdistricts too.
// Every level finer than a region also loads the regions, to outline them.
export const neededShapes: Record<Level, GeoLevel[]> = {
  region: ["provinces", "regions"],
  province: ["provinces", "regions"],
  material: ["provinces", "regions"],
  district: ["provinces", "districts", "regions"],
  subdistrict: ["provinces", "districts", "subdistricts", "regions"],
};

/** A district or subdistrict of a province, by its `partKey`. */
export type PartRef = { province: string; key: string };

/** A district, subdistrict or rubber type, with the province it is in. */
export type PartEntry = { province: string | null; part: SourceAreaShare };

/** Every province's districts or subdistricts placed on the country map. */
export type PartPlacement = {
  layer: SourceMapLayer;
  regions: SourceMapRegion[];
  // Where each part of a province is, by province name and `partKey`.
  byProvince: Map<string, Map<string, GeoPart>>;
  // The largest part on each area, by its code.
  byCode: Map<string, PartRef>;
  // The codes of every area of each province, by province code.
  codesByProvince: Map<string, string[]>;
};

/** Where each province is on the map, and the province map's layer. */
export type ProvincePlaces = {
  shapes: GeoShapes["provinces"];
  places: Map<string, GeoArea>;
  regions: SourceMapRegion[];
  layer: SourceMapLayer;
};

/** The region map's layer and volumes. */
export type RegionLayer = {
  layer: SourceMapLayer;
  regions: SourceMapRegion[];
};

/** The pin's level words ("จ.", "อ.", "ต."), outermost first. */
export type PinLevelLabels = [string, string, string];

type RegionEntry = {
  area: GeoArea;
  name: string;
  path: string[];
  totalVolumeTon: number;
};

// Sums the volumes of the parts placed on the same area (two spellings of
// one subdistrict), named after the largest.
const toRegions = (entries: RegionEntry[]): SourceMapRegion[] => {
  const regions = new Map<string, SourceMapRegion>();

  entries.forEach(({ area, name, path, totalVolumeTon }) => {
    const region = regions.get(area.code);

    if (region) region.totalVolumeTon += totalVolumeTon;
    else
      regions.set(area.code, { code: area.code, name, path, totalVolumeTon });
  });

  return [...regions.values()];
};

const groupByProvince = (areas: GeoPart[]) => {
  const groups = new Map<string, GeoPart[]>();

  areas.forEach((area) => {
    const group = groups.get(area.province) ?? [];

    group.push(area);
    groups.set(area.province, group);
  });

  return groups;
};

// Every district, subdistrict or rubber type of the country, largest first.
const countryParts = (
  provinces: SourceProvince[],
  level: ListLevel,
): PartEntry[] => {
  let entries: PartEntry[];

  if (level === "material") {
    const totals = new Map<string | null, number>();

    provinces.forEach((province) =>
      province.materials.forEach((part) =>
        totals.set(
          part.name,
          (totals.get(part.name) ?? 0) + part.totalVolumeTon,
        ),
      ),
    );
    entries = [...totals].map(([name, totalVolumeTon]) => ({
      province: null,
      part: { name, totalVolumeTon },
    }));
  } else {
    entries = provinces.flatMap((province) =>
      (level === "district" ? province.districts : province.subdistricts).map(
        (part) => ({ province: province.name, part }),
      ),
    );
  }

  return entries.sort(
    (first, second) => second.part.totalVolumeTon - first.part.totalVolumeTon,
  );
};

/**
 * Remembers the last result of `compute` for the inputs it was given, so the
 * map keeps the same arrays (and does not redraw) while nothing it shows has
 * changed. Inputs compare by identity.
 */
const memo = <Inputs extends unknown[], Result>(
  compute: (...inputs: Inputs) => Result,
) => {
  let last: { inputs: Inputs; result: Result } | undefined;

  return (...inputs: Inputs) => {
    if (
      !last ||
      inputs.length !== last.inputs.length ||
      inputs.some((input, index) => input !== last?.inputs[index])
    ) {
      last = { inputs, result: compute(...inputs) };
    }

    return last.result;
  };
};

/**
 * Everything the source map panel derives from its rows and the shapes
 * loaded so far: provinces and regions summed from the rows, where each
 * province, district and subdistrict lies on the map, and the whole-country
 * lists. Each result is worked out once per input.
 */
export class SourceMapData {
  private rows: SourceAreaVolumeModel[] = [];
  private areaNames: AreaNameTable | null = null;
  private language: LanguageMode = "th";
  private shapes: Partial<GeoShapes> = {};
  private pinLabels: PinLevelLabels = ["", "", ""];
  private unknownName = "";

  /** Takes the panel's current inputs; unchanged ones keep their results. */
  update(input: {
    rows: SourceAreaVolumeModel[];
    areaNames: AreaNameTable;
    language: LanguageMode;
    shapes: Partial<GeoShapes>;
    pinLabels: PinLevelLabels;
    unknownName: string;
  }) {
    this.rows = input.rows;
    this.areaNames = input.areaNames;
    this.language = input.language;
    this.shapes = input.shapes;
    if (input.pinLabels.join() !== this.pinLabels.join())
      this.pinLabels = input.pinLabels;
    this.unknownName = input.unknownName;
  }

  private provincesOf = memo(summarizeSourceAreas);

  /** Every province, largest first. */
  provinces() {
    return this.provincesOf(this.rows);
  }

  /** The volume of every province together. */
  total() {
    return this.provinces().reduce(
      (sum, province) => sum + province.totalVolumeTon,
      0,
    );
  }

  private namerOf = memo(
    (table: AreaNameTable | null, language: LanguageMode) =>
      new AreaNamer(table, language),
  );

  /**
   * Names areas in the page language. The data keeps the English names,
   * which group and place areas; only what is shown is renamed.
   */
  names() {
    return this.namerOf(this.areaNames, this.language);
  }

  private regionsOf = memo(summarizeSourceRegions);

  /** The regions, summed from their provinces, largest first. */
  regions(): SourceRegion[] {
    return this.regionsOf(this.rows, this.language);
  }

  // The pin's lines for a province, district and subdistrict, each named by
  // its level ("จ. Surat Thani").
  private labelPath(names: (string | null)[]) {
    return names.map(
      (name, index) => `${this.pinLabels[index]} ${name ?? this.unknownName}`,
    );
  }

  private regionLayerOf = memo(
    (
      regions: SourceRegion[],
      shapes: GeoShapes["regions"] | undefined,
    ): RegionLayer | null =>
      shapes
        ? {
            layer: { key: "regions", shapes },
            regions: regions.map(({ code, name, totalVolumeTon }) => ({
              code,
              name,
              path: [name],
              totalVolumeTon,
            })),
          }
        : null,
  );

  /** The region map, once its shapes have loaded. */
  regionLayer() {
    return this.regionLayerOf(this.regions(), this.shapes.regions);
  }

  private allPartLists: Record<
    ListLevel,
    (provinces: SourceProvince[]) => PartEntry[]
  > = {
    district: memo((provinces) => countryParts(provinces, "district")),
    subdistrict: memo((provinces) => countryParts(provinces, "subdistrict")),
    material: memo((provinces) => countryParts(provinces, "material")),
  };

  /**
   * Every district, subdistrict or rubber type in the country, largest
   * first; rubber types are summed over the provinces.
   */
  allPartsAt(level: ListLevel) {
    return this.allPartLists[level](this.provinces());
  }

  private placesOf = memo(
    (
      provinces: SourceProvince[],
      shapes: GeoShapes["provinces"] | undefined,
      names: AreaNamer,
      // Only a key of the result: the labels are read through `labelPath`.
      _pinLabels: PinLevelLabels,
    ): ProvincePlaces | null => {
      if (!shapes) return null;
      const areas = shapes.features.map((feature) => feature.properties);
      const places = new Map<string, GeoArea>();

      provinces.forEach((province) => {
        const area = matchArea(areas, province.local, province.name);

        if (area) places.set(province.name, area);
      });

      return {
        shapes,
        places,
        regions: toRegions(
          provinces.flatMap((province) => {
            const area = places.get(province.name);
            const name = names.province(province.name);

            return area
              ? [{ ...province, area, name, path: this.labelPath([name]) }]
              : [];
          }),
        ),
        layer: { key: "provinces", shapes },
      };
    },
  );

  /**
   * Where each province is on the map, by its name in the data, and the
   * province map's layer and areas; null until the shapes load.
   */
  places() {
    return this.placesOf(
      this.provinces(),
      this.shapes.provinces,
      this.names(),
      this.pinLabels,
    );
  }

  private placementOf = (level: PartLevel) =>
    memo(
      (
        provinces: SourceProvince[],
        places: ProvincePlaces | null,
        districts: GeoShapes["districts"] | undefined,
        layerShapes: GeoShapes["districts"] | undefined,
        names: AreaNamer,
      ): PartPlacement | null => {
        if (!places || !districts || !layerShapes) return null;
        const districtsByProvince = groupByProvince(
          districts.features.map((feature) => feature.properties),
        );
        const layerByProvince =
          level === "district"
            ? districtsByProvince
            : groupByProvince(
                layerShapes.features.map((feature) => feature.properties),
              );
        const byProvince = new Map<string, Map<string, GeoPart>>();
        const byCode = new Map<string, PartRef>();
        const entries: RegionEntry[] = [];

        provinces.forEach((province) => {
          const code = places.places.get(province.name)?.code;

          if (!code) return;
          const parts =
            level === "district" ? province.districts : province.subdistricts;
          const placed = placeParts(parts, level, {
            districts: districtsByProvince.get(code) ?? [],
            subdistricts:
              level === "subdistrict" ? (layerByProvince.get(code) ?? []) : [],
          });

          byProvince.set(province.name, placed);
          // Largest first, so each area is named after its largest part.
          parts.forEach((part) => {
            const key = partKey(part);
            const area = placed.get(key);

            if (!area || part.name === null) return;
            const districtName = names.district(
              province.name,
              level === "district" ? part.name : part.district,
            );
            const name =
              level === "district"
                ? districtName
                : names.subdistrict(province.name, part.district, part.name);
            const provinceName = names.province(province.name);

            entries.push({
              area,
              name: name ?? part.name,
              // Province, district and subdistrict, one line each on the pin.
              path: this.labelPath(
                level === "district"
                  ? [provinceName, name ?? part.name]
                  : [provinceName, districtName ?? null, name ?? part.name],
              ),
              totalVolumeTon: part.totalVolumeTon,
            });
            if (!byCode.has(area.code)) {
              byCode.set(area.code, { province: province.name, key });
            }
          });
        });

        return {
          layer: { key: level, shapes: layerShapes },
          regions: toRegions(entries),
          byProvince,
          byCode,
          codesByProvince: new Map(
            [...layerByProvince].map(([code, areas]) => [
              code,
              areas.map((area) => area.code),
            ]),
          ),
        };
      },
    );
  private placements = {
    district: this.placementOf("district"),
    subdistrict: this.placementOf("subdistrict"),
  };

  /**
   * Every province's districts or subdistricts placed on the map, within
   * that province; null until the shapes load.
   */
  placement(level: PartLevel) {
    const { districts, subdistricts } = this.shapes;

    return this.placements[level](
      this.provinces(),
      this.places(),
      districts,
      level === "district" ? districts : subdistricts,
      this.names(),
    );
  }
}
