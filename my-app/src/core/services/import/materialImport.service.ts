import type { ResultSetHeader, RowDataPacket } from "mysql2";
import type { ImportBatch } from "@/src/core/models/import/importBatch.model";
import type { ImportProgress } from "@/src/core/models/import/importProgress.model";

import {
  insertImportRows,
  readImportFile,
  readTableColumns,
} from "./importFile";

import { UserError } from "@/src/lib/userError";
import { dbPool } from "@/src/lib/db";
import { ImportTime } from "@/src/lib/importTime";
import { clearQueryCache } from "@/src/lib/queryCache";
import {
  batchKeyColumnName,
  derivedMaterialColumns,
  materialTableName,
} from "@/src/core/services/summary/sql";

type BatchRow = RowDataPacket & {
  id: number;
  name: string;
  rowCount: number;
  createdAt: Date | string;
};
type CountRow = RowDataPacket & { total: number };
type EntryRow = RowDataPacket & {
  batch: string;
  entryDate: string | null;
  entryTime: string | null;
};

const batchTable = "`tb_material_imports`";
const materialTable = `\`${materialTableName}\``;
const batchColumn = "rmss_import_batch_id";
const legacyRowId = "rmss_record_id";
const batchColumnName = "Batch";
const entryDateColumn = "Entry Date";
const entryTimeColumn = "Time of Entry";
/** Batches looked up per query when checking for lines already imported. */
const batchesPerLookup = 1000;

// A line is the same one again when its batch was entered at the same date
// and time. Batches compare without case, as in the database; times are
// compared as HH:MM:SS whatever way the file wrote them.
const entryKey = (
  batch: string,
  date: string | null,
  time: string | null,
) => {
  const rawTime = (time ?? "").trim();

  return JSON.stringify([
    batch.trim().toUpperCase(),
    date ?? "",
    ImportTime.normalize(rawTime) ?? rawTime,
  ]);
};

export class MaterialImportService {
  columns() {
    return readTableColumns(materialTableName, [
      batchColumn,
      legacyRowId,
      ...derivedMaterialColumns,
    ]);
  }

  async list(page: number) {
    const size = 25;
    const [counts] = await dbPool.query<CountRow[]>(
      `SELECT COUNT(*) AS total FROM ${batchTable}`,
    );
    const total = Number(counts[0]?.total ?? 0);
    const safePage = Math.max(
      1,
      Math.min(Math.ceil(total / size) || 1, Math.floor(page) || 1),
    );
    const [rows] = await dbPool.query<BatchRow[]>(
      `SELECT id, name,
        row_count AS rowCount, created_at AS createdAt
       FROM ${batchTable} ORDER BY id DESC LIMIT ? OFFSET ?`,
      [size, (safePage - 1) * size],
    );

    return {
      batches: rows.map(
        (row): ImportBatch => ({
          id: Number(row.id),
          name: row.name,
          rowCount: Number(row.rowCount),
          createdAt: new Date(row.createdAt).toISOString(),
        }),
      ),
      total,
      page: safePage,
      size,
    };
  }

  async importFile(
    file: File,
    commitName: string,
    onProgress?: (progress: ImportProgress) => void,
  ) {
    const name = commitName.trim();

    if (!name || name.length > 255)
      throw new UserError("ชื่อ commit ต้องมี 1–255 ตัวอักษร");
    const { headers, rows: fileRows } = await readImportFile(
      file,
      await this.columns(),
      onProgress,
      [batchColumnName, entryDateColumn, entryTimeColumn],
    );
    const rows = await this.skipImportedLines(headers, fileRows);
    const skippedRows = fileRows.length - rows.length;

    if (!rows.length)
      throw new UserError(
        `ทุกแถวในไฟล์ (${skippedRows.toLocaleString("th-TH")} แถว) มีอยู่ในระบบแล้ว ไม่มีข้อมูลใหม่ให้นำเข้า`,
      );
    const connection = await dbPool.getConnection();

    try {
      await connection.beginTransaction();
      const totalRows = rows.length;

      const [insert] = await connection.query<ResultSetHeader>(
        `INSERT INTO ${batchTable} (name, row_count) VALUES (?, ?)`,
        [name, totalRows],
      );

      await insertImportRows(connection, materialTable, headers, rows, {
        extraColumns: [batchColumn],
        extra: [insert.insertId],
        onProgress,
      });
      await connection.commit();
      clearQueryCache();

      return { importedRows: totalRows, skippedRows };
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  }

  /**
   * Leaves out the lines an earlier import already brought in: the same
   * Batch with the same Entry Date and Time of Entry. Lines without a batch
   * are always kept. Repeats within the file itself are kept too, as a
   * purchase and its cancellation can share a batch.
   */
  private async skipImportedLines(headers: string[], rows: unknown[][]) {
    const [batchIndex, dateIndex, timeIndex] = [
      batchColumnName,
      entryDateColumn,
      entryTimeColumn,
    ].map((name) => headers.indexOf(name));
    const text = (value: unknown) =>
      value === null || value === undefined ? null : String(value);
    const batchOf = (row: unknown[]) => (text(row[batchIndex]) ?? "").trim();
    const batches = [
      ...new Set(
        rows.map((row) => batchOf(row).toUpperCase()).filter(Boolean),
      ),
    ];
    const imported = new Set<string>();

    for (let index = 0; index < batches.length; index += batchesPerLookup) {
      const chunk = batches.slice(index, index + batchesPerLookup);
      const [existing] = await dbPool.query<EntryRow[]>(
        `SELECT \`${batchKeyColumnName}\` AS batch,
          DATE_FORMAT(\`${entryDateColumn}\`, '%Y-%m-%d') AS entryDate,
          \`${entryTimeColumn}\` AS entryTime
         FROM ${materialTable}
         WHERE \`${batchKeyColumnName}\` IN (${chunk.map(() => "?").join(", ")})`,
        chunk,
      );

      existing.forEach((row) =>
        imported.add(entryKey(row.batch, row.entryDate, row.entryTime)),
      );
    }
    if (!imported.size) return rows;

    return rows.filter((row) => {
      const batch = batchOf(row);

      return (
        !batch ||
        !imported.has(
          entryKey(batch, text(row[dateIndex]), text(row[timeIndex])),
        )
      );
    });
  }

  async delete(ids: number[]) {
    const unique = [...new Set(ids)];

    if (
      unique.length === 0 ||
      unique.length > 1000 ||
      unique.some((id) => !Number.isSafeInteger(id) || id <= 0)
    )
      throw new UserError("ชุดข้อมูลที่เลือกลบไม่ถูกต้อง");
    const connection = await dbPool.getConnection();

    try {
      await connection.beginTransaction();
      const placeholders = unique.map(() => "?").join(", ");
      const [rows] = await connection.query<BatchRow[]>(
        `SELECT id FROM ${batchTable} WHERE id IN (${placeholders}) FOR UPDATE`,
        unique,
      );

      if (rows.length !== unique.length)
        throw new UserError("บางชุดข้อมูลถูกลบไปแล้ว กรุณาโหลดหน้าใหม่");
      await connection.query(
        `DELETE FROM ${materialTable} WHERE \`${batchColumn}\` IN (${placeholders})`,
        unique,
      );
      await connection.query(
        `DELETE FROM ${batchTable} WHERE id IN (${placeholders})`,
        unique,
      );
      await connection.commit();
      clearQueryCache();

      return unique.length;
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  }
}
