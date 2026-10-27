export type MonthlyPurchaseVolumeModel = {
  factoryCode: string;
  factoryLabel: string;
  month: string;
  totalVolumeTon: number;
};

export type MonthlyMaterialPurchaseVolumeModel = {
  materialDescription: string;
  month: string;
  totalVolumeTon: number;
};
