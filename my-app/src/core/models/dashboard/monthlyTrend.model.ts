export type MonthlyFactoryDrcModel = {
  month: string;
  factoryCode: string;
  factoryLabel: string;
  totalVolumeTon: number;
  averageDrc: number;
};

export type MonthlyVendorDrcModel = {
  month: string;
  vendorKey: string;
  vendorName: string;
  totalVolumeTon: number;
  averageDrc: number;
};

export type MonthlyMaterialDrcModel = {
  month: string;
  materialDescription: string;
  totalVolumeTon: number;
  averageDrc: number;
};

export type MonthlyVendorShareModel = {
  month: string;
  factoryCode: string;
  factoryLabel: string;
  topVendorShare: number;
};
