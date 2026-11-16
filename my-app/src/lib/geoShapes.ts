import type { GeoArea, GeoPart } from "@/src/core/domain/areas/sources";

// The source map's shapes, built from data/geo by `yarn geo:build`. Each
// file covers the whole country at one level.

type Position = number[];

export type Geometry =
  | { type: "Polygon"; coordinates: Position[][] }
  | { type: "MultiPolygon"; coordinates: Position[][][] };

/** `name` is the area's code, which echarts uses to tell areas apart. */
export type GeoFeature<Area extends GeoArea = GeoArea> = {
  type: "Feature";
  properties: Area & { name: string };
  geometry: Geometry;
};

export type GeoCollection<Area extends GeoArea = GeoArea> = {
  type: "FeatureCollection";
  features: GeoFeature<Area>[];
};

export type GeoLevel = "regions" | "provinces" | "districts" | "subdistricts";

export type GeoShapes = {
  // Coded by region id (see core/domain/areas/regions.ts).
  regions: GeoCollection;
  provinces: GeoCollection;
  districts: GeoCollection<GeoPart>;
  subdistricts: GeoCollection<GeoPart>;
};

const loaded = new Map<GeoLevel, Promise<GeoCollection>>();

/** Loads one level's shapes once per page; a failed load is tried again. */
export const loadGeo = <Level extends GeoLevel>(level: Level) => {
  let shapes = loaded.get(level);

  if (!shapes) {
    const url = `/geo/${level}.json`;

    shapes = fetch(url)
      .then((response) => {
        if (!response.ok) throw new Error(`${url}: ${response.status}`);

        return response.json() as Promise<GeoCollection>;
      })
      .catch((error: unknown) => {
        loaded.delete(level);
        throw error;
      });
    loaded.set(level, shapes);
  }

  return shapes as Promise<GeoShapes[Level]>;
};
