export type DashboardFilter = {
  factoryCodes?: string[];
  materialDescriptions?: string[];
  provinces?: string[];
  districts?: string[];
  subdistricts?: string[];
  fromDate?: string;
  toDate?: string;
};

export type DashboardFilterOptions = {
  factories: { value: string; label: string }[];
  materials: string[];
  provinces: string[];
  districts: { value: string; label: string }[];
  subdistricts: { value: string; label: string }[];
  months: string[];
  dateRange: { firstDate: string | null; lastDate: string | null };
};

export type MaterialVolumeModel = {
  materialDescription: string;
  totalVolumeTon: number;
};
