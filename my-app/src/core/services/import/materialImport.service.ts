import type { ResultSetHeader, RowDataPacket } from "mysql2";
import type { ImportBatch } from "@/src/core/models/import/importBatch.model";
import type { ImportProgress } from "@/src/core/models/import/importProgress.model";
import { dbPool } from "@/src/lib/db";
import { clearQueryCache } from "@/src/lib/queryCache";
import { ImportDate } from "@/src/lib/importDate";
import { ImportNumber } from "@/src/lib/importNumber";
import { ImportCsv } from "@/src/lib/importCsv";
import { ImportSpreadsheet } from "@/src/lib/importSpreadsheet";
import { materialTableName } from "@/src/core/services/summary/sql";

type Column = RowDataPacket & {
  name: string;
  type: string;
  nullable: "YES" | "NO";
  defaultValue: string | number | null;
  extraInfo: string;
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
const quote = (name: string) => `\`${name.replaceAll("`", "``")}\``;
const describeColumns = (names: string[]) =>
  `${names.slice(0, 5).join(", ")}${names.length > 5 ? ` และอีก ${names.length - 5} คอลัมน์` : ""}`;

export class MaterialImportService {
  async columns() {
    const [rows] = await dbPool.query<Column[]>(
      "SELECT COLUMN_NAME AS name, DATA_TYPE AS type, IS_NULLABLE AS nullable, COLUMN_DEFAULT AS defaultValue, EXTRA AS extraInfo FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? ORDER BY ORDINAL_POSITION",
      [materialTableName],
    );
    return rows.filter(
      (row) => row.name !== batchColumn && row.name !== legacyRowId &&
        !/(auto_increment|generated)/i.test(row.extraInfo ?? ""),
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

  async importFile(file: File, commitName: string, onProgress?: (progress: ImportProgress) => void) {
    const name = commitName.trim();
    if (!name || name.length > 255)
      throw new Error("ชื่อ commit ต้องมี 1–255 ตัวอักษร");
    const extension = file.name.toLowerCase().match(/\.(csv|xlsx|xls)$/)?.[1];
    if (!extension)
      throw new Error("รองรับเฉพาะไฟล์ .csv, .xlsx และ .xls");
    if (file.size === 0)
      throw new Error("ไฟล์ว่าง ไม่สามารถนำเข้าได้");
    onProgress?.({ stage: "reading", percent: 20 });
    const columns = await this.columns();
    const bytes = new Uint8Array(await file.arrayBuffer());
    let parsed: string[][];
    try {
      parsed = extension === "csv"
        ? ImportCsv.parse(ImportCsv.decode(bytes))
        : ImportSpreadsheet.parse(bytes);
    } catch {
      throw new Error(`รูปแบบไฟล์ ${extension.toUpperCase()} ไม่ถูกต้องหรืออ่านไม่ได้`);
    }
    if (parsed.length < 2)
      throw new Error("ไฟล์ต้องมีหัวคอลัมน์และข้อมูลอย่างน้อย 1 แถว");
    onProgress?.({ stage: "validating", percent: 35 });
    parsed = ImportCsv.omitLegacyDateColumn(parsed);
    const { mapped, missingRequired, duplicates } = ImportCsv.selectColumns(parsed[0], columns);
    const issues = [
      missingRequired.length &&
        `ขาดคอลัมน์ที่จำเป็น: ${describeColumns(missingRequired)}`,
      duplicates.length &&
        `ซ้ำ: ${describeColumns(duplicates)}`,
    ].filter(Boolean);
    if (issues.length)
      throw new Error(`หัวคอลัมน์นำเข้าไม่ถูกต้อง (${issues.join("; ")})`);
    if (!mapped.length)
      throw new Error("ไม่พบคอลัมน์ที่ตรงกับฐานข้อมูลในไฟล์");
    const headers = mapped.map(({ name }) => name);
    const columnByName = new Map(
      columns.map((column) => [column.name, column]),
    );
    const toValues = (row: string[], index: number) => {
      return mapped.map(({ name, index: fieldIndex }) => {
        const raw = row[fieldIndex] ?? "";
        const column = columnByName.get(name)!;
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
          const number = ImportNumber.parse(value);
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
          const date = ImportDate.normalize(value);
          if (!date)
            throw new Error(
              `แถว ${index + 2}: ${column.name} เป็นวันที่ไม่ถูกต้อง (${value})`,
            );
          return date;
        }
        return value;
      });
    };
    const connection = await dbPool.getConnection();
    try {
      await connection.beginTransaction();
      const totalRows = parsed.length - 1;
      onProgress?.({ stage: "saving", percent: 40, processedRows: 0, totalRows });
      const [insert] = await connection.query<ResultSetHeader>(
        `INSERT INTO ${batchTable} (name, row_count) VALUES (?, ?)`,
        [name, totalRows],
      );
      const fieldSql = [...headers.map(quote), quote(batchColumn)].join(", ");
      const placeholders = `(${headers.map(() => "?").join(", ")}, ?)`;
      let lastPercent = 40;
      for (let index = 1; index < parsed.length; index += 100) {
        const batch = parsed.slice(index, index + 100).map((row, offset) => toValues(row, index + offset - 1));
        await connection.query(
          `INSERT INTO ${materialTable} (${fieldSql}) VALUES ${batch.map(() => placeholders).join(", ")}`,
          batch.flatMap((row) => [...row, insert.insertId]),
        );
        const processedRows = Math.min(index + batch.length - 1, totalRows);
        const percent = 40 + Math.floor((processedRows / totalRows) * 59);
        if (percent > lastPercent || processedRows === totalRows) {
          onProgress?.({ stage: "saving", percent, processedRows, totalRows });
          lastPercent = percent;
        }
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
