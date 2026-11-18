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

export const middle = ([west, south, east, north]: Bounds): [
  number,
  number,
] => [(west + east) / 2, (south + north) / 2];

// A ring's signed area and centroid (shoelace formula).
const ringCentroid = (ring: number[][]) => {
  let area = 0;
  let x = 0;
  let y = 0;

  for (let index = 0; index < ring.length - 1; index += 1) {
    const [x0, y0] = ring[index];
    const [x1, y1] = ring[index + 1];
    const cross = x0 * y1 - x1 * y0;

    area += cross;
    x += (x0 + x1) * cross;
    y += (y0 + y1) * cross;
  }

  return area === 0
    ? null
    : { area: Math.abs(area / 2), point: [x / (3 * area), y / (3 * area)] };
};

// Whether the point is inside the ring (ray casting).
const isInside = ([x, y]: number[], ring: number[][]) => {
  let inside = false;

  for (let i = 0, j = ring.length - 1; i < ring.length; j = i, i += 1) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];

    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) {
      inside = !inside;
    }
  }

  return inside;
};

/**
 * Where an area's pin goes: the middle of its largest part, or the middle
 * of its bounds when that falls outside it (a crescent-shaped area).
 */
export const pinPointOf = (geometry: Geometry): [number, number] => {
  const outerRings =
    geometry.type === "Polygon"
      ? [geometry.coordinates[0]]
      : geometry.coordinates.map((polygon) => polygon[0]);
  const largest = outerRings
    .map((ring) => ({ ring, centroid: ringCentroid(ring) }))
    .filter((entry) => entry.centroid)
    .sort((a, b) => (b.centroid?.area ?? 0) - (a.centroid?.area ?? 0))[0];

  if (largest?.centroid && isInside(largest.centroid.point, largest.ring)) {
    return largest.centroid.point as [number, number];
  }

  return middle(boundsOf(geometry));
};
