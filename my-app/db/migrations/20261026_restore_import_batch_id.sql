-- Link each material row to the import batch that created it.
ALTER TABLE tb_materials
  ADD COLUMN rmss_import_batch_id BIGINT UNSIGNED NULL DEFAULT NULL;

-- This database currently contains only the initial import batch.
UPDATE tb_materials
SET rmss_import_batch_id = (
  SELECT id FROM tb_material_imports WHERE is_initial = TRUE ORDER BY id LIMIT 1
)
WHERE rmss_import_batch_id IS NULL;

CREATE INDEX idx_rmss_import_batch_id
  ON tb_materials (rmss_import_batch_id);
