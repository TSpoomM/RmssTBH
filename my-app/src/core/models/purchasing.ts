export type DashboardStatId =
  | "total-volume"
  | "vendor-count"
  | "province-count"
  | "factory-count";

export type DashboardStatTone = "accent" | "success" | "warning" | "danger";

type DashboardStatModelProps = {
  id: DashboardStatId;
  value: string;
  unit?: string;
  label: string;
  description?: string;
  tone?: DashboardStatTone;
};

export class DashboardStatModel {
  readonly id: DashboardStatId;
  readonly value: string;
  readonly unit?: string;
  readonly label: string;
  readonly description?: string;
  readonly tone: DashboardStatTone;

  constructor(props: DashboardStatModelProps) {
    this.id = props.id;
    this.value = props.value;
    this.unit = props.unit;
    this.label = props.label;
    this.description = props.description;
    this.tone = props.tone ?? "accent";
  }
}

export type PurchaseSummaryStat = {
  id: DashboardStatId;
  value: number;
};

export type PurchaseVolumeByFactoryModel = {
  factoryCode: string;
  factoryLabel: string;
  totalVolumeTon: number;
};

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

export type ProvinceSourceVolumeModel = {
  factoryCode: string;
  factoryLabel: string;
  provinceName: string;
  totalVolumeTon: number;
};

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
