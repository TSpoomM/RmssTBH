import type { Map as MapLibreMap } from "maplibre-gl";
import type { Bounds } from "./bounds";

import { middle, unionBounds } from "./bounds";

// How wide the map shows, in metres: when the page opens, around the area
// with the most volume; and around an area (or a province's areas) picked,
// whatever its level. A picked area shows at least `pickedWidth` across, and
// a larger one (a province, a region) is zoomed out to fit, but never past
// `pickedMaxWidth`, so every level zooms in about as far.
export const openingWidth = 275_000;
export const pickedWidth = 250_000;
export const pickedMaxWidth = 700_000;
// Several areas together (a province's districts, a district's
// subdistricts) are zoomed to fit, down to this width.
export const groupMinWidth = 35_000;

// The zoom at which the map's width spans `metres` at `latitude`
// (maplibre's world is 512 pixels wide at zoom 0).
const zoomForWidth = (map: MapLibreMap, metres: number, latitude: number) => {
  const pixels = map.getContainer().clientWidth || 800;
  const earth = 40_075_016.686 * Math.cos((latitude * Math.PI) / 180);

  return Math.log2((earth * pixels) / (512 * metres));
};

// How wide the bounds are on the ground, along their wider side, in metres.
const widthOf = ([west, south, east, north]: Bounds) => {
  const latitude = ((south + north) / 2) * (Math.PI / 180);
  const metresPerDegree = 111_320;

  return Math.max(
    (east - west) * metresPerDegree * Math.cos(latitude),
    (north - south) * metresPerDegree,
  );
};

/**
 * Moves the camera:
 * - one area: its pin's tip in the middle of the map (the pin's card stands
 *   in the top half above it);
 * - several areas: their middle;
 * - none: the whole country, or `openingWidth` across around `opening`
 *   (the area with the most volume) when the page first opens.
 * Picked areas show between `pickedWidth` and `pickedMaxWidth` across.
 */
export const moveCamera = (
  map: MapLibreMap,
  {
    codes,
    bounds,
    pins,
    opening,
    animate,
  }: {
    codes: string[];
    // Every area's bounds and pin point on the map, by code.
    bounds: Map<string, Bounds>;
    pins: Map<string, [number, number]>;
    // Where the map opens, or null for the whole country.
    opening: [number, number] | null;
    animate: boolean;
  },
) => {
  const all = [...bounds.values()];

  if (all.length === 0) return;
  const duration = animate ? 900 : 0;
  const noPadding = { top: 0, bottom: 0, left: 0, right: 0 };
  const shown = codes.filter((code) => bounds.has(code));

  if (shown.length > 0) {
    const target = unionBounds(shown.map((code) => bounds.get(code) as Bounds));
    const center =
      (shown.length === 1 ? pins.get(shown[0]) : undefined) ?? middle(target);
    // A little margin around the areas, within the picked range; a group
    // of areas (what the map drilled into) fits snugly.
    const width = Math.min(
      Math.max(
        widthOf(target) * 1.15,
        shown.length > 1 ? groupMinWidth : pickedWidth,
      ),
      pickedMaxWidth,
    );

    map.easeTo({
      center,
      zoom: zoomForWidth(map, width, center[1]),
      padding: noPadding,
      duration,
    });

    return;
  }
  if (opening) {
    map.easeTo({
      center: opening,
      zoom: zoomForWidth(map, openingWidth, opening[1]),
      padding: noPadding,
      duration,
    });

    return;
  }
  map.fitBounds(unionBounds(all), { padding: 24, duration });
};
