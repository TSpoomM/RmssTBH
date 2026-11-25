import type { SourceAreaVolumeModel } from "@/src/core/models/purchasing";
import type { SourceProvince } from "@/src/core/domain/areas/sources";
import type { LanguageMode } from "@/src/lib/navigation";
import type { GeoShapes } from "@/src/lib/geoShapes";
import type {
  SourceMapFocus,
  SourceMapMarker,
  SourceMapOutline,
} from "@/src/components/pages/purchase/sourceMap/renderer";
import type { SourceMapBadge, SourceMapContent, SourceMapCrumb } from "./frame";

import { isPartLevel, type Level, type PartRef, SourceMapData } from "./data";
import { pinPointOf } from "./bounds";

import { getThaiRegionForProvince } from "@/src/core/domain/areas/regions";
import {
  partKey,
  provinceKey,
  summarizeSourceAreas,
  type SourceAreaShare,
} from "@/src/core/domain/areas/sources";
import { getDictionary } from "@/src/i18n/dictionary";
import { integerFormatter } from "@/src/lib/formatters";

/*
 * What the source map shows for where it is: drilled in or not, the areas
 * coloured and zoomed to, the top pins, the borders and the way back up.
 * The panel (panel.tsx) keeps where the map is and changes it; this works
 * out the rest from that and `SourceMapData`.
 */

/** Where the map is: what is selected, drilled into and shown. */
export type SourceMapPlace = {
  // The selected province; null (or one gone from the data) shows the
  // whole country.
  selectedName: string | null;
  // The province the map is zoomed to; null is the whole country.
  focusName: string | null;
  // The region (by code) selected and zoomed to at the region level; null
  // selects the largest and shows the whole country.
  focusRegion: string | null;
  // The district or subdistrict pinned on the map.
  selectedPart: PartRef | null;
  // The region drilled into (double click): only its provinces show.
  regionScope: string | null;
  // The district drilled into (by its code on the map): the map zooms to
  // its subdistricts.
  focusDistrict: string | null;
  // Moves the camera again whenever it changes.
  cameraId: number;
  level: Level;
  // Whether each region's top province is pinned.
  showTopPins: boolean;
  shapes: Partial<GeoShapes>;
};

/**
 * How far the map is drilled in: 0 is the whole country,
 * 1 a region's provinces, 2 a province's districts, 3 a district's
 * subdistricts.
 */
export type DrillDepth = 0 | 1 | 2 | 3;

/** How far the map is drilled in; see `DrillDepth`. */
export const drillDepth = ({
  focusDistrict,
  level,
  regionScope,
  selectedName,
}: Pick<
  SourceMapPlace,
  "focusDistrict" | "level" | "regionScope" | "selectedName"
>): DrillDepth => {
  if (level === "subdistrict" && focusDistrict && selectedName) return 3;
  if (isPartLevel(level) && selectedName) return 2;
  if ((level === "province" || isPartLevel(level)) && regionScope) return 1;

  return 0;
};

/**
 * What the top pins mark, one level down from what the map shows: each
 * region's top province, each province's top district (a region's
 * provinces), each district's top subdistrict (a province's districts).
 * null where they would be too many: the whole country by province or
 * district, and subdistricts, which have nothing within.
 */
export const topPinLevel = (
  place: Pick<
    SourceMapPlace,
    "focusDistrict" | "level" | "regionScope" | "selectedName"
  >,
): "provinces" | "districts" | "subdistricts" | null => {
  const depth = drillDepth(place);

  if (place.level === "region") return "provinces";
  if (place.level === "province" && depth === 1) return "districts";
  if (place.level === "district" && depth === 2) return "subdistricts";

  return null;
};

// Districts written in capitals or with extra spaces are the same district.
export const nameKey = (name: string | null) =>
  name === null ? null : name.trim().toLowerCase().replace(/\s+/g, " ");

// The part with the most volume.
const largestOf = (parts: SourceAreaShare[]) =>
  parts.reduce<SourceAreaShare | undefined>(
    (best, part) =>
      !best || part.totalVolumeTon > best.totalVolumeTon ? part : best,
    undefined,
  );

type PointOf = (code: string | undefined) => [number, number] | null;

/** Where the badge's links go: back out to an area drilled into. */
export type SourceMapDrills = {
  toCountry: () => void;
  toRegion: (code: string) => void;
  toProvince: (name: string) => void;
};

