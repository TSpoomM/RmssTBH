import type { ResultSetHeader, RowDataPacket } from "mysql2";
import type { ImportBatch } from "@/src/core/models/import/importBatch.model";
import { dbPool } from "@/src/lib/db";
import { clearQueryCache } from "@/src/lib/queryCache";
import { normalizeImportDate } from "@/src/lib/importDate";
import { parseImportNumber } from "@/src/lib/importNumber";
import {
  compareCsvHeaders,
  decodeCsv,
  omitLegacyDateColumn,
  parseCsv,
} from "@/src/lib/importCsv";
import { materialTableName } from "@/src/core/services/summary/sql";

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

const batchTable = "`tb_material_imports`";
const materialTable = `\`${materialTableName}\``;
const batchColumn = "rmss_import_batch_id";
const legacyRowId = "rmss_record_id";
const maxRows = 100000;
const maxFileBytes = 40 * 1024 * 1024;
const quote = (name: string) => `\`${name.replaceAll("`", "``")}\``;
const describeColumns = (names: string[]) =>
  `${names.slice(0, 5).join(", ")}${names.length > 5 ? ` และอีก ${names.length - 5} คอลัมน์` : ""}`;

export class MaterialImportService {
  async columns() {
    const [rows] = await dbPool.query<Column[]>(
      "SELECT COLUMN_NAME AS name, DATA_TYPE AS type, IS_NULLABLE AS nullable FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? ORDER BY ORDINAL_POSITION",
      [materialTableName],
    );
    return rows.filter(
      (row) => row.name !== batchColumn && row.name !== legacyRowId,
    );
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
      throw new Error(
        "รองรับเฉพาะไฟล์ .csv กรุณาบันทึกไฟล์ Excel เป็น CSV ก่อนนำเข้า",
      );
    if (file.size === 0 || file.size > maxFileBytes)
      throw new Error("ไฟล์ต้องมีขนาดไม่เกิน 40 MB และไม่เป็นไฟล์ว่าง");
    const columns = await this.columns();
    const csvText = decodeCsv(new Uint8Array(await file.arrayBuffer()));
    let parsed: string[][];
    try {
      parsed = parseCsv(csvText);
    } catch {
      throw new Error(
        "รูปแบบ CSV ไม่ถูกต้อง กรุณาตรวจเครื่องหมายคำพูดและตัวคั่น",
      );
    }
    if (parsed.length < 2)
      throw new Error("ไฟล์ต้องมีหัวคอลัมน์และข้อมูลอย่างน้อย 1 แถว");
    if (parsed.length - 1 > maxRows)
      throw new Error(`นำเข้าได้สูงสุด ${maxRows.toLocaleString()} แถวต่อไฟล์`);
    parsed = omitLegacyDateColumn(parsed);
    const expected = columns.map((column) => column.name);
    const comparison = compareCsvHeaders(parsed[0], expected);
    const issues = [
      comparison.missing.length &&
        `ขาด: ${describeColumns(comparison.missing)}`,
      comparison.unexpected.length &&
        `เกินหรือไม่ตรง: ${describeColumns(comparison.unexpected)}`,
      comparison.duplicates.length &&
        `ซ้ำ: ${describeColumns(comparison.duplicates)}`,
    ].filter(Boolean);
    if (issues.length)
      throw new Error(`หัวคอลัมน์ไม่ตรงกับไฟล์ตัวอย่าง (${issues.join("; ")})`);
    const headers = comparison.expected as string[];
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
          const number = parseImportNumber(value);
          if (number === null)
            throw new Error(
              `แถว ${index + 2}: ${column.name} ต้องเป็นตัวเลขที่ถูกต้อง (ค่าในไฟล์: ${value.slice(0, 80)})`,
            );
          if (
            ["int", "bigint", "tinyint", "smallint", "mediumint"].includes(
              column.type,
            ) &&
            !Number.isInteger(number)
          )
            throw new Error(
              `แถว ${index + 2}: ${column.name} เป็นทศนิยม (${value}) แต่คอลัมน์ในฐานข้อมูลยังเป็นจำนวนเต็ม`,
            );
          return number;
        }
        if (column.type === "date") {
          const date = normalizeImportDate(value);
          if (!date)
            throw new Error(
              `แถว ${index + 2}: ${column.name} เป็นวันที่ไม่ถูกต้อง (${value})`,
            );
          return date;
        }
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
