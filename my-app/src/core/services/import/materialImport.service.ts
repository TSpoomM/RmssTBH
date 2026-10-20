import type { ResultSetHeader, RowDataPacket } from "mysql2";
import { dbPool } from "@/src/lib/db";
import { clearQueryCache } from "@/src/lib/queryCache";
import { parseCsv } from "@/src/lib/importCsv";
import { materialTableName } from "@/src/core/services/summary/sql";

export type ImportBatch = {
  id: number;
  name: string;
  rowCount: number;
  createdAt: string;
};

type Column = RowDataPacket & {
  name: string;
  type: string;
  nullable: "YES" | "NO";
};
type BatchRow = RowDataPacket & {
  id: number;
  name: string;
  rowCount: number;
  createdAt: Date | string;
};
type CountRow = RowDataPacket & { total: number };
type LockRow = RowDataPacket & { acquired: number | null };

const batchTable = "`tb_material_imports`";
const materialTable = `\`${materialTableName}\``;
const batchColumn = "rmss_import_batch_id";
const legacyRowId = "rmss_record_id";
const maxRows = 10000;
const maxFileBytes = 5 * 1024 * 1024;
const quote = (name: string) => `\`${name.replaceAll("`", "``")}\``;

declare global {
  var materialImportReady: Promise<void> | undefined;
}

async function ensureImportSchema() {
  return (globalThis.materialImportReady ??= (async () => {
    const connection = await dbPool.getConnection();
    let locked = false;
    try {
      const [locks] = await connection.query<LockRow[]>(
        "SELECT GET_LOCK('rmss_material_import_setup', 30) AS acquired",
      );
      if (locks[0]?.acquired !== 1)
        throw new Error("ไม่สามารถเตรียมข้อมูลนำเข้าได้ กรุณาลองอีกครั้ง");
      locked = true;
      await connection.query(`
        CREATE TABLE IF NOT EXISTS ${batchTable} (
          id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
          name VARCHAR(255) NOT NULL,
          row_count INT UNSIGNED NOT NULL,
          is_initial BOOLEAN NOT NULL DEFAULT FALSE,
          created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
        ) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_unicode_ci
      `);
      const [columns] = await connection.query<Column[]>(
        "SELECT COLUMN_NAME AS name, DATA_TYPE AS type, IS_NULLABLE AS nullable FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND COLUMN_NAME = ?",
        [materialTableName, batchColumn],
      );
      if (columns.length === 0) {
        await connection.query(
          `ALTER TABLE ${materialTable} ADD COLUMN \`${batchColumn}\` BIGINT UNSIGNED NULL, ADD INDEX \`idx_rmss_import_batch\` (\`${batchColumn}\`)`,
        );
      }
      // Treat the pre-existing material table as one complete data set.
      const [counts] = await connection.query<CountRow[]>(
        `SELECT COUNT(*) AS total FROM ${materialTable} WHERE \`${batchColumn}\` IS NULL`,
      );
      if (Number(counts[0]?.total ?? 0) > 0) {
        await connection.beginTransaction();
        try {
          const [insert] = await connection.query<ResultSetHeader>(
            `INSERT INTO ${batchTable} (name, row_count, is_initial) VALUES (?, ?, TRUE)`,
            ["new", counts[0].total],
          );
          await connection.query(
            `UPDATE ${materialTable} SET \`${batchColumn}\` = ? WHERE \`${batchColumn}\` IS NULL`,
            [insert.insertId],
          );
          await connection.commit();
        } catch (error) {
          await connection.rollback();
          throw error;
        }
      }
    } finally {
      if (locked)
        await connection.query(
          "SELECT RELEASE_LOCK('rmss_material_import_setup')",
        );
      connection.release();
    }
  })().catch((error: unknown) => {
    globalThis.materialImportReady = undefined;
    throw error;
  }));
}

export class MaterialImportService {
  async columns() {
    await ensureImportSchema();
    const [rows] = await dbPool.query<Column[]>(
      "SELECT COLUMN_NAME AS name, DATA_TYPE AS type, IS_NULLABLE AS nullable FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? ORDER BY ORDINAL_POSITION",
      [materialTableName],
    );
    return rows.filter(
      (row) => row.name !== batchColumn && row.name !== legacyRowId,
    );
  }