/**
 * The derived view of the map at one place. `update` hands it the place,
 * data and language of a render; the rest read from them, and keep what is
 * costly to work out until those change.
 */
export class SourceMapView {
  private place!: SourceMapPlace;
  private language: LanguageMode = "th";
  private rows: SourceAreaVolumeModel[] = [];

  private scopeCache?: {
    rows: SourceAreaVolumeModel[];
    key: string;
    result: SourceAreaVolumeModel[];
  };
  private topMarkerCache?: { key: string; markers: SourceMapMarker[] };

  constructor(private readonly data: SourceMapData) {}

  update(input: {
    place: SourceMapPlace;
    language: LanguageMode;
    rows: SourceAreaVolumeModel[];
  }) {
    this.place = input.place;
    this.language = input.language;
    this.rows = input.rows;
  }

  depth() {
    return drillDepth(this.place);
  }

  // The selected province, or null for the whole country.
  selected() {
    return (
      this.data
        .provinces()
        .find((province) => province.name === this.place.selectedName) ?? null
    );
  }

  selectedRegion() {
    const regions = this.data.regions();

    return (
      regions.find((region) => region.code === this.place.focusRegion) ??
      regions[0]
    );
  }

  // The region (by code) a province of the data lies in.
  regionOf(name: string | null) {
    if (name === null) return null;
    const key = provinceKey(name);

    return (
      this.data
        .regions()
        .find((region) =>
          region.provinces.some(
            (province) =>
              province.name !== null && provinceKey(province.name) === key,
          ),
        )?.code ?? null
    );
  }

  // The region drilled into, with the names of its provinces.
  regionScope() {
    const region = this.data
      .regions()
      .find((item) => item.code === this.place.regionScope);

    if (!region) return undefined;
    const keys = new Set(
      region.provinces.flatMap((province) =>
        province.name === null ? [] : [provinceKey(province.name)],
      ),
    );

    return {
      region,
      names: new Set(
        this.data
          .provinces()
          .filter((province) => keys.has(provinceKey(province.name)))
          .map((province) => province.name),
      ),
    };
  }

  // The district drilled into: its name on the map, and the names the data
  // gives it (two spellings may be placed on the same district).
  drilledDistrict() {
    const { focusDistrict, selectedName, shapes } = this.place;

    if (this.depth() !== 3 || !focusDistrict || !selectedName) return null;
    const area = shapes.districts?.features.find(
      (feature) => feature.properties.name === focusDistrict,
    )?.properties;
    const placed = this.data
      .placement("district")
      ?.byProvince.get(selectedName);
    const province = this.data
      .provinces()
      .find((item) => item.name === selectedName);
    const dataNames = new Set(
      (province?.districts ?? []).flatMap((part) =>
        placed?.get(partKey(part))?.code === focusDistrict
          ? [nameKey(part.name)]
          : [],
      ),
    );

    return {
      code: focusDistrict,
      name: area ? (this.language === "th" ? area.th : area.en) : focusDistrict,
      dataNames,
    };
  }

  /**
   * The rows of the area drilled into (a region, a province or a district),
   * or every row when nothing is: the chart and the district's summary
   * show only these.
   */
  scopedRows() {
    const { rows } = this;
    const depth = this.depth();
    const { regionScope, selectedName } = this.place;
    const district = depth === 3 ? this.drilledDistrict() : null;
    const key = JSON.stringify([
      depth,
      regionScope,
      selectedName,
      district ? [...district.dataNames] : null,
    ]);

    if (this.scopeCache?.rows === rows && this.scopeCache.key === key) {
      return this.scopeCache.result;
    }
    let result = rows;

    if (depth === 1 && regionScope) {
      result = rows.filter(
        (row) =>
          (getThaiRegionForProvince(row.provinceName) ?? "unknown") ===
          regionScope,
      );
    } else if (depth >= 2 && selectedName) {
      const province = provinceKey(selectedName);

      result = rows.filter(
        (row) =>
          provinceKey(row.provinceName) === province &&
          (!district || district.dataNames.has(nameKey(row.districtName))),
      );
    }
    this.scopeCache = { rows, key, result };

    return result;
  }

  // The district drilled into, summed as if it were a province: its
  // volume, subdistricts and rubber types. Named after its province, so
  // its subdistricts are found on the map.
  districtSummary(): SourceProvince | null {
    const { selectedName } = this.place;

    if (this.depth() !== 3 || !selectedName) return null;
    const [summary] = summarizeSourceAreas(this.scopedRows());

    return summary ? { ...summary, name: selectedName } : null;
  }

