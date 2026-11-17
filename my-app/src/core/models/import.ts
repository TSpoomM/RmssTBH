export type ImportBatch = {
  id: number;
  name: string;
  rowCount: number;
  createdAt: string;
};

export type ImportProgress = {
  stage: "reading" | "validating" | "saving";
  percent: number;
  processedRows?: number;
  totalRows?: number;
};

export type ImportProgressEvent =
  | ImportProgress
  | {
      stage: "complete";
      percent: number;
      /** Lines left out because an earlier import already holds them. */
      skippedRows?: number;
    }
  | {
      stage: "error";
      percent: number;
      error?: string;
    };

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

/**
 * What the import page imports: purchase lines, or a snapshot replacing a
 * whole table: the storage locations, the batches merged by closing a pond,
 * the merged batches' lab results, or (for now) the areas of each batch.
 */
export type ImportMode =
  | "materials"
  | "materialAreas"
  | "storage"
  | "batchMerges"
  | "mergedTests";

export const importModes: ImportMode[] = [
  "materials",
  "materialAreas",
  "storage",
  "batchMerges",
  "mergedTests",
];

/** How much a replaced table holds. */
export type TableSnapshotSummary = {
  rowCount: number;
  batchCount: number;
};

/** One page of the import history. */
export type ImportBatchPage = {
  batches: ImportBatch[];
  total: number;
  page: number;
  size: number;
};

type Failure = { ok: false; error: string };

export type ImportActionResult = { ok: true; count: number } | Failure;

export type DataCleaningPreviewResult =
  | { ok: true; preview: DataCleaningPreview }
  | Failure;

export type DataCleaningGroupsResult =
  | { ok: true; groups: DataCleaningGroup[] }
  | Failure;

/** The import page's server actions, handed from the page to its components. */
export type ImportPageActions = {
  deleteImportBatches: (ids: number[]) => Promise<ImportActionResult>;
  getDataCleaningPreview: () => Promise<DataCleaningPreviewResult>;
  getDataCleaningGroups: (
    kind: DataCleaningGroupKind,
  ) => Promise<DataCleaningGroupsResult>;
  cleanCancelledLines: () => Promise<ImportActionResult>;
};
