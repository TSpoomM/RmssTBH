import type { PoolConnection } from "mysql2/promise";
import type { RowDataPacket } from "mysql2";
import type { ImportProgress } from "@/src/core/models/import/importProgress.model";

import { UserError } from "@/src/lib/userError";
import { dbPool } from "@/src/lib/db";
import { ImportCsv } from "@/src/lib/importCsv";
import { ImportDate } from "@/src/lib/importDate";
import { ImportNumber } from "@/src/lib/importNumber";
import { ImportSpreadsheet } from "@/src/lib/importSpreadsheet";
import { ImportTime } from "@/src/lib/importTime";

export type ImportColumn = RowDataPacket & {
  name: string;
  type: string;
  nullable: "YES" | "NO";
  defaultValue: string | number | null;
  extraInfo: string;
};

export type ImportedRows = {
  /** Table columns, in the order of each row's values. */
  headers: string[];
  rows: unknown[][];
};

/**
 * Lets the event loop run, so progress already sent reaches the browser
 * before the next long synchronous step.
 */
export const yieldToEventLoop = () =>
  new Promise<void>((resolve) => setImmediate(resolve));

/** Rows checked between progress updates while validating. */
const validateChunk = 5000;

const integerTypes = ["int", "bigint", "tinyint", "smallint", "mediumint"];
const numberTypes = [...integerTypes, "double", "float", "decimal"];

export const quoteColumn = (name: string) =>
  `\`${name.replaceAll("`", "``")}\``;

export const describeColumns = (names: string[]) =>
  `${names.slice(0, 5).join(", ")}${names.length > 5 ? ` และอีก ${names.length - 5} คอลัมน์` : ""}`;

/** The columns a file may fill: everything except generated and skipped ones. */
export const readTableColumns = async (
  table: string,
  skipped: string[] = [],
) => {
  const [rows] = await dbPool.query<ImportColumn[]>(
    "SELECT COLUMN_NAME AS name, DATA_TYPE AS type, IS_NULLABLE AS nullable, COLUMN_DEFAULT AS defaultValue, EXTRA AS extraInfo FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? ORDER BY ORDINAL_POSITION",
    [table],
  );

  return rows.filter(
    (row) =>
      !skipped.includes(row.name) &&
      !/(auto_increment|generated)/i.test(row.extraInfo ?? ""),
  );
};

/**
 * Reads a CSV or Excel file and converts each row to values for the matching
 * table columns, checking required columns, numbers and dates. `required`
 * names columns the file must carry even when the table allows NULL; their
 * cells may still be empty where the table allows it.
 */
