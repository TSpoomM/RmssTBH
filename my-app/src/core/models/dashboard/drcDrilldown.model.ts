// The %DRC page's views: each pie card ranks one of these.
export type DrcDimension =
  | "vendor"
  | "factory"
  | "material"
  | "province"
  | "district"
  | "subdistrict";

// One month of a selected entity (a vendor, factory, ...).
export type DrcEntityMonthModel = {
  name: string;
  month: string;
  totalVolumeTon: number;
  averageDrc: number;
};

// The entity's biggest partners on another dimension: a vendor's source
// provinces, or the vendors supplying a factory, rubber type or area.
export type DrcEntityPartnerModel = {
  name: string;
  partnerName: string;
  totalVolumeTon: number;
  averageDrc: number;
};

export type DrcDrilldownModel = {
  monthly: DrcEntityMonthModel[];
  partners: DrcEntityPartnerModel[];
};
