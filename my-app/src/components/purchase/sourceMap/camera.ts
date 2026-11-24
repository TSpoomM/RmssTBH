import type { Map as MapLibreMap } from "maplibre-gl";
import type { Bounds } from "./bounds";

import { middle, unionBounds } from "./bounds";

// How wide the map shows, in metres: when the page opens, around the area
// with the most volume; and around an area (or a province's areas) picked,
// by its own size. A picked area shows `pickedRoom` times its width across,
// so its neighbours and the pin's card show around it: a subdistrict zooms
// in close, a province or region further out; never under `pickedMinWidth`
// or past `pickedMaxWidth`.
export const openingWidth = 275_000;
export const pickedRoom = 2;
export const pickedMinWidth = 20_000;
export const pickedMaxWidth = 700_000;
// A group (a whole region drilled into) may need to show further out.
export const groupMaxWidth = 1_600_000;
// Several areas together (a province's districts, a district's
// subdistricts) are zoomed to fit, down to this width.
export const groupMinWidth = 35_000;

/** Room kept around the whole country, in pixels. */
export type CountryPadding = {
  top: number;
  bottom: number;
  left: number;
  right: number;
};

// Room at the top for the pins' cards over the northern provinces.
const defaultCountryPadding: CountryPadding = {
  top: 64,
  bottom: 20,
  left: 24,
  right: 24,
};

// The zoom at which the map's width spans `metres` at `latitude`
// (maplibre's world is 512 pixels wide at zoom 0).
const zoomForWidth = (map: MapLibreMap, metres: number, latitude: number) => {
  const pixels = map.getContainer().clientWidth || 800;
  const earth = 40_075_016.686 * Math.cos((latitude * Math.PI) / 180);

  return Math.log2((earth * pixels) / (512 * metres));
};

// How wide the map must be on the ground (metres) to show the bounds, by
// their width and by their height on a map of this shape: a tall province
// on a wide map needs more width than its own.
const widthToShow = (map: MapLibreMap, [west, south, east, north]: Bounds) => {
  const latitude = ((south + north) / 2) * (Math.PI / 180);
  const metresPerDegree = 111_320;
  const container = map.getContainer();
  const shape =
    (container.clientWidth || 800) / Math.max(container.clientHeight || 600, 1);

  return Math.max(
    (east - west) * metresPerDegree * Math.cos(latitude),
    (north - south) * metresPerDegree * shape,
  );
};

/**
 * Moves the camera:
 * - one area: its pin's tip in the middle of the map (the pin's card stands
 *   in the top half above it);
 * - several areas: their middle;
 * - none: the whole country, or `openingWidth` across around `opening`
 *   (the area with the most volume) when the page first opens.
 * One picked area shows `pickedRoom` times its width; several fit snugly.
 */
export const moveCamera = (
  map: MapLibreMap,
  {
    codes,
    bounds,
    pins,
    opening,
    animate,
    countryPadding = defaultCountryPadding,
  }: {
    codes: string[];
    // Every area's bounds and pin point on the map, by code.
    bounds: Map<string, Bounds>;
    pins: Map<string, [number, number]>;
    // Where the map opens, or null for the whole country.
    opening: [number, number] | null;
    animate: boolean;
    countryPadding?: CountryPadding;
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
    const width =
      shown.length > 1
        ? Math.min(
            Math.max(widthToShow(map, target) * 1.2, groupMinWidth),
            groupMaxWidth,
          )
        : Math.min(
            Math.max(widthToShow(map, target) * pickedRoom, pickedMinWidth),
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
  map.fitBounds(unionBounds(all), { padding: countryPadding, duration });
};
