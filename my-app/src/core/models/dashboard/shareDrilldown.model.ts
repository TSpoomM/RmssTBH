// One part of a top vendor's or top province's volume: for a vendor, a
// province it delivers from; for a province, a vendor delivering from it.
export type ShareBreakdownModel = {
  ownerKey: string;
  name: string;
  totalVolumeTon: number;
};

// Deliveries (material documents with a positive net quantity) per month.
export type MonthlyTripModel = {
  ownerKey: string;
  month: string;
  trips: number;
  totalVolumeTon: number;
};

export type ShareDrilldownModel = {
  breakdown: ShareBreakdownModel[];
  trips: MonthlyTripModel[];
};
