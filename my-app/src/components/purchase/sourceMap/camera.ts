import type { ECharts } from "echarts";
import type { Bounds } from "./bounds";
import type { SourceMapView } from "./types";

import { middle, spanOf, unionBounds } from "./bounds";
import { cameraAngle, countryCamera } from "./style";

// echarts-gl's geo coordinate system for the 3D map, where the scene's
// points come from; not in echarts' types.
type GeoCoordinates = {
  dataToPoint: (point: number[]) => number[];
  getRegion?: (name: string) => { getCenter: () => number[] } | undefined;
};

const geoCoordinatesOf = (chart: ECharts) =>
  (
    chart as unknown as {
      getModel: () => {
        getSeriesByIndex: (
          index: number,
        ) => { coordinateSystem?: GeoCoordinates } | undefined;
      };
    }
  )
    .getModel()
    .getSeriesByIndex(0)?.coordinateSystem;

/**
 * Zooms the map to the areas with `codes`, or back out to the whole country
 * when there are none. In 3D a single area is aimed at on top, where its pin
 * stands (`liftOf` its code), from the same spot echarts-gl puts the label,
 * so the pin lands in the middle of the view however tall the area is; a
 * group of areas is aimed at its middle.
 */
export const moveCamera = (
  chart: ECharts,
  {
    view,
    codes,
    bounds,
    liftOf,
  }: {
    view: SourceMapView;
    codes: string[];
    // Every area's bounds on the map, by code.
    bounds: Map<string, Bounds>;
    liftOf: (code: string) => number;
  },
) => {
  const all = [...bounds.values()];

  if (all.length === 0) return;
  const whole = unionBounds(all);
  const shown = codes.filter((code) => bounds.has(code));
  const target =
    shown.length > 0
      ? unionBounds(shown.map((code) => bounds.get(code) as Bounds))
      : undefined;
  // How much of the country the areas span, along their longer side.
  const span = target ? spanOf(target, whole) : 1;

  if (view === "2d") {
    chart.setOption({
      series: [
        {
          center: middle(target ?? whole),
          zoom: target ? Math.min(Math.max(0.45 / span, 1.5), 40) : 1,
        },
      ],
    });

    return;
  }
  if (!target) {
    chart.setOption({
      series: [{ viewControl: { ...cameraAngle, ...countryCamera } }],
    });

    return;
  }
  // Where the areas sit in the 3D scene; left as is if that is unknown.
  const coordinates = geoCoordinatesOf(chart);
  const single = shown.length === 1 ? shown[0] : null;
  const center =
    (single && coordinates?.getRegion?.(single)?.getCenter()) || middle(target);
  const point = coordinates?.dataToPoint([
    center[0],
    center[1],
    single ? liftOf(single) : 0,
  ]);

  if (!point) return;
  chart.setOption({
    series: [
      {
        viewControl: {
          ...cameraAngle,
          center: [point[0], point[1], point[2]],
          // From a province (about a tenth of the country) down to a
          // subdistrict.
          distance: Math.min(Math.max(20 + 280 * span, 16), 110),
        },
      },
    ],
  });
};