  // What the map is narrowed to by drilling in, named for the status.
  scopeName() {
    const depth = this.depth();

    if (depth === 3) return this.drilledDistrict()?.name ?? null;
    if (depth === 2) {
      return this.data.names().province(this.place.selectedName) ?? null;
    }
    if (depth === 1) return this.regionScope()?.region.name ?? null;

    return null;
  }

  // What the map shows: the country by region or province, or by district
  // or subdistrict at those levels (by province while their shapes load),
  // with the pin and the areas to zoom to. Drilled in, only the areas
  // within the region, province or district drilled into are coloured.
  mapContent(selected: SourceProvince | null): SourceMapContent {
    const { cameraId, focusName, focusRegion, level, selectedPart } =
      this.place;
    const depth = this.depth();
    const places = this.data.places();
    const focusCode = focusName ? places?.places.get(focusName)?.code : null;
    const focus = (codes: string[] | null): SourceMapFocus => ({
      codes,
      id: cameraId,
    });

    if (level === "region") {
      const regionLayer = this.data.regionLayer();

      if (regionLayer) {
        return {
          outlines: [],
          layer: regionLayer.layer,
          regions: regionLayer.regions,
          // Pinned only once picked.
          selectedCode: focusRegion,
          focus: focus(focusRegion ? [focusRegion] : null),
          markers: this.topMarkers(),
        };
      }
    }
    const placement = isPartLevel(level) ? this.data.placement(level) : null;

    if (placement) {
      const pinned = selectedPart
        ? (placement.byProvince
            .get(selectedPart.province)
            ?.get(selectedPart.key) ?? null)
        : null;
      // Drilled in: a region's, a province's or a district's parts.
      const district = depth === 3 ? this.drilledDistrict() : null;
      const regionNames = depth === 1 ? this.regionScope()?.names : null;
      const scopeCodes = regionNames
        ? [...regionNames].flatMap((name) => {
            const code = places?.places.get(name)?.code;

            return code ? (placement.codesByProvince.get(code) ?? []) : [];
          })
        : district
          ? (placement.layer?.shapes.features ?? [])
              .filter(
                (feature) =>
                  (feature.properties as { district?: string }).district ===
                  district.code,
              )
              .map((feature) => feature.properties.name)
          : depth === 2 && focusCode
            ? (placement.codesByProvince.get(focusCode) ?? [])
            : null;
      const inScope = scopeCodes ? new Set(scopeCodes) : null;

      return {
        outlines: this.outlines(),
        layer: placement.layer,
        regions: inScope
          ? placement.regions.filter((region) => inScope.has(region.code))
          : placement.regions,
        selectedCode: pinned?.code ?? null,
        markers: this.topMarkers(),
        focus: focus(
          pinned
            ? [pinned.code]
            : scopeCodes?.length
              ? scopeCodes
              : focusCode
                ? (placement.codesByProvince.get(focusCode) ?? null)
                : null,
        ),
      };
    }

    // A drilled-in region: only its provinces, zoomed to.
    const scope = level === "province" ? this.regionScope() : undefined;
    const scopeCodes = scope
      ? new Set(
          [...(places?.places ?? [])]
            .filter(([name]) => scope.names.has(name))
            .map(([, area]) => area.code),
        )
      : null;

    return {
      outlines: this.outlines(),
      layer: places?.layer ?? null,
      regions: (places?.regions ?? []).filter(
        (region) => !scopeCodes || scopeCodes.has(region.code),
      ),
      selectedCode: selected
        ? (places?.places.get(selected.name)?.code ?? null)
        : null,
      focus: focus(
        focusCode ? [focusCode] : scopeCodes ? [...scopeCodes] : null,
      ),
      markers: this.topMarkers(),
    };
  }

