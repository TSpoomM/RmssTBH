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
import { clearQueryCache } from "@/src/lib/queryCache";
import {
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

const batchTable = "`tb_material_imports`";
const materialTable = `\`${materialTableName}\``;
const batchColumn = "rmss_import_batch_id";
const legacyRowId = "rmss_record_id";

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
    const { headers, rows } = await readImportFile(
      file,
      await this.columns(),
      onProgress,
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

      return 1;
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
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
