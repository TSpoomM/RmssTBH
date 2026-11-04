import type { RowDataPacket } from "mysql2";
import type { ImportProgress } from "@/src/core/models/import/importProgress.model";

import { UserError } from "@/src/lib/userError";
import { dbPool } from "@/src/lib/db";
import { ImportCsv } from "@/src/lib/importCsv";
import { ImportDate } from "@/src/lib/importDate";
import { ImportNumber } from "@/src/lib/importNumber";
import { ImportSpreadsheet } from "@/src/lib/importSpreadsheet";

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
  onProgress?.({ stage: "validating", percent: 35 });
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

      return value;
    });

  return {
    headers: mapped.map(({ name }) => name),
    rows: parsed.slice(1).map((row, index) => toValues(row, index)),
  };
};