  /**
   * The top pins (see `topPinLevel`): on each area's part with the most
   * volume, named with the area and the part's volume. Worked out once per
   * data, shapes, language and what the map is narrowed to.
   */
  private topMarkers(): SourceMapMarker[] {
    const pinLevel = this.place.showTopPins ? topPinLevel(this.place) : null;
    const shapes = pinLevel ? this.place.shapes[pinLevel] : undefined;

    if (!pinLevel || !shapes) return [];
    const key = JSON.stringify([
      pinLevel,
      this.place.regionScope,
      this.place.selectedName,
      this.language,
      this.data.total(),
      shapes.features.length,
    ]);

    if (this.topMarkerCache?.key === key) return this.topMarkerCache.markers;
    const pointOf: PointOf = (code) => {
      const feature = code
        ? shapes.features.find((entry) => entry.properties.name === code)
        : undefined;

      return feature ? pinPointOf(feature.geometry) : null;
    };
    const markers =
      pinLevel === "provinces"
        ? this.topProvinceMarkers(pointOf)
        : pinLevel === "districts"
          ? this.topDistrictMarkers(pointOf)
          : this.topSubdistrictMarkers(pointOf);

    this.topMarkerCache = { key, markers };

    return markers;
  }

  // One top pin: "#1 <area>" over "<part> · <volume>".
  private topMarker(
    key: string,
    point: [number, number] | null,
    area: string,
    part: string,
    volume: number,
  ): SourceMapMarker[] {
    if (!point) return [];
    const dictionary = getDictionary(this.language);

    return [
      {
        key,
        point,
        lines: [
          dictionary.pages.purchasing.mapTopOfRegion(area),
          `${part} · ${integerFormatter.format(volume)} ${dictionary.charts.tonUnit}`,
        ],
      },
    ];
  }

  // Each region's province with the most volume.
  private topProvinceMarkers(pointOf: PointOf) {
    const t = getDictionary(this.language).pages.purchasing;
    const places = this.data.places();
    const names = this.data.names();
    const provinceNames = new Map(
      this.data
        .provinces()
        .map((province) => [provinceKey(province.name), province.name]),
    );

    return this.data.regions().flatMap((region): SourceMapMarker[] => {
      const top = region.provinces[0];
      const name = top?.name ? provinceNames.get(provinceKey(top.name)) : null;

      if (!top || !name) return [];

      return this.topMarker(
        region.code,
        pointOf(places?.places.get(name)?.code),
        region.name,
        `${t.mapPinProvince} ${names.province(name) ?? name}`,
        top.totalVolumeTon,
      );
    });
  }

  // Each province of the region drilled into: its district with the most
  // volume.
  private topDistrictMarkers(pointOf: PointOf) {
    const t = getDictionary(this.language).pages.purchasing;
    const names = this.data.names();
    const scope = this.regionScope()?.names;
    const placement = this.data.placement("district");

    if (!scope || !placement) return [];

    return this.data
      .provinces()
      .filter((province) => scope.has(province.name))
      .flatMap((province): SourceMapMarker[] => {
        const top = largestOf(province.districts);

        if (!top?.name) return [];

        return this.topMarker(
          province.name,
          pointOf(
            placement.byProvince.get(province.name)?.get(partKey(top))?.code,
          ),
          `${t.mapPinProvince} ${names.province(province.name) ?? province.name}`,
          `${t.mapPinDistrict} ${names.district(province.name, top.name) ?? top.name}`,
          top.totalVolumeTon,
        );
      });
  }

  // Each district of the province drilled into: its subdistrict with the
  // most volume.
  private topSubdistrictMarkers(pointOf: PointOf) {
    const t = getDictionary(this.language).pages.purchasing;
    const names = this.data.names();
    const province = this.data
      .provinces()
      .find((item) => item.name === this.place.selectedName);
    const placed = province
      ? this.data.placement("subdistrict")?.byProvince.get(province.name)
      : undefined;

    if (!province || !placed) return [];
    const byDistrict = new Map<string, SourceAreaShare[]>();

    province.subdistricts.forEach((part) => {
      if (!part.district || !part.name) return;
      const district = nameKey(part.district) ?? "";

      byDistrict.set(district, [...(byDistrict.get(district) ?? []), part]);
    });

    return province.districts.flatMap((district): SourceMapMarker[] => {
      const top = district.name
        ? largestOf(byDistrict.get(nameKey(district.name) ?? "") ?? [])
        : undefined;

      if (!district.name || !top?.name) return [];

      return this.topMarker(
        `${province.name}|${district.name}`,
        pointOf(placed.get(partKey(top))?.code),
        `${t.mapPinDistrict} ${names.district(province.name, district.name) ?? district.name}`,
        `${t.mapPinSubdistrict} ${names.subdistrict(province.name, top.district ?? null, top.name) ?? top.name}`,
        top.totalVolumeTon,
      );
    });
  }

