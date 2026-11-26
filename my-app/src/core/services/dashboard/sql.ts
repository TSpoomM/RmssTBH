import {
  normalizeProvinceName,
  provinceMatchExpression,
  thaiRegions,
} from "@/src/core/domain/areas/regions";

export const materialTableName = "tb_materials";
// Purchase lines totalled per day, factory, material, area and vendor, keyed
// by the raw `tb_materials` columns; see summaryTables.ts.
export const summaryTableName = "tb_material_summary";
// The same, also per material document, with the lab test totals.
export const documentSummaryTableName = "tb_material_document_summary";
export const summaryStateTableName = "tb_material_summary_state";
// Summary total of the lines in a row.
export const lineCountColumnName = "line_count";
// Summary totals over the lines %DRC counts: their quantity, quantity times
// line %DRC, and how many there are.
export const drcQuantityColumnName = "line_drc_qty";
export const drcWeightColumnName = "line_drc_weight";
export const drcLineCountColumnName = "line_drc_count";
// A summary row holds at least one line counted in %DRC.
export const drcSummaryPredicate = `\`${drcLineCountColumnName}\` > 0`;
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
// TEMPORARY, until the purchase export's areas are fixed upstream: a line's
// area (province, district, subdistrict) comes from its Batch in
// `tb_materials_batch`, a second export of the same columns, rather than from
// its own `Province Name`, `District Name` and `Origin Name`, which are kept
// as imported. Every summary rebuild copies each batch's area into these
// columns of `tb_materials` (see summaryTables.ts); a batch missing from
// `tb_materials_batch` has no area (N/A). To go back to one file, point
// `areaColumns` at the file's own columns again, drop the `batch_*` columns,
// the `materialAreas` import mode and `copyBatchAreas`.
export const materialAreaTableName = "tb_materials_batch";
export const areaColumns = {
  province: "batch_province_name",
  provinceLocal: "batch_province_name_local",
  district: "batch_district_name",
  districtLocal: "batch_district_name_local",
  subdistrict: "batch_origin_name",
  subdistrictLocal: "batch_origin_name_local",
};
// Where each area column is read from in `tb_materials_batch`.
export const areaSourceColumns: Record<keyof typeof areaColumns, string> = {
  province: "Province Name",
  provinceLocal: "Province Name Local",
  district: "District Name",
  districtLocal: "District Name Local",
  subdistrict: "Origin Name",
  subdistrictLocal: "Origin Name Local",
};
export const provinceExpression = `NULLIF(TRIM(\`${areaColumns.province}\`), '')`;
export const districtExpression = `NULLIF(TRIM(\`${areaColumns.district}\`), '')`;
export const subdistrictExpression = `NULLIF(TRIM(\`${areaColumns.subdistrict}\`), '')`;
// Volume in tons: the lines' quantity (kg) summed.
export const totalTonsExpression = `COALESCE(SUM(\`${quantityColumnName}\`), 0) / 1000`;
// Like the factory list: "name (code)", or the code alone.
export const factoryLabelExpression = `COALESCE(CONCAT(NULLIF(TRIM(MIN(${factoryNameExpression})), ''), ' (', ${factoryCodeExpression}, ')'), ${factoryCodeExpression})`;
// A province for grouping that keeps lines without one, as "N/A".
export const provinceOrUnknownExpression = `COALESCE(${provinceExpression}, 'N/A')`;
// The same areas' Thai names, which place them on the map and name them on
// Thai pages.
export const provinceLocalExpression = `NULLIF(TRIM(\`${areaColumns.provinceLocal}\`), '')`;
export const districtLocalExpression = `NULLIF(TRIM(\`${areaColumns.districtLocal}\`), '')`;
export const subdistrictLocalExpression = `NULLIF(TRIM(\`${areaColumns.subdistrictLocal}\`), '')`;
export const materialDocumentExpression =
  "NULLIF(TRIM(`Material Document`), '')";
// The region (ภาค) of a line's province, as a `ThaiRegionId`, with the same
// province list and name matching as the region filter (core/domain/areas/regions.ts).
// Provinces outside that list are `unknownRegionId`, so the regions still add
// up to every province; lines without a province have none.
export const unknownRegionId = "unknown";
export const regionExpression = `CASE
  WHEN ${provinceExpression} IS NULL THEN NULL
  ${thaiRegions
    .map(
      (region) =>
        `WHEN ${provinceMatchExpression(provinceExpression)} IN (${region.provinces
          .map((province) => `'${normalizeProvinceName(province)}'`)
          .join(", ")}) THEN '${region.value}'`,
    )
    .join("\n  ")}
  ELSE '${unknownRegionId}'
END`;

/** The levels an area view can group by, largest first. */
export type AreaLevel = "region" | "province" | "district" | "subdistrict";

// The columns naming an area at each level: the area itself, then the areas
// it lies in.
export const areaLevelFields: Record<AreaLevel, string[]> = {
  region: [regionExpression],
  province: [provinceExpression],
  district: [districtExpression, provinceExpression],
  subdistrict: [subdistrictExpression, districtExpression, provinceExpression],
};

