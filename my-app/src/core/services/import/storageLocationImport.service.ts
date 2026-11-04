import type { StorageLocationSummary } from "@/src/core/models/storage/storageLocation.model";
import type { RowDataPacket } from "mysql2";
import type { ImportProgress } from "@/src/core/models/import/importProgress.model";

import { quoteColumn, readImportFile, readTableColumns } from "./importFile";

import { UserError } from "@/src/lib/userError";
import { dbPool } from "@/src/lib/db";
import {
  storageBatchColumn,
  storageLocationColumn,
  storageLocationTableName,
  storagePlantColumn,
} from "@/src/core/services/storage/storageSql";

type SummaryRow = RowDataPacket & {
  rowCount: number | string;
  locationCount: number | string;
};

const storageTable = quoteColumn(storageLocationTableName);
const requiredColumns = [
  storagePlantColumn,
  storageLocationColumn,
  storageBatchColumn,
];

// The storage file is a snapshot of what each storage location holds now, so
// an import replaces the whole table rather than adding to it.
export class StorageLocationImportService {
  columns() {
    return readTableColumns(storageLocationTableName);
  }

  async summary(): Promise<StorageLocationSummary> {
    const [[row]] = await dbPool.query<SummaryRow[]>(`
      SELECT COUNT(*) AS rowCount,
        COUNT(DISTINCT ${quoteColumn(storagePlantColumn)}, ${quoteColumn(storageLocationColumn)}) AS locationCount
      FROM ${storageTable}
    `);

    return {
      rowCount: Number(row.rowCount),
      locationCount: Number(row.locationCount),
    };
  }

  async importFile(
    file: File,
    onProgress?: (progress: ImportProgress) => void,
  ) {
    const { headers, rows } = await readImportFile(
      file,
      await this.columns(),
      onProgress,
      requiredColumns,
    );
    const batchIndex = headers.indexOf(storageBatchColumn);
    const seen = new Set<string>();
    const repeated = new Set<string>();

    // Rows without a batch are kept as they are; they just never match a purchase.
    rows.forEach((row) => {
      const batch = String(row[batchIndex] ?? "").trim();

      if (!batch) return;
      if (seen.has(batch)) repeated.add(batch);
      seen.add(batch);
    });
    if (repeated.size)
      throw new UserError(
        `Batch ซ้ำในไฟล์ ${repeated.size} รายการ เช่น ${[...repeated].slice(0, 5).join(", ")}`,
      );

    const connection = await dbPool.getConnection();

    try {
      await connection.beginTransaction();
      const totalRows = rows.length;

      onProgress?.({
        stage: "saving",
        percent: 40,
        processedRows: 0,
        totalRows,
      });
      await connection.query(`DELETE FROM ${storageTable}`);
      const fieldSql = headers.map(quoteColumn).join(", ");
      const placeholders = `(${headers.map(() => "?").join(", ")})`;
      let lastPercent = 40;

      for (let index = 0; index < rows.length; index += 100) {
        const batch = rows.slice(index, index + 100);

        await connection.query(
          `INSERT INTO ${storageTable} (${fieldSql}) VALUES ${batch.map(() => placeholders).join(", ")}`,
          batch.flat(),
        );
        const processedRows = index + batch.length;
        const percent = 40 + Math.floor((processedRows / totalRows) * 59);

        if (percent > lastPercent || processedRows === totalRows) {
          onProgress?.({ stage: "saving", percent, processedRows, totalRows });
          lastPercent = percent;
        }
      }
      await connection.commit();

      return totalRows;
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  }
}
