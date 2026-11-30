import type { RowDataPacket } from "mysql2";
import type { BatchMergeSource } from "@/src/core/domain/storage/mergedBatches";

import {
  batchMergeTableName,
  mergedBatchKeyColumn,
  originalBatchColumn,
  originalBatchQuantityColumn,
} from "./sql";

import { dbPool } from "@/src/lib/db";
import { toNumber } from "@/src/lib/formatters";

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

const column = (name: string) => `\`${name}\``;
/** Closings followed back from a stored batch, far more than happen in practice. */
const maxLayers = 20;
const placeholders = (values: unknown[]) => values.map(() => "?").join(", ");

const hasMergeTable = async () => {
  const [rows] = await dbPool.query<TableRow[]>(
    `SELECT TABLE_NAME AS name FROM INFORMATION_SCHEMA.TABLES
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ?`,
    [batchMergeTableName],
  );

  return rows.length > 0;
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

  return sources;
};

/**
 * What resolving the stored merged batches needs: their original batches
 * through every closing, and the purchased batches at the bottom of the
 * layers, whose quality and factory come from the purchase lines. Empty
 * until `tb_batch_merges` exists.
 */
export const readMergedBatches = async (batches: string[]) => {
  const sources = (await hasMergeTable())
    ? await readSources(batches)
    : new Map<string, BatchMergeSource[]>();
  const purchasedOriginals = [
    ...new Set(
      [...sources.values()].flatMap((parts) =>
        parts.map((part) => part.originalBatch.toUpperCase()),
      ),
    ),
  ].filter((batch) => !sources.has(batch));

  return { sources, purchasedOriginals };
};
