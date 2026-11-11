import type {
  DataCleaningGroup,
  DataCleaningGroupKind,
  DataCleaningPreview,
} from "./dataCleaning.model";
import type { ImportBatch } from "./importBatch.model";

/**
 * What the import page imports: purchase lines, or a snapshot replacing a
 * whole table: the storage locations, the batches merged by closing a pond,
 * or the merged batches' lab results.
 */
export type ImportMode = "materials" | "storage" | "batchMerges" | "mergedTests";

export const importModes: ImportMode[] = [
  "materials",
  "storage",
  "batchMerges",
  "mergedTests",
];

/** How much a pond closing table holds. */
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
