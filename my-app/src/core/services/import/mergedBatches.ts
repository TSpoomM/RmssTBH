import type { RowDataPacket } from "mysql2";
import type { ImportProgress } from "@/src/core/models/import";
import type { TableSnapshotSummary } from "@/src/core/models/import";

import {
  insertImportRows,
  quoteColumn,
  readImportFile,
  readTableColumns,
} from "./file";

import { UserError } from "@/src/lib/userError";
import { dbPool } from "@/src/lib/db";
import {
  batchMergeTableName,
  mergedBatchColumn,
  mergedBatchTestTableName,
  originalBatchColumn,
  originalBatchQuantityColumn,
  sampleNumberColumn,
  storageBatchColumn,
} from "@/src/core/services/storage/sql";
import {
  areaSourceColumns,
  batchKeyColumnName,
  derivedMaterialColumns,
  materialAreaTableName,
} from "@/src/core/services/dashboard/sql";

type SummaryRow = RowDataPacket & {
  rowCount: number | string;
  batchCount: number | string;
};

type SnapshotTable = {
  table: string;
  /** Columns the file must carry. */
  required: string[];
  /** The batch column counted in the summary. */
  batchColumn: string;
  /** Table columns a file never fills. */
  skipped?: string[];
};

const tables = {
  batchMerges: {
    table: batchMergeTableName,
    required: [
      mergedBatchColumn,
      originalBatchColumn,
      originalBatchQuantityColumn,
    ],
    batchColumn: mergedBatchColumn,
  },
  mergedTests: {
    table: mergedBatchTestTableName,
    required: [storageBatchColumn, sampleNumberColumn],
    batchColumn: storageBatchColumn,
  },
  // TEMPORARY: the second purchase export, read only for each batch's area
  // (see `areaColumns` in dashboard/sql.ts).
  materialAreas: {
    table: materialAreaTableName,
    required: [
      "Batch",
      areaSourceColumns.province,
      areaSourceColumns.district,
      areaSourceColumns.subdistrict,
    ],
    batchColumn: batchKeyColumnName,
    skipped: ["rmss_import_batch_id", ...derivedMaterialColumns],
  },
} satisfies Record<string, SnapshotTable>;

export type MergedBatchImportMode = keyof typeof tables;

// The pond closing files (ปิดบ่อ): which batches went into each merged batch,
// and the merged batches' lab results. Each export holds every closing so
// far, so an import replaces the whole table, like the storage locations.
// The batch areas file is replaced the same way.
export class MergedBatchImportService {
  private readonly config: SnapshotTable;

  constructor(mode: MergedBatchImportMode) {
    this.config = tables[mode];
  }

  columns() {
    return readTableColumns(this.config.table, this.config.skipped);
  }

  async summary(): Promise<TableSnapshotSummary | null> {
    if (!(await this.columns()).length) return null;
    const [[row]] = await dbPool.query<SummaryRow[]>(`
      SELECT COUNT(*) AS rowCount,
        COUNT(DISTINCT NULLIF(TRIM(${quoteColumn(this.config.batchColumn)}), '')) AS batchCount
      FROM ${quoteColumn(this.config.table)}
    `);

    return {
      rowCount: Number(row.rowCount),
      batchCount: Number(row.batchCount),
    };
  }

  async importFile(
    file: File,
    onProgress?: (progress: ImportProgress) => void,
  ) {
    const columns = await this.columns();

    if (!columns.length)
      throw new UserError(
        `ยังไม่มีตาราง ${this.config.table} ในฐานข้อมูล กรุณา run sql/2026-11-11-pond-closing.sql ก่อน`,
      );
    const { headers, rows } = await readImportFile(
      file,
      columns,
      onProgress,
      this.config.required,
    );
    const table = quoteColumn(this.config.table);
    const connection = await dbPool.getConnection();

    try {
      await connection.beginTransaction();
      await connection.query(`DELETE FROM ${table}`);
      await insertImportRows(connection, table, headers, rows, { onProgress });
      await connection.commit();

      return rows.length;
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  }
}
