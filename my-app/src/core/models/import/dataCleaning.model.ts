// Lines sharing a Batch, province and district are one group; a cancellation
// is a negative line in the same group as the purchase it reverses.
export type DataCleaningPreview = {
  duplicateGroups: number;
  duplicateLines: number;
  positiveLines: number;
  negativeLines: number;
  groupsWithCancellations: number;
  fullyCancelledGroups: number;
  fullyCancelledLines: number;
  pairedLines: number;
  removablePositiveLines: number;
  removableNegativeLines: number;
  remainingNegativeLines: number;
};

// Repeated groups by outcome: every line removed, some lines left after
// pairing, or no cancellation at all (every line kept).
export type DataCleaningGroupKind =
  | "fullyCancelled"
  | "partiallyCancelled"
  | "uncancelled";

export type DataCleaningLine = {
  id: number;
  documentDate: string | null;
  // When SAP entered the line (Entry Date and Time of Entry); cancellations
  // pair with lines in this order.
  enteredAt: string | null;
  vendorName: string | null;
  quantity: number;
  grossWeight: number;
  removed: boolean;
};

export type DataCleaningGroup = {
  batch: string;
  province: string | null;
  provinceLocal: string | null;
  district: string | null;
  districtLocal: string | null;
  netQuantity: number;
  netGrossWeight: number;
  lines: DataCleaningLine[];
};
