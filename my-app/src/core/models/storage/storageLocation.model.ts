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

/** Whether a limit is the lowest or the highest acceptable value. */
export type StorageLimitBound = "min" | "max";

/** A grade's limit on one quality; MV may have both bounds. */
export type StorageQualityLimit = {
  key: StorageQualityKey;
  bound: StorageLimitBound;
  value: number;
};

export type StorageQualityValues = Record<StorageQualityKey, number | null>;

/** Part of a batch's purchased volume, such as one province's. */
export type StorageVolumeShare = {
  name: string;
  volumeTon: number;
};

export type StorageBatchModel = {
  batch: string;
  materialDescription: string;
  lastDocumentDate: string | null;
  volumeTon: number;
  values: StorageQualityValues;
  /** Where the batch was bought, largest volume first. */
  provinces: StorageVolumeShare[];
};

export type StorageLocationModel = {
  plant: string;
  location: string;
  name: string | null;
  /** The factory most of the location's batches were bought for; null when none were purchased. */
  factoryCode: string | null;
  /** Every batch the location holds. */
  batchCount: number;
  /** Batches with purchase lines under the current filter. */
  qualityBatchCount: number;
  /** Batches with quality data, or with a grade those within its limits, largest first. */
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
