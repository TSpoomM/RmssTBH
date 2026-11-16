import type { SourceMapView } from "./types";

import {
  baseHeight,
  boxWidth,
  cameraAngle,
  countryCamera,
  emptyColor,
  hoverColor,
} from "./style";

import { integerFormatter } from "@/src/lib/formatters";

/** The tooltip: an area's name, and its volume where it has one. */
export const mapTooltip = (tonSuffix: string) => ({
  formatter: (params: {
    name: string;
    data?: { dataName?: string; value?: number };
  }) => {
    const name = params.data?.dataName ?? params.name;
    const value = Number(params.data?.value);

    return Number.isFinite(value) && value > 0
      ? `<b>${name}</b><br/>${integerFormatter.format(value)}${tonSuffix}`
      : name;
  },
});

/**
 * The map's one series: raised and lit in 3D (map3D), flat in 2D (map),
 * each area coloured and labelled by `data`.
 */
export const mapSeries = ({
  view,
  mapName,
  borderWidth,
  data,
}: {
  view: SourceMapView;
  mapName: string;
  borderWidth: number;
  data: unknown[];
}) =>
  view === "3d"
    ? {
        type: "map3D",
        map: mapName,
        regionHeight: baseHeight,
        boxWidth,
        shading: "lambert",
        light: {
          main: { intensity: 1.1, alpha: 45, beta: 30 },
          ambient: { intensity: 0.45 },
        },
        viewControl: {
          ...cameraAngle,
          ...countryCamera,
          minDistance: 10,
          maxDistance: 260,
          minAlpha: 10,
          maxAlpha: 90,
          damping: 0.85,
          // Left drag rotates, right drag pans (instead of the middle
          // button), scrolling zooms.
          rotateMouseButton: "left",
          panMouseButton: "right",
          animationDurationUpdate: 900,
        },
        itemStyle: {
          borderColor: "rgba(255,255,255,0.55)",
          borderWidth,
        },
        emphasis: {
          label: { show: false },
          itemStyle: { color: hoverColor },
        },
        data,
      }
    : {
        type: "map",
        map: mapName,
        roam: true,
        // The country fills the box's height, with a sliver of margin.
        top: 8,
        bottom: 8,
        scaleLimit: { min: 1, max: 40 },
        selectedMode: false,
        itemStyle: {
          areaColor: emptyColor,
          borderColor: "rgba(255,255,255,0.8)",
          borderWidth,
        },
        emphasis: {
          label: { show: false },
          itemStyle: { areaColor: hoverColor },
        },
        data,
      };
