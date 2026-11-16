let isGeo3DPatched = false;

// A map3D series has no altitude axis, so echarts-gl places every label at
// the base of the map and ignores the height it is asked for. This raises a
// point by that height instead, in the same units as an area's `height`,
// so the selected area's pin stands on top of it.
//
// It changes an echarts-gl internal, so echarts-gl is pinned to an exact
// version in package.json, and src/test/purchase/geo3dPatch.test.ts checks
// the internal is still there. Should an upgrade move it anyway, the patch
// is skipped: pins then stand at the base of the map, nothing breaks.
const patchGeo3D = async () => {
  if (isGeo3DPatched) return;
  isGeo3DPatched = true;
  const { default: Geo3D } = await import("echarts-gl/lib/coord/geo3D/Geo3D");
  const dataToPoint = Geo3D?.prototype?.dataToPoint;

  if (typeof dataToPoint !== "function") {
    console.warn(
      "echarts-gl's Geo3D.dataToPoint is gone; 3D map pins stay at the base.",
    );

    return;
  }
  Geo3D.prototype.dataToPoint = function (data, out) {
    const lift = data[2];

    if (this.altitudeAxis || !Number.isFinite(lift) || !lift) {
      return dataToPoint.call(this, data, out);
    }
    const regionHeight = this.regionHeight;

    this.regionHeight = regionHeight + lift;
    try {
      return dataToPoint.call(this, [data[0], data[1], 0], out);
    } finally {
      this.regionHeight = regionHeight;
    }
  };
};

/** echarts with echarts-gl's 3D series, loaded in the browser on first use. */
export const loadEcharts = async () => {
  const [echarts] = await Promise.all([
    import("echarts"),
    import("echarts-gl"),
  ]);

  await patchGeo3D();

  return echarts;
};

export type Echarts = Awaited<ReturnType<typeof loadEcharts>>;
