export type MaterialQualityAreaType = "province" | "district";

export type MaterialQualityRiskModel = {
  areaType: MaterialQualityAreaType;
  provinceName: string;
  districtName?: string;
  totalVolumeTon: number;
  sampleCount: number;
  drc: number;
  dirt: number;
  n2: number;
  p0: number;
  p30: number;
  pri: number;
  mv: number;
  ash: number;
};

export type MaterialDrcSummaryModel = {
  name: string;
  totalVolumeTon: number;
  averageDrc: number;
};
