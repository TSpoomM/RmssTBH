-- P0 results can contain fractions (for example 34.5).
-- Existing integer values remain unchanged when widened to DOUBLE.
ALTER TABLE tb_materials MODIFY COLUMN P0 DOUBLE NULL DEFAULT NULL;