  // The way down to what the map shows, each step a link back to it: the
  // whole country, the region, the province and the district drilled into
  // (or the province or region selected), with the volume of the last.
  badge(drills: SourceMapDrills): SourceMapBadge | null {
    const { focusName, focusRegion, level, selectedPart } = this.place;
    const t = getDictionary(this.language).pages.purchasing;
    const names = this.data.names();
    const depth = this.depth();
    const regions = this.data.regions();
    const focused = this.data
      .provinces()
      .find((province) => province.name === focusName);
    const crumbs: SourceMapCrumb[] = [
      { label: t.mapCountry, onClick: drills.toCountry },
    ];
    let volume: number | null = null;

    if (depth === 0) {
      // Selected, not drilled into: a region, or a province.
      const region =
        level === "region"
          ? regions.find((item) => item.code === focusRegion)
          : undefined;

      if (region) {
        crumbs.push({ label: region.name });
        volume = region.totalVolumeTon;
      } else if (focused) {
        crumbs.push({ label: names.province(focused.name) ?? focused.name });
        volume = focused.totalVolumeTon;
      }
    } else {
      const regionCode = this.place.regionScope ?? this.regionOf(focusName);
      const region = regions.find((item) => item.code === regionCode);
      const district = depth === 3 ? this.drilledDistrict() : null;

      if (region) {
        crumbs.push({
          label: region.name,
          onClick:
            depth > 1 || focused
              ? () => drills.toRegion(region.code)
              : undefined,
        });
        volume = region.totalVolumeTon;
      }
      if (focused) {
        crumbs.push({
          label: names.province(focused.name) ?? focused.name,
          onClick:
            depth > 2 ? () => drills.toProvince(focused.name) : undefined,
        });
        volume = focused.totalVolumeTon;
      }
      if (district) {
        crumbs.push({ label: `${t.mapPinDistrict} ${district.name}` });
        volume = this.districtSummary()?.totalVolumeTon ?? 0;
      }
    }
    if (crumbs.length === 1) return null;
    const placement = isPartLevel(level) ? this.data.placement(level) : null;
    const pinnedArea = selectedPart
      ? placement?.byProvince.get(selectedPart.province)?.get(selectedPart.key)
      : undefined;
    const pinned = pinnedArea
      ? placement?.regions.find((region) => region.code === pinnedArea.code)
      : undefined;

    return {
      crumbs,
      pinnedName: pinned?.name,
      totalVolumeTon: pinned?.totalVolumeTon ?? volume ?? 0,
    };
  }

  // The borders over the areas. Drilled in, only the border of the area
  // drilled into (the region, province or district), bold. Otherwise those
  // of the larger areas the level's areas lie in: regions over provinces;
  // regions and provinces (named) over districts; and the districts too
  // (named) over subdistricts.
  private outlines(): SourceMapOutline[] {
    const { level, regionScope, shapes } = this.place;
    const depth = this.depth();
    const outlines: SourceMapOutline[] = [];
    const add = (
      key: "regions" | "provinces" | "districts",
      width: number,
      labelSize?: number,
      dashed?: boolean,
    ) => {
      const collection = shapes[key];

      if (collection) {
        outlines.push({ key, shapes: collection, width, labelSize, dashed });
      }
    };
    // One area's border, by its code among `key`'s shapes.
    const addScope = (
      key: "regions" | "provinces" | "districts",
      code: string | null | undefined,
    ) => {
      const collection = shapes[key];
      const features = collection?.features.filter(
        (feature) => feature.properties.name === code,
      );

      if (collection && features?.length) {
        outlines.push({
          key: `scope-${key}-${code}`,
          shapes: { ...collection, features },
          width: 4,
        });
      }
    };

    if (depth === 1) {
      addScope("regions", regionScope);

      return outlines;
    }
    if (depth === 2) {
      const places = this.data.places();

      addScope(
        "provinces",
        places?.places.get(this.place.focusName ?? "")?.code,
      );

      return outlines;
    }
    if (depth === 3) {
      addScope("districts", this.place.focusDistrict);

      return outlines;
    }

    // Each coarser border is thicker; the finest one under subdistricts is
    // dashed, so the three read apart.
    if (level === "region") return outlines;
    add("regions", 4.2);
    if (level === "district") add("provinces", 2.8, 13);
    if (level === "subdistrict") {
      add("provinces", 3, 14);
      add("districts", 1.8, 11, true);
    }

    return outlines;
  }
}
