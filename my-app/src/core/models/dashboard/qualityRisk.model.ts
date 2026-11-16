export type MaterialQualityAreaType =
  | "region"
  | "province"
  | "district"
  | "subdistrict"
  | "vendor";

export type MaterialQualityRiskModel = {
  areaType: MaterialQualityAreaType;
  // The region's id from the service; the page swaps in its name.
  regionName?: string;
  provinceName: string;
  districtName?: string;
  subdistrictName?: string;
  vendorName?: string;
  documentCount: number;
  testedDocumentCount: number;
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
  vendorKey?: string;
  materialDescription: string;
  name: string;
  totalVolumeTon: number;
  averageDrc: number;
};

export type MaterialQualityOverviewModel = {
  testName: string;
  coveragePercent: number;
  inspectedCount: number;
  averageValue: number;
};

export type MonthlyMaterialQualityModel = {
  month: string;
  testName: string;
  coveragePercent: number;
  inspectedCount: number;
  averageValue: number | null;
};

export type MonthlyGroupedQualityModel = MonthlyMaterialQualityModel & {
  groupKey: string;
  groupLabel: string;
  documentCount: number;
};

export type MaterialTestingFactoryOverviewModel = {
  factoryCode: string;
  factoryLabel: string;
  otherTestDocumentCount: number;
  testedDocumentCount: number;
  totalCount: number;
  tests: MaterialQualityOverviewModel[];
};

export type MaterialTestingVendorOverviewModel = {
  vendorKey: string;
  vendorName: string;
  testedDocumentCount: number;
  totalVolumeTon: number;
  totalCount: number;
  tests: MaterialQualityOverviewModel[];
};
