import type { GeoCollection } from "@/src/lib/geoShapes";

/** An area on the map with data, by its code on the map. */
export type SourceMapRegion = {
  code: string;
  name: string;
  /** The pin label's lines, outermost first (province, district, ...). */
  path?: string[];
  totalVolumeTon: number;
};

/**
 * The shapes on the map: every region, province, district or subdistrict of
 * the country. A new `key` draws a new map.
 */
export type SourceMapLayer = {
  key: string;
  shapes: GeoCollection;
};

/**
 * The borders of the larger areas the shown ones lie in (regions, provinces,
 * districts), drawn over them so a district can be told by its province.
 * `labelSize` names each area at its middle.
 */
export type SourceMapOutline = {
  key: string;
  shapes: GeoCollection;
  width: number;
  labelSize?: number;
  /** Drawn dashed, to tell the finest border from the coarser ones. */
  dashed?: boolean;
};

/**
 * A labelled pin that stays on the map whatever is selected: the province
 * with the most volume in each region. `lines` are its label, top first.
 */
export type SourceMapMarker = {
  key: string;
  point: [number, number];
  lines: string[];
};

/** The map under the areas: a pale street map, or satellite imagery. */
export type SourceMapBasemap = "light" | "satellite";

/**
 * A request to move the camera to some areas (one area, or a province's
 * districts); null is the whole country. A new `id` repeats it.
 */
export type SourceMapFocus = { codes: string[] | null; id: number };
