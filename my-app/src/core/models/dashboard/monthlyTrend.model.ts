export type MonthlyFactoryDrcModel = {
  month: string;
  factoryCode: string;
  factoryLabel: string;
  totalVolumeTon: number;
  averageDrc: number;
};

export type MonthlyVendorShareModel = {
  month: string;
  factoryCode: string;
  factoryLabel: string;
  topVendorShare: number;
};
