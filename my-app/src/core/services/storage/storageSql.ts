// `tb_storage_location` lists which storage location (pond) holds each batch.
// A batch appears once, and links to the purchase lines in `tb_materials` by
// its Batch number.
export const storageLocationTableName = "tb_storage_location";
export const storagePlantColumn = "Plant";
export const storageLocationColumn = "Storage Location";
export const storageLocationNameColumn = "Descr. of Storage Loc.";
export const storageBatchColumn = "Batch";

// Closing a pond (ปิดบ่อ) merges batches into a new 193 batch in PS00.
// `tb_batch_merges` lists the original batches of each merged batch, and
// `tb_merged_batch_tests` the lab results of the merged batches; both are
// snapshots replaced whole by each import.
export const batchMergeTableName = "tb_batch_merges";
export const mergedBatchColumn = "Merged Batch";
export const originalBatchColumn = "Original Batch";
export const originalBatchQuantityColumn = "Original Batch Quantity";
export const mergedBatchKeyColumn = "merged_batch_key";
export const mergedBatchTestTableName = "tb_merged_batch_tests";
export const sampleNumberColumn = "Sample Number";
