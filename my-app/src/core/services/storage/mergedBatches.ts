import type { RowDataPacket } from "mysql2";
import type { StorageQualityKey } from "@/src/core/models/storage";
import type {
  BatchMergeSource,
  MergedBatchTest,
} from "@/src/core/domain/storage/mergedBatches";

import {
  batchMergeTableName,
  mergedBatchKeyColumn,
  mergedBatchTestTableName,
  originalBatchColumn,
  originalBatchQuantityColumn,
  sampleNumberColumn,
} from "./sql";

import { dbPool } from "@/src/lib/db";
import { toNumber } from "@/src/lib/formatters";
import { storageQualityKeys } from "@/src/core/domain/storage/quality";
import {
  batchKeyColumnName,
  factoryCodeExpression,
  quantityColumnName,
} from "@/src/core/services/dashboard/sql";

type TableRow = RowDataPacket & { name: string };
type SourceRow = RowDataPacket & {
  mergedBatch: string;
  originalBatch: string | null;
  originalQuantity: number | string | null;
  mergedQuantity: number | string | null;
  grDate: string | null;
  material: string | null;
  plant: string | null;
  location: string | null;
};
type TestRow = RowDataPacket &
  Record<StorageQualityKey, number | string | null> & {
    batch: string;
    sampleNumber: number | string | null;
    quantity: number | string | null;
    materialDescription: string | null;
    factoryCode: string | null;
  };

const column = (name: string) => `\`${name}\``;
// Lab columns of the merged batch tests; %DRC is the file's own reading.
const testColumns: Record<StorageQualityKey, string> = {
  drc: "DRC",
  dirt: "Dirt",
  n2: "N2",
  p0: "P0",
  p30: "P30",
  pri: "PRI",
  mv: "MV",
  ash: "Ash",
};
/** Closings followed back from a stored batch, far more than happen in practice. */
const maxLayers = 20;
const placeholders = (values: unknown[]) => values.map(() => "?").join(", ");

const readTables = async () => {
  const [rows] = await dbPool.query<TableRow[]>(
    `SELECT TABLE_NAME AS name FROM INFORMATION_SCHEMA.TABLES
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME IN (?, ?)`,
    [batchMergeTableName, mergedBatchTestTableName],
  );

  return new Set(rows.map((row) => row.name));
};

// Each batch's original batches, followed back through every closing.
const readSources = async (batches: string[]) => {
  const sources = new Map<string, BatchMergeSource[]>();
  const looked = new Set<string>();
  let next = [...new Set(batches.map((batch) => batch.toUpperCase()))];

  for (let layer = 0; layer < maxLayers && next.length; layer += 1) {
    next.forEach((batch) => looked.add(batch));
    const [rows] = await dbPool.query<SourceRow[]>(
      `
        SELECT ${column(mergedBatchKeyColumn)} AS mergedBatch,
          NULLIF(TRIM(${column(originalBatchColumn)}), '') AS originalBatch,
          ${column(originalBatchQuantityColumn)} AS originalQuantity,
          \`Quantity\` AS mergedQuantity,
          DATE_FORMAT(\`GR Date\`, '%Y-%m-%d') AS grDate,
          NULLIF(TRIM(\`Material\`), '') AS material,
          NULLIF(TRIM(\`Plant\`), '') AS plant,
          NULLIF(TRIM(\`Storage Location\`), '') AS location
        FROM ${column(batchMergeTableName)}
        WHERE ${column(mergedBatchKeyColumn)} IN (${placeholders(next)})
      `,
      next,
    );
    const found: string[] = [];

    rows.forEach((row) => {
      if (!row.originalBatch) return;
      const key = row.mergedBatch.toUpperCase();
      const list = sources.get(key) ?? [];

      list.push({
        originalBatch: row.originalBatch,
        originalQuantity: toNumber(row.originalQuantity),
        mergedQuantity:
          row.mergedQuantity === null ? null : toNumber(row.mergedQuantity),
        grDate: row.grDate,
        material: row.material,
        plant: row.plant,
        location: row.location,
      });
      sources.set(key, list);
      found.push(row.originalBatch.toUpperCase());
    });
    next = [...new Set(found)].filter((batch) => !looked.has(batch));
  }

  return { sources, looked: [...looked] };
};

