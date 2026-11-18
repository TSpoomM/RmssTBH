import type {
  ExpressionSpecification,
  Map as MapLibreMap,
  StyleSpecification,
} from "maplibre-gl";
import type { LanguageMode } from "@/src/lib/navigation";
import type { SourceMapBasemap } from "./types";

// The base maps under the areas. Neither needs an API key; both load their
// tiles from the internet, so without it only the areas are drawn.

// OpenFreeMap's pale vector map: the coloured areas stand out on it, and its
// place names can follow the page language.
const lightStyle = "https://tiles.openfreemap.org/styles/positron";

const esri = (service: string) =>
  `https://server.arcgisonline.com/ArcGIS/rest/services/${service}/MapServer/tile/{z}/{y}/{x}`;

// Esri's satellite imagery, with its borders and place names laid over the
// areas so they stay readable.
const satelliteStyle: StyleSpecification = {
  version: 8,
  glyphs: "https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf",
  sources: {
    imagery: {
      type: "raster",
      tiles: [esri("World_Imagery")],
      tileSize: 256,
      maxzoom: 19,
      attribution:
        "Imagery &copy; Esri, Maxar, Earthstar Geographics, and the GIS User Community",
    },
    places: {
      type: "raster",
      tiles: [esri("Reference/World_Boundaries_and_Places")],
      tileSize: 256,
      maxzoom: 19,
      attribution: "Labels &copy; Esri",
    },
  },
  layers: [
    { id: "imagery", type: "raster", source: "imagery" },
    { id: "places", type: "raster", source: "places" },
  ],
};

export const basemapStyle = (basemap: SourceMapBasemap) =>
  basemap === "satellite" ? satelliteStyle : lightStyle;

/**
 * The layer the areas are drawn under, so the base map's place names stay on
 * top of them: its first label layer, or Esri's labels over the imagery.
 */
export const labelsLayerId = (map: MapLibreMap) =>
  map
    .getStyle()
    .layers.find((layer) => layer.type === "symbol" || layer.id === "places")
    ?.id;

/** Shows the light map's place names in the page language where known. */
export const localizeLabels = (map: MapLibreMap, language: LanguageMode) => {
  // Thai pages fall back to the local name (Thai within Thailand), English
  // ones to its Latin spelling.
  const field: ExpressionSpecification =
    language === "th"
      ? ["coalesce", ["get", "name:th"], ["get", "name"]]
      : [
          "coalesce",
          ["get", "name:en"],
          ["get", "name:latin"],
          ["get", "name"],
        ];

  map.getStyle().layers.forEach((layer) => {
    if (layer.type !== "symbol") return;
    const textField = map.getLayoutProperty(layer.id, "text-field");

    // Only names: road numbers and the like are left as they are.
    if (textField && JSON.stringify(textField).includes('"name')) {
      map.setLayoutProperty(layer.id, "text-field", field);
    }
  });
};
