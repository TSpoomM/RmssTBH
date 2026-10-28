export type ProvinceMaterialVolumeModel = {
  factoryCode: string;
  provinceName: string;
  materialDescription: string;
  totalVolumeTon: number;
};

export type AreaMaterialVolumeModel = ProvinceMaterialVolumeModel & {
  districtName: string;
  subdistrictName?: string;
};
