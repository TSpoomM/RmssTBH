import type { GeoFeature } from "@/src/lib/geoShapes";
import type { LanguageMode } from "@/src/lib/navigation";
import type { SourceMapRegion } from "./types";

import { emptyColor, volumeColor } from "./style";

/*
 * The areas' values as the map colours them: the regions by code, and how
 * far up the colour scale each one is. Pure, worked out once per set of
 * regions rather than for each of thousands of areas.
 */

export type ColorScale = "sqrt" | "range";

export class RegionScale {
  readonly byCode: Map<string, SourceMapRegion>;
  private readonly min: number;
  private readonly max: number;

  constructor(
    readonly regions: SourceMapRegion[],
    readonly colorScale: ColorScale,
  ) {
    this.byCode = new Map(regions.map((region) => [region.code, region]));
    this.min = Math.min(...regions.map((region) => region.totalVolumeTon));
    this.max =
      colorScale === "range"
        ? Math.max(...regions.map((region) => region.totalVolumeTon))
        : regions.reduce(
            (max, region) => Math.max(max, region.totalVolumeTon),
            1,
          );
  }

  /**
   * How far up the colour scale a value is (0 to 1): "sqrt" from zero keeps
   * the many small areas apart from the few large ones; "range" runs from
   * the lowest value to the highest. The tooltip has the exact value.
   */
  ratioOf(value: number) {
    if (this.colorScale === "range") {
      return this.max > this.min
        ? (value - this.min) / (this.max - this.min)
        : 1;
    }

    return Math.sqrt(Math.max(value, 0) / this.max);
  }

  /** An area's name: the data's where it has data, else the map's own. */
  nameOf(
    code: string,
    names: { th: string; en: string } | undefined,
    language: LanguageMode,
  ) {
    return (
      this.byCode.get(code)?.name ??
      (language === "th" ? names?.th : names?.en) ??
      code
    );
  }

  /** The areas with what the layers draw from: colour, and whether they have data. */
  features(shapes: GeoFeature[]): GeoJSON.FeatureCollection {
    return {
      type: "FeatureCollection",
      features: shapes.map((feature) => {
        const code = feature.properties.name;
        const region = this.byCode.get(code);

        return {
          type: "Feature",
          geometry: feature.geometry,
          properties: {
            code,
            hasData: Boolean(region),
            color: region
              ? volumeColor(this.ratioOf(region.totalVolumeTon))
              : emptyColor,
          },
        };
      }),
    };
  }
}
