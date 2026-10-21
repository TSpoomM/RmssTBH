export type DashboardFilter = {
  factoryCodes?: string[];
  materialDescriptions?: string[];
  fromMonth?: string;
  toMonth?: string;
};

export type DashboardFilterOptions = {
  factories: { value: string; label: string }[];
  materials: string[];
  months: string[];
  dateRange: { firstDate: string | null; lastDate: string | null };
};

export type MaterialVolumeModel = {
  materialDescription: string;
  totalVolumeTon: number;
};
