export type DashboardFilter = {
  factoryCodes?: string[];
  materialDescriptions?: string[];
  // Vendor codes (the `Vendor` column).
  vendors?: string[];
  regions?: string[];
  provinces?: string[];
  districts?: string[];
  subdistricts?: string[];
  fromDate?: string;
  toDate?: string;
};

export type AreaFilterOption = {
  value: string;
  label: string;
  localLabel: string;
};

export type DashboardFilterOptions = {
  factories: { value: string; label: string }[];
  materials: string[];
  vendors: { value: string; label: string }[];
  regions: AreaFilterOption[];
  provinces: AreaFilterOption[];
  districts: AreaFilterOption[];
  subdistricts: AreaFilterOption[];
  months: string[];
  dateRange: { firstDate: string | null; lastDate: string | null };
};

export type MaterialVolumeModel = {
  materialDescription: string;
  totalVolumeTon: number;
};
