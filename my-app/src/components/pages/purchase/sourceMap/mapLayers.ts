import type {
  ExpressionSpecification,
  Map as MapLibreMap,
  StyleSpecification,
} from "maplibre-gl";
import type { LanguageMode } from "@/src/lib/navigation";
import type { SourceMapOutline } from "./types";

import { labelsLayerId } from "./basemaps";
import { pinPointOf } from "./bounds";
import { dataOpacity, emptyOpacity, hoverOpacity } from "./style";

/*
 * The source map's own layers over the base map: the areas (filled, with
 * borders and the selected one's outline) and the larger areas' borders
 * with their names. The renderer (renderer.tsx) decides when; this draws.
 */

// The map's own source and layers, drawn over the base map.
export const sourceId = "sm-areas";
export const layerIds = {
  fill: "sm-fill",
  line: "sm-line",
  selected: "sm-selected",
};

// Shown when the base map cannot be loaded at all (no internet), so the
// areas are still drawn.
export const blankStyle: StyleSpecification = {
  version: 8,
  sources: {},
  layers: [
    {
      id: "background",
      type: "background",
      paint: { "background-color": "#e2e8f0" },
    },
  ],
};

// An area's colour, from its feature.
const areaColor: ExpressionSpecification = ["get", "color"];

/** What outlines are drawn, to tell when they change. */
export const outlineKey = (outlines: SourceMapOutline[] | undefined) =>
  (outlines ?? [])
    .map(
      (outline) => `${outline.key}:${outline.width}:${outline.labelSize ?? 0}`,
    )
    .join("|");

/** Adds the areas' source and layers under the base map's names. */
export const addAreaLayers = (
  map: MapLibreMap,
  data: GeoJSON.FeatureCollection,
) => {
  const before = labelsLayerId(map);

  map.addSource(sourceId, { type: "geojson", data, promoteId: "code" });
  map.addLayer(
    {
      id: layerIds.fill,
      type: "fill",
      source: sourceId,
      paint: { "fill-color": areaColor },
    },
    before,
  );
  map.addLayer(
    {
      id: layerIds.line,
      type: "line",
      source: sourceId,
      paint: { "line-color": "rgba(255,255,255,0.85)" },
    },
    before,
  );
  map.addLayer(
    {
      id: layerIds.selected,
      type: "line",
      source: sourceId,
      filter: ["==", ["get", "code"], ""],
      paint: { "line-width": 3 },
    },
    before,
  );
};

/**
 * Areas with data clearly, empty ones only faintly; borders `borderWidth`
 * wide and the selected outline to suit the base map.
 */
export const paintAreas = (
  map: MapLibreMap,
  isSatellite: boolean,
  borderWidth: number,
) => {
  if (!map.getLayer(layerIds.fill)) return;
  map.setPaintProperty(layerIds.fill, "fill-opacity", [
    "case",
    ["boolean", ["feature-state", "hover"], false],
    hoverOpacity,
    ["boolean", ["get", "hasData"], false],
    dataOpacity,
    isSatellite ? emptyOpacity / 2 : emptyOpacity,
  ]);
  map.setPaintProperty(layerIds.line, "line-width", borderWidth);
  map.setPaintProperty(
    layerIds.selected,
    "line-color",
    isSatellite ? "#ffffff" : "#0f172a",
  );
};

/**
 * The larger areas' borders over the areas (under the selected area's
 * outline), the finer ones thinner, with the areas of those that ask for
 * labels named. Keeps what it drew, so the next drawing replaces it.
 */
export class OutlineLayers {
  private ids: string[] = [];
  // A point in the middle of each area of an outline, with its name, by
  // outline and language, worked out once.
  private points = new Map<string, GeoJSON.FeatureCollection>();

  install(
    map: MapLibreMap,
    outlines: SourceMapOutline[],
    isSatellite: boolean,
    language: LanguageMode,
  ) {
    if (!map.getLayer(layerIds.selected)) return;
    this.ids.forEach((id) => {
      if (map.getLayer(`${id}-label`)) map.removeLayer(`${id}-label`);
      if (map.getLayer(id)) map.removeLayer(id);
      if (map.getLayer(`${id}-casing`)) map.removeLayer(`${id}-casing`);
      if (map.getSource(`${id}-points`)) map.removeSource(`${id}-points`);
      if (map.getSource(id)) map.removeSource(id);
    });
    this.ids = outlines.map((outline) => `sm-outline-${outline.key}`);
    const ink = isSatellite ? "#ffffff" : "#0f172a";
    const halo = isSatellite ? "#0f172a" : "#ffffff";

    outlines.forEach((outline, index) => {
      const id = this.ids[index];

      map.addSource(id, {
        type: "geojson",
        data: outline.shapes as unknown as GeoJSON.FeatureCollection,
      });
      // A pale casing under each border lifts it off the coloured areas.
      map.addLayer(
        {
          id: `${id}-casing`,
          type: "line",
          source: id,
          layout: { "line-join": "round", "line-cap": "round" },
          paint: {
            "line-color": halo,
            "line-opacity": 0.9,
            "line-width": outline.width + 2.5,
          },
        },
        layerIds.selected,
      );
      map.addLayer(
        {
          id,
          type: "line",
          source: id,
          layout: { "line-join": "round", "line-cap": "round" },
          paint: {
            "line-color": ink,
            "line-opacity": 0.95,
            "line-width": outline.width,
            ...(outline.dashed ? { "line-dasharray": [2, 1.5] } : {}),
          },
        },
        layerIds.selected,
      );
      if (!outline.labelSize) return;
      map.addSource(`${id}-points`, {
        type: "geojson",
        data: this.labelPoints(outline, language),
      });
      map.addLayer({
        id: `${id}-label`,
        type: "symbol",
        source: `${id}-points`,
        layout: {
          "text-field": ["get", "label"],
          "text-font": ["Noto Sans Regular"],
          "text-size": outline.labelSize,
          "text-max-width": 8,
        },
        paint: {
          "text-color": ink,
          "text-halo-color": halo,
          "text-halo-width": 1.6,
        },
      });
    });
  }

  private labelPoints(outline: SourceMapOutline, language: LanguageMode) {
    const key = `${outline.key}:${language}`;
    let points = this.points.get(key);

    if (!points) {
      points = {
        type: "FeatureCollection",
        features: outline.shapes.features.map((feature) => ({
          type: "Feature",
          geometry: {
            type: "Point",
            coordinates: pinPointOf(feature.geometry),
          },
          properties: {
            label:
              language === "th" ? feature.properties.th : feature.properties.en,
          },
        })),
      };
      this.points.set(key, points);
    }

    return points;
  }
}
