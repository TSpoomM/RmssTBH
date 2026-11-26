import type { SourceMapRegion } from "@/src/components/pages/purchase/sourceMap/types";
import type { GeoFeature } from "@/src/lib/geoShapes";

import { describe, expect, it } from "vitest";

import { RegionScale } from "@/src/components/pages/purchase/sourceMap/regionScale";
import { emptyColor } from "@/src/components/pages/purchase/sourceMap/style";

const region = (code: string, totalVolumeTon: number, name = code) =>
  ({ code, name, totalVolumeTon }) as SourceMapRegion;

const regions = [region("a", 100, "Alpha"), region("b", 25), region("c", 0)];

describe("RegionScale", () => {
  it("spreads volumes by their square root from zero", () => {
    const scale = new RegionScale(regions, "sqrt");

    expect(scale.ratioOf(100)).toBe(1);
    expect(scale.ratioOf(25)).toBe(0.5);
    expect(scale.ratioOf(0)).toBe(0);
  });

  it("spreads other values from the lowest to the highest", () => {
    const scale = new RegionScale(
      [region("a", 40), region("b", 50), region("c", 60)],
      "range",
    );

    expect(scale.ratioOf(40)).toBe(0);
    expect(scale.ratioOf(50)).toBe(0.5);
    expect(scale.ratioOf(60)).toBe(1);
  });

  it("names an area from the data, else from the map", () => {
    const scale = new RegionScale(regions, "sqrt");
    const names = { th: "ไทย", en: "Map name" };

    expect(scale.nameOf("a", names, "en")).toBe("Alpha");
    expect(scale.nameOf("z", names, "en")).toBe("Map name");
    expect(scale.nameOf("z", names, "th")).toBe("ไทย");
    expect(scale.nameOf("z", undefined, "th")).toBe("z");
  });

  it("colours areas with data and greys the rest", () => {
    const scale = new RegionScale(regions, "sqrt");
    const shape = (name: string) =>
      ({
        type: "Feature",
        geometry: { type: "Point", coordinates: [0, 0] },
        properties: { name },
      }) as unknown as GeoFeature;
    const { features } = scale.features([shape("a"), shape("z")]);

    expect(features[0].properties).toMatchObject({ code: "a", hasData: true });
    expect(features[0].properties?.color).not.toBe(emptyColor);
    expect(features[1].properties).toMatchObject({
      code: "z",
      hasData: false,
      color: emptyColor,
    });
  });
});
