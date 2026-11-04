import type {
  DataCleaningGroup,
  DataCleaningGroupKind,
  DataCleaningPreview,
} from "./dataCleaning.model";
import type { ImportBatch } from "./importBatch.model";

/** What the import page imports: purchase lines, or the storage location snapshot. */
export type ImportMode = "materials" | "storage";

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
