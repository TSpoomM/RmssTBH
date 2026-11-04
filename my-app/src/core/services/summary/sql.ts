export const materialTableName = "tb_materials";
// Placeholder for the (optionally filtered) material table; see `query()`.
export const sourceToken = "{{material_source}}";
export const quantityColumnName = "Qty in Un. of Entry";
export const documentDateColumnName = "Document Date";
export const monthExpression = `DATE_FORMAT(\`${documentDateColumnName}\`, '%Y-%m')`;
export const factoryCodeExpression = "NULLIF(TRIM(RIGHT(`Name 1`, 2)), '')";
export const factoryNameExpression =
  "SUBSTRING_INDEX(SUBSTRING_INDEX(`Name 1`, ' ', 2), ' ', -1)";
export const materialExpression =
  "COALESCE(NULLIF(TRIM(`Material Description`), ''), 'N/A')";
export const provinceExpression = "NULLIF(TRIM(`Province Name`), '')";
export const districtExpression = "NULLIF(TRIM(`District Name`), '')";
export const subdistrictExpression = "NULLIF(TRIM(`Origin Name`), '')";
export const grossWeightColumnName = "Gross weight";
export const batchExpression = "NULLIF(TRIM(`Batch`), '')";
// Batches starting with 193 are not used; data cleaning deletes them.
export const unusedBatchPredicate = `${batchExpression} LIKE '193%'`;
export const usedBatchPredicate = `COALESCE(${batchExpression}, '') NOT LIKE '193%'`;

const batchAreaPartition = `${batchExpression}, ${provinceExpression}, ${districtExpression}`;
const lineSizePartition = `${batchAreaPartition}, ABS(\`${quantityColumnName}\`), ABS(\`${grossWeightColumnName}\`)`;

// Lines dropped from %DRC. Cancellations arrive as negative lines in the same
// batch, province and district: a batch whose lines net to zero is dropped
// entirely, and each negative line cancels one positive line of the same size.
// Only batches holding a negative line are ranked.
export const cancelledDrcLineQuery = `
  SELECT rmss_record_id, quantity, batchQuantity = 0 AS wholeBatch
  FROM (
    SELECT line.rmss_record_id,
      line.\`${quantityColumnName}\` AS quantity,
      SUM(\`${quantityColumnName}\`) OVER (PARTITION BY ${batchAreaPartition}) AS batchQuantity,
      SUM(\`${quantityColumnName}\` > 0) OVER (PARTITION BY ${lineSizePartition}) AS positiveLines,
      SUM(\`${quantityColumnName}\` < 0) OVER (PARTITION BY ${lineSizePartition}) AS negativeLines,
      ROW_NUMBER() OVER (
        PARTITION BY ${lineSizePartition}, SIGN(\`${quantityColumnName}\`)
        ORDER BY \`${documentDateColumnName}\`, line.rmss_record_id
      ) AS cancelRank
    FROM \`${materialTableName}\` AS line
    INNER JOIN (
      SELECT DISTINCT ${batchExpression} AS batchKey
      FROM \`${materialTableName}\`
      WHERE \`${quantityColumnName}\` < 0 AND ${batchExpression} IS NOT NULL AND ${usedBatchPredicate}
    ) AS cancelled_batch ON cancelled_batch.batchKey = ${batchExpression}
  ) AS ranked_line
  WHERE batchQuantity = 0
    OR cancelRank <= CASE WHEN quantity < 0 THEN positiveLines ELSE negativeLines END
`;

// Lines for %DRC, which is each line's quantity over its gross weight
// (`lineDrc`). The cancelled lines (from `cancelledDrcLineQuery`) are passed in
// as ids rather than joined, so each query scans the table once; every line
// left over, positive or negative, is used as is. Unused batches are skipped.
export const buildDrcLineSource = (cancelledLineIds: readonly number[]) => `(
  SELECT material.*,
    material.\`${quantityColumnName}\` * 100 / NULLIF(material.\`${grossWeightColumnName}\`, 0) AS lineDrc
  FROM \`${materialTableName}\` AS material
  WHERE ${usedBatchPredicate}
  ${
    cancelledLineIds.length
      ? `AND material.rmss_record_id NOT IN (${cancelledLineIds.map(Number).join(", ")})`
      : ""
  }
)`;
export const validDrcPredicate = "lineDrc BETWEEN 1 AND 100";
export const vendorKeyExpression = "NULLIF(TRIM(`Vendor`), '')";
export const vendorNameExpression = "MIN(NULLIF(TRIM(`Vendor Name`), ''))";
export const testedDocumentExpression = `
  CASE
    WHEN NULLIF(\`N2\`, 0) IS NOT NULL
      OR NULLIF(\`P0\`, 0) IS NOT NULL
      OR NULLIF(\`P30\`, 0) IS NOT NULL
      OR NULLIF(\`PRI\`, 0) IS NOT NULL
      OR NULLIF(\`MV\`, 0) IS NOT NULL
      OR NULLIF(\`Dirt\`, 0) IS NOT NULL
      OR NULLIF(\`Ash\`, 0) IS NOT NULL
    THEN NULLIF(TRIM(\`Material Document\`), '')
  END
`;
