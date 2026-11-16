// echarts-gl ships without types; it is imported only to register its 3D
// series (map3D) with echarts.
declare module "echarts-gl";

// Its 3D geo coordinate system, patched so labels can stand on a province.
declare module "echarts-gl/lib/coord/geo3D/Geo3D" {
  const Geo3D: {
    prototype: {
      regionHeight: number;
      altitudeAxis?: unknown;
      dataToPoint: (data: number[], out?: number[]) => number[];
    };
  };
  export default Geo3D;
}