  async list(page: number) {
    await ensureImportSchema();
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
      `SELECT id,
        CASE WHEN is_initial = TRUE AND name = 'ข้อมูลเริ่มต้น' THEN 'new' ELSE name END AS name,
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

  async importCsv(file: File, commitName: string) {
    const name = commitName.trim();
    if (!name || name.length > 255)
      throw new Error("ชื่อ commit ต้องมี 1–255 ตัวอักษร");
    if (!file.name.toLowerCase().endsWith(".csv"))
      throw new Error("กรุณาเลือกไฟล์ .csv");
    if (file.size === 0 || file.size > maxFileBytes)
      throw new Error("ไฟล์ต้องมีขนาดไม่เกิน 5 MB และไม่เป็นไฟล์ว่าง");
    const columns = await this.columns();
    let parsed: string[][];
    try {
      parsed = parseCsv(await file.text());
    } catch {
      throw new Error(
        "รูปแบบ CSV ไม่ถูกต้อง กรุณาตรวจเครื่องหมายคำพูดและตัวคั่น",
      );
    }
    if (parsed.length < 2)
      throw new Error("ไฟล์ต้องมีหัวคอลัมน์และข้อมูลอย่างน้อย 1 แถว");
    if (parsed.length - 1 > maxRows)
      throw new Error(`นำเข้าได้สูงสุด ${maxRows.toLocaleString()} แถวต่อไฟล์`);
    const headers = parsed[0].map((value) => value.trim());
    const expected = columns.map((column) => column.name);
    if (
      headers.length !== expected.length ||
      new Set(headers).size !== headers.length ||
      expected.some((name) => !headers.includes(name))
    )
      throw new Error(
        "หัวคอลัมน์ต้องตรงกับไฟล์ตัวอย่างทุกคอลัมน์ และไม่มีคอลัมน์ซ้ำ",
      );
    const columnByName = new Map(
      columns.map((column) => [column.name, column]),
    );
    const values = parsed.slice(1).map((row, index) => {
      if (row.length !== headers.length)
        throw new Error(`แถว ${index + 2}: จำนวนคอลัมน์ไม่ตรงกับหัวตาราง`);
      return row.map((raw, fieldIndex) => {
        const column = columnByName.get(headers[fieldIndex])!;
        const value = raw.trim();
        if (!value) {
          if (column.nullable === "NO")
            throw new Error(`แถว ${index + 2}: ${column.name} ต้องมีค่า`);
          return null;
        }
        if (
          [
            "int",
            "bigint",
            "tinyint",
            "smallint",
            "mediumint",
            "double",
            "float",
            "decimal",
          ].includes(column.type)
        ) {
          const number = Number(value);
          if (
            !Number.isFinite(number) ||
            (["int", "bigint", "tinyint", "smallint", "mediumint"].includes(
              column.type,
            ) &&
              !Number.isInteger(number))
          )
            throw new Error(
              `แถว ${index + 2}: ${column.name} ต้องเป็นตัวเลขที่ถูกต้อง`,
            );
          return number;
        }
        if (
          column.type === "date" &&
          (!/^\d{4}-\d{2}-\d{2}$/.test(value) ||
            Number.isNaN(Date.parse(`${value}T00:00:00Z`)))
        )
          throw new Error(
            `แถว ${index + 2}: ${column.name} ต้องเป็นวันที่ YYYY-MM-DD`,
          );
        return value;
      });
    });
    const connection = await dbPool.getConnection();
    try {
      await connection.beginTransaction();
      const [insert] = await connection.query<ResultSetHeader>(
        `INSERT INTO ${batchTable} (name, row_count) VALUES (?, ?)`,
        [name, values.length],
      );
      const fieldSql = [...headers.map(quote), quote(batchColumn)].join(", ");
      const placeholders = `(${headers.map(() => "?").join(", ")}, ?)`;
      for (let index = 0; index < values.length; index += 100) {
        const batch = values.slice(index, index + 100);
        await connection.query(
          `INSERT INTO ${materialTable} (${fieldSql}) VALUES ${batch.map(() => placeholders).join(", ")}`,
          batch.flatMap((row) => [...row, insert.insertId]),
        );
      }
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
    await ensureImportSchema();
    const unique = [...new Set(ids)];
    if (
      unique.length === 0 ||
      unique.length > 1000 ||
      unique.some((id) => !Number.isSafeInteger(id) || id <= 0)
    )
      throw new Error("ชุดข้อมูลที่เลือกลบไม่ถูกต้อง");
    const connection = await dbPool.getConnection();
    try {
      await connection.beginTransaction();
      const placeholders = unique.map(() => "?").join(", ");
      const [rows] = await connection.query<BatchRow[]>(
        `SELECT id FROM ${batchTable} WHERE id IN (${placeholders}) FOR UPDATE`,
        unique,
      );
      if (rows.length !== unique.length)
        throw new Error("บางชุดข้อมูลถูกลบไปแล้ว กรุณาโหลดหน้าใหม่");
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
