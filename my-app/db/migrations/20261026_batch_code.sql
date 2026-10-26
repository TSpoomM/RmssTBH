-- Batch values are identifiers and may contain letters (for example 193G014153).
-- Numeric values already stored in this column are retained as text.
ALTER TABLE tb_materials MODIFY COLUMN Batch VARCHAR(64) NULL DEFAULT NULL;
