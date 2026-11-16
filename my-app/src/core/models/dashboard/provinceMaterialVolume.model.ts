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

// Volume by province, district, subdistrict and rubber type, for the source
// map; a missing district or subdistrict is null.
export type SourceAreaVolumeModel = {
  provinceName: string;
  districtName: string | null;
  subdistrictName: string | null;
  /** The same names in Thai, which place each area on the map. */
  provinceNameLocal: string | null;
  districtNameLocal: string | null;
  subdistrictNameLocal: string | null;
  materialDescription: string;
  totalVolumeTon: number;
};
