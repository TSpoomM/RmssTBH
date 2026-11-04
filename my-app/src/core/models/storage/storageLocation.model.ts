/** Quality values a batch is matched on: %DRC (quantity over gross weight) and lab tests. */
export type StorageQualityKey =
  | "drc"
  | "dirt"
  | "n2"
  | "p0"
  | "p30"
  | "pri"
  | "mv"
  | "ash";

/** The lowest acceptable value of one quality. */
export type StorageQualityMinimum = {
  key: StorageQualityKey;
  min: number;
};

export type StorageQualityValues = Record<StorageQualityKey, number | null>;

export type StorageBatchModel = {
  batch: string;
  materialDescription: string;
  lastDocumentDate: string | null;
  volumeTon: number;
  values: StorageQualityValues;
};

export type StorageLocationModel = {
  plant: string;
  location: string;
  name: string | null;
  /** Every batch the location holds. */
  batchCount: number;
  /** Batches with purchase lines under the current filter. */
  qualityBatchCount: number;
  /** Batches reaching every requested minimum, largest first. */
  batches: StorageBatchModel[];
  matchVolumeTon: number;
  /** Volume-weighted averages over the matching batches. */
  averages: StorageQualityValues;
};

/** How much the storage location table holds. */
export type StorageLocationSummary = {
  rowCount: number;
  locationCount: number;
};
