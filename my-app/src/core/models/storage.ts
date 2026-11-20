import type { LanguageMode } from "@/src/lib/navigation";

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

/**
 * How far each quality may fall outside its limits and still be accepted,
 * in the quality's own unit: PRI ≥ 70 with 3 accepts 67. Unset is none.
 */
export type StorageTolerances = Partial<Record<StorageQualityKey, number>>;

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
  /** Set while the pond is closed (ปิดบ่อ): its rubber is here but the system holds it elsewhere. */
  closing?: StoragePondClosing;
  /**
   * The qualities outside the searched limits but within their tolerance
   * (±): the location passes only thanks to it. Absent or empty when every
   * value is within its limits.
   */
  outsideSpec?: StorageQualityKey[];
};

/**
 * A pond being closed: no rubber is added until it is used up. The system
 * moved its batches, merged, to another location (PS00); they are shown
 * here, where the rubber actually is, until they leave the stock.
 */
export type StoragePondClosing = {
  mergedBatches: {
    batch: string;
    /** Where the system holds the batch, such as "PS00". */
    systemPlant: string;
    systemLocation: string;
  }[];
};

/** How much the storage location table holds. */
export type StorageLocationSummary = {
  rowCount: number;
  locationCount: number;
};

/** A grade a customer buys: the factories approved to make it and the quality it needs. */
export type CustomerGradeModel = {
  id: number;
  customer: string;
  grade: string;
  /** Factory codes from `Name 1`, such as H2. */
  factoryCodes: string[];
  limits: StorageQualityLimit[];
  /** How far each quality may miss its limits and still be accepted. */
  tolerances: StorageTolerances;
  /** The qualities that matter most, most important first, for recommending locations. */
  priorities: StorageQualityKey[];
};

/** A grade to save; without `id` it is added. */
export type CustomerGradeInput = Omit<CustomerGradeModel, "id"> & {
  id?: number;
};

export type CustomerGradeActionResult =
  | { ok: true }
  | { ok: false; error: string };

export type CustomerGradeActions = {
  saveCustomerGrade: (
    input: CustomerGradeInput,
    language: LanguageMode,
  ) => Promise<CustomerGradeActionResult>;
  deleteCustomerGrade: (
    id: number,
    language: LanguageMode,
  ) => Promise<CustomerGradeActionResult>;
};