// An area's name with those it lies in, smallest first, as the area views
// name it ("Subdistrict / District / Province").
export const areaPathExpression = (level: AreaLevel) => {
  const fields = areaLevelFields[level];

  return fields.length === 1
    ? fields[0]
    : `CONCAT_WS(' / ', ${fields.join(", ")})`;
};

// The lines that name an area at that level (and every level above it).
export const areaPresentPredicate = (level: AreaLevel) =>
  areaLevelFields[level].map((field) => `${field} IS NOT NULL`).join(" AND ");
export const grossWeightColumnName = "Gross weight";
export const batchExpression = "NULLIF(TRIM(`Batch`), '')";
// Closing a pond (ปิดบ่อ) merges its batches into a new batch starting with
// 193, stored in PS00. Those lines move rubber already counted under the
// original batches, so the purchase dashboards leave them out; they are kept
// for the storage pages.
export const mergedBatchPredicate = `${batchExpression} LIKE '193%'`;
export const purchaseBatchPredicate = `COALESCE(${batchExpression}, '') NOT LIKE '193%'`;

export const entryDateColumnName = "Entry Date";
export const entryTimeColumnName = "Time of Entry";
// When SAP entered a line; stored as a date and an HH:MM:SS text. Lines from
// files without the entry columns fall back to their document date.
export const entryOrder = `COALESCE(\`${entryDateColumnName}\`, \`${documentDateColumnName}\`), STR_TO_DATE(\`${entryTimeColumnName}\`, '%H:%i:%s')`;

const batchAreaPartition = `${batchExpression}, ${provinceExpression}, ${districtExpression}`;
const lineSizePartition = `${batchAreaPartition}, ABS(\`${quantityColumnName}\`), ABS(\`${grossWeightColumnName}\`)`;

// Lines dropped from %DRC. Cancellations arrive as negative lines in the same
// batch, province and district: a batch whose lines net to zero is dropped
// entirely, and each negative line cancels one positive line of the same size.
// Lines pair in the order SAP entered them (Entry Date, Time of Entry), so a
// cancellation takes out the earliest purchases and the latest entry of a
// re-entered line is the one kept. Only batches holding a negative line are
// ranked.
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
        ORDER BY ${entryOrder}, line.rmss_record_id
      ) AS cancelRank
    FROM \`${materialTableName}\` AS line
    INNER JOIN (
      SELECT DISTINCT ${batchExpression} AS batchKey
      FROM \`${materialTableName}\`
      WHERE \`${quantityColumnName}\` < 0 AND ${batchExpression} IS NOT NULL
    ) AS cancelled_batch ON cancelled_batch.batchKey = ${batchExpression}
  ) AS ranked_line
  WHERE batchQuantity = 0
    OR cancelRank <= CASE WHEN quantity < 0 THEN positiveLines ELSE negativeLines END
`;

// Each line's %DRC: its quantity over its gross weight.
export const lineDrcExpression = `\`${quantityColumnName}\` * 100 / NULLIF(\`${grossWeightColumnName}\`, 0)`;
// A line's %DRC reading is usable.
export const validDrcPredicate = "lineDrc BETWEEN 1 AND 100";

// Set on the lines `cancelledDrcLineQuery` finds each time the summary is
// rebuilt.
export const drcCancelledColumnName = "drc_cancelled";
// `Batch` trimmed, stored and indexed by the database.
export const batchKeyColumnName = "batch_key";
// Columns the app derives; an import never fills them.
export const derivedMaterialColumns = [
  drcCancelledColumnName,
  batchKeyColumnName,
  ...Object.values(areaColumns),
];

// Purchase lines for %DRC (`lineDrc`), without merged (193) batches and
// cancelled lines; every line left over, positive or negative, is used as is.
export const drcLineSource = `(
  SELECT material.*, ${lineDrcExpression} AS lineDrc
  FROM \`${materialTableName}\` AS material
  WHERE ${purchaseBatchPredicate} AND material.\`${drcCancelledColumnName}\` = 0
)`;

// Changes whenever an import is added, deleted or cleaned (cleaning lowers an
// import's row count).
export const materialRevisionQuery = `
  SELECT COUNT(*) AS batchCount,
    COALESCE(MAX(id), 0) AS latestBatchId,
    COALESCE(SUM(id), 0) AS batchIdSum,
    COALESCE(SUM(row_count), 0) AS rowCountSum
  FROM tb_material_imports
`;
// Changes whenever the batch areas are imported again: each import replaces
// the rows, so they get new ids, and the first and the last both move. Read
// from the id's index, never a count of the whole table.
export const materialAreaRevisionQuery = `
  SELECT COALESCE(MIN(rmss_record_id), 0) AS firstAreaRowId,
    COALESCE(MAX(rmss_record_id), 0) AS latestAreaRowId
  FROM \`${materialAreaTableName}\`
`;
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
    THEN ${materialDocumentExpression}
  END
`;