export const readImportFile = async (
  file: File,
  columns: ImportColumn[],
  onProgress?: (progress: ImportProgress) => void,
  required: string[] = [],
): Promise<ImportedRows> => {
  const extension = file.name.toLowerCase().match(/\.(csv|xlsx|xls)$/)?.[1];

  if (!extension) throw new UserError("รองรับเฉพาะไฟล์ .csv, .xlsx และ .xls");
  if (file.size === 0) throw new UserError("ไฟล์ว่าง ไม่สามารถนำเข้าได้");
  onProgress?.({ stage: "reading", percent: 20 });
  // Parsing blocks until done, so the "reading" update is flushed first.
  await yieldToEventLoop();
  const bytes = new Uint8Array(await file.arrayBuffer());
  let parsed: string[][];

  try {
    parsed =
      extension === "csv"
        ? ImportCsv.parse(ImportCsv.decode(bytes))
        : ImportSpreadsheet.parse(bytes);
  } catch {
    throw new UserError(
      `รูปแบบไฟล์ ${extension.toUpperCase()} ไม่ถูกต้องหรืออ่านไม่ได้`,
    );
  }
  if (parsed.length < 2)
    throw new UserError("ไฟล์ต้องมีหัวคอลัมน์และข้อมูลอย่างน้อย 1 แถว");
  const totalRows = parsed.length - 1;

  onProgress?.({
    stage: "validating",
    percent: 25,
    processedRows: 0,
    totalRows,
  });
  await yieldToEventLoop();
  parsed = ImportCsv.omitLegacyDateColumn(parsed);
  const { mapped, missingRequired, duplicates } = ImportCsv.selectColumns(
    parsed[0],
    columns,
  );
  const missing = [
    ...missingRequired,
    ...required.filter(
      (name) =>
        !missingRequired.includes(name) &&
        !mapped.some((column) => column.name === name),
    ),
  ];
  const issues = [
    missing.length && `ขาดคอลัมน์ที่จำเป็น: ${describeColumns(missing)}`,
    duplicates.length && `ซ้ำ: ${describeColumns(duplicates)}`,
  ].filter(Boolean);

  if (issues.length)
    throw new UserError(`หัวคอลัมน์นำเข้าไม่ถูกต้อง (${issues.join("; ")})`);
  if (!mapped.length)
    throw new UserError("ไม่พบคอลัมน์ที่ตรงกับฐานข้อมูลในไฟล์");
  const columnByName = new Map(columns.map((column) => [column.name, column]));
  const toValues = (row: string[], index: number) =>
    mapped.map(({ name, index: fieldIndex }) => {
      const column = columnByName.get(name)!;
      const value = (row[fieldIndex] ?? "").trim();

      if (!value) {
        if (column.nullable === "NO")
          throw new UserError(`แถว ${index + 2}: ${column.name} ต้องมีค่า`);

        return null;
      }
      if (numberTypes.includes(column.type)) {
        const number = ImportNumber.parse(value);

        if (number === null)
          throw new UserError(
            `แถว ${index + 2}: ${column.name} ต้องเป็นตัวเลขที่ถูกต้อง (ค่าในไฟล์: ${value.slice(0, 80)})`,
          );
        if (integerTypes.includes(column.type) && !Number.isInteger(number))
          throw new UserError(
            `แถว ${index + 2}: ${column.name} เป็นทศนิยม (${value}) แต่คอลัมน์ในฐานข้อมูลยังเป็นจำนวนเต็ม`,
          );

        return number;
      }
      if (column.type === "date") {
        const date = ImportDate.normalize(value);

        if (!date)
          throw new UserError(
            `แถว ${index + 2}: ${column.name} เป็นวันที่ไม่ถูกต้อง (${value})`,
          );

        return date;
      }
      if (column.type === "time") {
        const time = ImportTime.normalize(value);

        if (!time)
          throw new UserError(
            `แถว ${index + 2}: ${column.name} เป็นเวลาไม่ถูกต้อง (${value})`,
          );

        return time;
      }

      return value;
    });

  const rows: unknown[][] = new Array(totalRows);

  for (let start = 0; start < totalRows; start += validateChunk) {
    const end = Math.min(start + validateChunk, totalRows);

    for (let index = start; index < end; index += 1)
      rows[index] = toValues(parsed[index + 1], index);
    onProgress?.({
      stage: "validating",
      percent: 25 + Math.floor((end / totalRows) * 15),
      processedRows: end,
      totalRows,
    });
    await yieldToEventLoop();
  }

  return { headers: mapped.map(({ name }) => name), rows };
};

/** Values per INSERT: large enough for few round trips, well under the packet limit. */
const valuesPerInsert = 60_000;

/**
 * Inserts the rows in multi-row INSERTs on the given connection (inside the
 * caller's transaction), reporting saving progress from 40% to 99%.
 * `extra` values are appended to every row, such as the import batch id.
 */
export const insertImportRows = async (
  connection: PoolConnection,
  table: string,
  headers: string[],
  rows: unknown[][],
  options: {
    extraColumns?: string[];
    extra?: unknown[];
    onProgress?: (progress: ImportProgress) => void;
  } = {},
) => {
  const { extraColumns = [], extra = [], onProgress } = options;
  const totalRows = rows.length;
  const columns = [...headers, ...extraColumns];
  const fieldSql = columns.map(quoteColumn).join(", ");
  const placeholders = `(${columns.map(() => "?").join(", ")})`;
  const chunk = Math.max(100, Math.floor(valuesPerInsert / columns.length));

  onProgress?.({ stage: "saving", percent: 40, processedRows: 0, totalRows });
  for (let index = 0; index < totalRows; index += chunk) {
    const batch = rows.slice(index, index + chunk);
    const values: unknown[] = [];

    batch.forEach((row) => values.push(...row, ...extra));
    await connection.query(
      `INSERT INTO ${table} (${fieldSql}) VALUES ${batch.map(() => placeholders).join(", ")}`,
      values,
    );
    const processedRows = index + batch.length;

    onProgress?.({
      stage: "saving",
      percent: 40 + Math.floor((processedRows / totalRows) * 59),
      processedRows,
      totalRows,
    });
  }
};
