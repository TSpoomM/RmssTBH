export type DashboardFilter = {
  factoryCode?: string;
  materialDescription?: string;
  fromMonth?: string;
  toMonth?: string;
};

export type DashboardFilterOptions = {
  factories: { value: string; label: string }[];
  materials: string[];
  months: string[];
};

export type MaterialVolumeModel = {
  materialDescription: string;
  totalVolumeTon: number;
};
