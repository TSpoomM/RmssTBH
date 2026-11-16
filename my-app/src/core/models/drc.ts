// The %DRC page's views: each pie card ranks one of these.
export type DrcDimension =
  | "vendor"
  | "factory"
  | "material"
  | "region"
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

// An entity's deliveries in a month: material documents with a positive net
// quantity, whether or not they have a %DRC.
export type DrcEntityTripModel = {
  name: string;
  month: string;
  trips: number;
};

export type DrcDrilldownModel = {
  monthly: DrcEntityMonthModel[];
  partners: DrcEntityPartnerModel[];
  trips: DrcEntityTripModel[];
};

export type MonthlyFactoryDrcModel = {
  month: string;
  factoryCode: string;
  factoryLabel: string;
  totalVolumeTon: number;
  averageDrc: number;
};

export type MonthlyVendorDrcModel = {
  month: string;
  vendorKey: string;
  vendorName: string;
  totalVolumeTon: number;
  averageDrc: number;
};

export type MonthlyMaterialDrcModel = {
  month: string;
  materialDescription: string;
  totalVolumeTon: number;
  averageDrc: number;
};

export type MonthlyVendorShareModel = {
  month: string;
  factoryCode: string;
  factoryLabel: string;
  topVendorShare: number;
};