// Each batch's results from its latest sample: Sample Number counts the
// closings, so the highest one was measured after the last. Values of 0 are
// untested, as in the purchase lines.
const readTests = async (batches: string[]) => {
  const tests = new Map<string, MergedBatchTest>();
  const factories = new Map<string, string>();

  if (!batches.length) return { tests, factories };
  const [rows] = await dbPool.query<TestRow[]>(
    `
      SELECT ${column(batchKeyColumnName)} AS batch,
        ${column(sampleNumberColumn)} AS sampleNumber,
        \`${quantityColumnName}\` AS quantity,
        NULLIF(TRIM(\`Material Description\`), '') AS materialDescription,
        ${factoryCodeExpression} AS factoryCode,
        ${storageQualityKeys.map((key) => `NULLIF(${column(testColumns[key])}, 0) AS ${key}`).join(",\n        ")}
      FROM ${column(mergedBatchTestTableName)}
      WHERE ${column(batchKeyColumnName)} IN (${placeholders(batches)})
    `,
    batches,
  );
  const latest = new Map<string, TestRow[]>();
  const sampleOf = (row: TestRow) =>
    row.sampleNumber === null ? -Infinity : toNumber(row.sampleNumber);

  rows.forEach((row) => {
    const key = row.batch.toUpperCase();
    const current = latest.get(key);

    if (!current || sampleOf(row) > sampleOf(current[0]))
      latest.set(key, [row]);
    else if (sampleOf(row) === sampleOf(current[0])) current.push(row);
  });
  latest.forEach((sampleRows, key) => {
    // The sample's reading, weighted by each row's quantity as on the
    // purchase side; a plain mean when the rows carry no quantity.
    const average = (key: StorageQualityKey) => {
      const readings = sampleRows
        .filter((row) => row[key] !== null)
        .map((row) => ({
          value: toNumber(row[key]),
          weight:
            row.quantity === null ? 0 : Math.max(toNumber(row.quantity), 0),
        }))
        // %DRC readings outside 1–100 are unusable, as for purchases.
        .filter(({ value }) => key !== "drc" || (value >= 1 && value <= 100));

      if (!readings.length) return null;
      const weight = readings.reduce((sum, reading) => sum + reading.weight, 0);

      return weight > 0
        ? readings.reduce(
            (sum, reading) => sum + reading.value * reading.weight,
            0,
          ) / weight
        : readings.reduce((sum, reading) => sum + reading.value, 0) /
            readings.length;
    };
    const quantities = sampleRows
      .map((row) => row.quantity)
      .filter((value) => value !== null);

    tests.set(key, {
      values: Object.fromEntries(
        storageQualityKeys.map((quality) => [quality, average(quality)]),
      ) as MergedBatchTest["values"],
      quantity: quantities.length
        ? Math.max(...quantities.map(toNumber))
        : null,
      materialDescription:
        sampleRows.find((row) => row.materialDescription)
          ?.materialDescription ?? null,
    });
    const factory = sampleRows.find((row) => row.factoryCode)?.factoryCode;

    if (factory) factories.set(key, factory);
  });

  return { tests, factories };
};

/**
 * What resolving the stored merged batches needs: their original batches
 * through every closing, their latest lab results, the factory those were
 * tested for, and the purchased batches at the bottom of the layers (whose
 * quality comes from the purchase lines). Empty until the tables exist.
 */
export const readMergedBatches = async (batches: string[]) => {
  const tables = await readTables();
  const { sources, looked } = tables.has(batchMergeTableName)
    ? await readSources(batches)
    : { sources: new Map<string, BatchMergeSource[]>(), looked: batches };
  const { tests, factories } = tables.has(mergedBatchTestTableName)
    ? await readTests([...new Set(looked.map((batch) => batch.toUpperCase()))])
    : { tests: new Map<string, MergedBatchTest>(), factories: new Map() };
  const purchasedOriginals = [
    ...new Set(
      [...sources.values()].flatMap((parts) =>
        parts.map((part) => part.originalBatch.toUpperCase()),
      ),
    ),
  ].filter((batch) => !sources.has(batch) && !tests.has(batch));

  return { sources, tests, factories, purchasedOriginals };
};
