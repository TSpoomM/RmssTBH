import type { Geometry } from "@/src/lib/geoShapes";

/** Longitude and latitude bounds: [west, south, east, north]. */
export type Bounds = [number, number, number, number];

export const boundsOf = (geometry: Geometry): Bounds => {
  const rings =
    geometry.type === "Polygon"
      ? geometry.coordinates
      : geometry.coordinates.flat();
  const points = rings.flat();

  return [
    Math.min(...points.map((point) => point[0])),
    Math.min(...points.map((point) => point[1])),
    Math.max(...points.map((point) => point[0])),
    Math.max(...points.map((point) => point[1])),
  ];
};

export const unionBounds = (all: Bounds[]): Bounds => [
  Math.min(...all.map((bounds) => bounds[0])),
  Math.min(...all.map((bounds) => bounds[1])),
  Math.max(...all.map((bounds) => bounds[2])),
  Math.max(...all.map((bounds) => bounds[3])),
];

export const middle = ([west, south, east, north]: Bounds) => [
  (west + east) / 2,
  (south + north) / 2,
];

/** How much of `whole` the bounds span, along their longer side (0 to 1). */
export const spanOf = (target: Bounds, whole: Bounds) =>
  Math.max(
    (target[2] - target[0]) / (whole[2] - whole[0]),
    (target[3] - target[1]) / (whole[3] - whole[1]),
  );
