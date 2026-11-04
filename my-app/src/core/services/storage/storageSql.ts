// `tb_storage_location` lists which storage location (pond) holds each batch.
// A batch appears once, and links to the purchase lines in `tb_materials` by
// its Batch number.
export const storageLocationTableName = "tb_storage_location";
export const storagePlantColumn = "Plant";
export const storageLocationColumn = "Storage Location";
export const storageLocationNameColumn = "Descr. of Storage Loc.";
export const storageBatchColumn = "Batch";
