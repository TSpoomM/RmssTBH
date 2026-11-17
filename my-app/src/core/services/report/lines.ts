import type { RowDataPacket } from "mysql2";

import {
  MaterialQueryService,
  getMaterialRevision,
} from "@/src/core/services/dashboard/materialQuery";
import { ensureMaterialSummary } from "@/src/core/services/dashboard/summaryTables";
import {
  areaColumns,
  documentDateColumnName,
  drcCancelledColumnName,
  lineDrcExpression,
  materialTableName,
  purchaseBatchPredicate,
  regionExpression,
} from "@/src/core/services/dashboard/sql";
import { dbPool } from "@/src/lib/db";

/** The purchase line columns the export lists, in order. */
export const lineExportColumns = [
  "Document Date",
  "Posting Date",
  "Entry Date",
  "Time of Entry",
  "Material Document",
  "Purchase Order",
  "Plant",
  "Name 1",
  "Vendor",
  "Vendor Name",
  "Item Text/Sub-Vendor",
  "Material",
  "Material Description",
  "Storage Location",
  "Batch",
  "Qty in Un. of Entry",
  "Unit of Entry",
  "Gross weight",
  "DRC",
  "N2",
  "P0",
  "P30",
  "PRI",
  "MV",
  "Dirt",
  "Ash",
  "Truck Plate No.",
] as const;

/** Columns the app works out for each line. */
export type LineExportRow = Record<
  (typeof lineExportColumns)[number],
  unknown
> & {
  lineDrc: number | null;
  province: string | null;
  provinceLocal: string | null;
  district: string | null;
  districtLocal: string | null;
  subdistrict: string | null;
  subdistrictLocal: string | null;
  region: string | null;
  cancelled: number;
};

const quote = (column: string) => `\`${column}\``;

/**
 * The filtered purchase lines (not merged 193 batches), one at a time, for
 * the raw data export. Every filter applies.
 */
export class LineExportService extends MaterialQueryService {
  protected async getBaseSource() {
    return `(SELECT * FROM ${quote(materialTableName)} WHERE ${purchaseBatchPredicate}) AS purchase_line`;
  }

  async *lines(): AsyncGenerator<LineExportRow> {
    // The areas come from the batch table, copied in by the summary rebuild.
    await ensureMaterialSummary(await getMaterialRevision());
    const { source, sourceParams } = await this.getFilteredSource();
    const sql = `
      SELECT ${lineExportColumns.map(quote).join(", ")},
        ${lineDrcExpression} AS lineDrc,
        ${quote(areaColumns.province)} AS province,
        ${quote(areaColumns.provinceLocal)} AS provinceLocal,
        ${quote(areaColumns.district)} AS district,
        ${quote(areaColumns.districtLocal)} AS districtLocal,
        ${quote(areaColumns.subdistrict)} AS subdistrict,
        ${quote(areaColumns.subdistrictLocal)} AS subdistrictLocal,
        ${regionExpression} AS region,
        ${quote(drcCancelledColumnName)} AS cancelled
      FROM ${source}
      ORDER BY ${quote(documentDateColumnName)}, rmss_record_id
    `;
    const stream = dbPool.pool
      .query({ sql, values: sourceParams, dateStrings: true })
      .stream({ highWaterMark: 1000 });

    try {
      for await (const row of stream)
        yield row as RowDataPacket as LineExportRow;
    } finally {
      stream.destroy();
    }
  }
}
