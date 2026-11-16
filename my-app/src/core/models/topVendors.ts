export type TopVendorModel = {
  rank: number;
  vendorKey: string;
  vendor: string;
  totalVolumeTon: number;
};

export type TopVendorByFactoryModel = {
  factoryCode: string;
  factoryLabel: string;
  vendor: string;
  totalVolumeTon: number;
  rank: number;
};

export type VendorMaterialVolumeModel = {
  vendorKey: string;
  vendor: string;
  materialDescription: string;
  totalVolumeTon: number;
};

export type VendorMaterialVolumeByFactoryModel = {
  factoryCode: string;
  vendor: string;
  materialDescription: string;
  totalVolumeTon: number;
};

// The four ways the Top Rank drilldown lists its owners; each owner is also
// broken down by the other three.
export type ShareKind = "vendor" | "province" | "factory" | "material";

// One part of an owner's volume on another view: for a vendor, a province it
// delivers from, a factory it delivers to or a rubber type it sells.
export type ShareBreakdownModel = {
  ownerKey: string;
  name: string;
  totalVolumeTon: number;
};

// An owner view's breakdowns, by the view they break down by.
export type ShareDrilldownModel = Partial<
  Record<ShareKind, ShareBreakdownModel[]>
>;
