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
