import type { RowDataPacket } from "mysql2";
import type { Pool, PoolConnection } from "mysql2/promise";

import { qualityTests, testSummaryColumn } from "./labTests";
import {
  areaColumns,
  areaSourceColumns,
  batchKeyColumnName,
  cancelledDrcLineQuery,
  drcCancelledColumnName,
  drcLineCountColumnName,
  drcQuantityColumnName,
  drcWeightColumnName,
  documentSummaryTableName,
  lineCountColumnName,
  lineDrcExpression,
  materialAreaRevisionQuery,
  materialAreaTableName,
  materialRevisionQuery,
  materialTableName,
  quantityColumnName,
  summaryStateTableName,
  summaryTableName,
  purchaseBatchPredicate,
} from "./sql";

import { dbPool } from "@/src/lib/db";

type RevisionRow = RowDataPacket & {
  batchCount: number | string;
  latestBatchId: number | string;
  batchIdSum: number | string;
  rowCountSum: number | string;
};

type AreaRevisionRow = RowDataPacket & {
  firstAreaRowId: number | string;
  latestAreaRowId: number | string;
};

type StateRow = RowDataPacket & { revision: string };

type IdRow = RowDataPacket & { rmss_record_id: number };

const quote = (column: string) => `\`${column}\``;

// The columns summary rows are keyed by. Grouping by the raw values keeps
// every dashboard expression (TRIM, the factory code, the month) and filter
// working on the summaries exactly as on the lines.
const sharedKeyColumns = [
  "Document Date",
  "Name 1",
  "Material Description",
  areaColumns.province,
  areaColumns.district,
  areaColumns.subdistrict,
  "Vendor",
  "Vendor Name",
];

const drcLine = `${quote(drcCancelledColumnName)} = 0 AND ${lineDrcExpression} BETWEEN 1 AND 100`;
const quantity = quote(quantityColumnName);

const lineTotals: [column: string, expression: string][] = [
  [quote(lineCountColumnName), "COUNT(*)"],
  [quantity, `SUM(${quantity})`],
];

const buildInsertSql = (
  table: string,
  keys: string[],
  totals: [column: string, expression: string][],
) => {
  const keyColumns = keys.map(quote);

  return `
    INSERT INTO ${quote(table)} (
      ${[...keyColumns, ...totals.map(([column]) => column)].join(", ")}
    )
    SELECT ${[...keyColumns, ...totals.map(([, expression]) => expression)].join(",\n      ")}
    FROM ${quote(materialTableName)}
    WHERE ${purchaseBatchPredicate}
    GROUP BY ${keyColumns.join(", ")}
  `;
};

// Merged (193) batch lines are left out of both summaries, so every
// dashboard counts each purchase once.
// Volumes and %DRC by day: small, and growing with the days and vendors
// bought from rather than with the lines. The local names feed the filter.
const buildSummarySql = buildInsertSql(
  summaryTableName,
  [
    ...sharedKeyColumns,
    areaColumns.provinceLocal,
    areaColumns.districtLocal,
    areaColumns.subdistrictLocal,
  ],
  [
    ...lineTotals,
    [
      quote(drcLineCountColumnName),
      `SUM(CASE WHEN ${drcLine} THEN 1 ELSE 0 END)`,
    ],
    [
      quote(drcQuantityColumnName),
      `SUM(CASE WHEN ${drcLine} THEN ${quantity} END)`,
    ],
    [
      quote(drcWeightColumnName),
      `SUM(CASE WHEN ${drcLine} THEN ${lineDrcExpression} * ${quantity} END)`,
    ],
  ],
);

// A test's reading on a line that counts: cancelled lines (a purchase and the
// negative line cancelling it) are dropped, so every line left has a positive
// quantity to weight its reading by.
const testReading = (expression: string) =>
  `CASE WHEN ${quote(drcCancelledColumnName)} = 0 THEN ${expression} END`;

// Lab tests also by material document, as the quality pages count tested
// documents. A document's lines can come from several areas, so it cannot be
// folded into the daily summary. Each test keeps reading × quantity and the
// quantity, so any grouping can rebuild the quantity-weighted average.
const buildDocumentSummarySql = buildInsertSql(
  documentSummaryTableName,
  [...sharedKeyColumns, "Material Document"],
  [
    ...lineTotals,
    ...qualityTests.flatMap(({ key, expression }): [string, string][] => {
      const reading = testReading(expression);

      return [
        [testSummaryColumn(key, "sum"), `SUM(${reading} * ${quantity})`],
        [
          testSummaryColumn(key, "qty"),
          `SUM(CASE WHEN ${reading} IS NOT NULL THEN ${quantity} END)`,
        ],
        [testSummaryColumn(key, "count"), `COUNT(${reading})`],
      ];
    }),
  ],
);

/**
 * The version of how the summaries are built. Bump it whenever their columns
 * or formulas change: the revision then changes too, so the summaries are
 * rebuilt and every cached result is dropped, without restarting the server.
 * 2: quantity-weighted lab tests (`test_*_qty`), cancelled lines left out.
 * 3: cancellations paired by entry time.
 * 4: areas from `tb_materials_batch` (the `batch_*` columns).
 */
const summaryFormat = 4;

export const readMaterialRevision = async (
  db: Pick<Pool | PoolConnection, "query">,
) => {
  const [[[row]], [[area]]] = await Promise.all([
    db.query<RevisionRow[]>(materialRevisionQuery),
    db.query<AreaRevisionRow[]>(materialAreaRevisionQuery),
  ]);

  return `${row.batchCount}:${row.latestBatchId}:${row.batchIdSum}:${row.rowCountSum}:a${area.firstAreaRowId}-${area.latestAreaRowId}:f${summaryFormat}`;
};

// Copies each line's area from its batch in `tb_materials_batch` into the
// `batch_*` columns (see `areaColumns` in sql.ts). A batch with several rows
// there takes its latest one; lines whose batch is missing get no area.
// Only lines whose area changes are written.
const copyBatchAreas = async (connection: PoolConnection) => {
  const keys = Object.keys(areaColumns) as (keyof typeof areaColumns)[];
  const batchKey = quote(batchKeyColumnName);

  await connection.query(`
    UPDATE ${quote(materialTableName)} AS line
    LEFT JOIN (
      SELECT ${batchKey} AS batchKey, MAX(rmss_record_id) AS id
      FROM ${quote(materialAreaTableName)}
      WHERE ${batchKey} IS NOT NULL
      GROUP BY ${batchKey}
    ) AS latest ON latest.batchKey = line.${batchKey}
    LEFT JOIN ${quote(materialAreaTableName)} AS area ON area.rmss_record_id = latest.id
    SET ${keys
      .map(
        (key) =>
          `line.${quote(areaColumns[key])} = area.${quote(areaSourceColumns[key])}`,
      )
      .join(", ")}
    WHERE NOT (${keys
      .map(
        (key) =>
          `line.${quote(areaColumns[key])} <=> area.${quote(areaSourceColumns[key])}`,
      )
      .join(" AND ")})
  `);
};

const markCancelledLines = async (connection: PoolConnection) => {
  const [cancelled] = await connection.query<IdRow[]>(cancelledDrcLineQuery);
  const ids = cancelled.map((row) => Number(row.rmss_record_id));
  const flag = quote(drcCancelledColumnName);

  await connection.query(
    `UPDATE ${quote(materialTableName)} SET ${flag} = 0 WHERE ${flag} <> 0`,
  );
  for (let index = 0; index < ids.length; index += 1000) {
    await connection.query(
      `UPDATE ${quote(materialTableName)} SET ${flag} = 1 WHERE rmss_record_id IN (${ids.slice(index, index + 1000).join(", ")})`,
    );
  }
};

// Marks the cancelled lines and rebuilds both summaries in one transaction,
// so readers keep the previous ones until the new ones are complete. Returns
// the revision they were built from.
export const rebuildMaterialSummary = async () => {
  const connection = await dbPool.getConnection();

  try {
    await connection.beginTransaction();
    const revision = await readMaterialRevision(connection);

    await copyBatchAreas(connection);
    await markCancelledLines(connection);
    await connection.query(`DELETE FROM ${quote(summaryTableName)}`);
    await connection.query(buildSummarySql);
    await connection.query(`DELETE FROM ${quote(documentSummaryTableName)}`);
    await connection.query(buildDocumentSummarySql);
    await connection.query(
      `INSERT INTO ${quote(summaryStateTableName)} (id, revision, built_at)
       VALUES (1, ?, NOW())
       ON DUPLICATE KEY UPDATE revision = VALUES(revision), built_at = VALUES(built_at)`,
      [revision],
    );
    await connection.commit();

    return revision;
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
};

let readyRevision: string | null = null;
let refreshing: Promise<void> | null = null;

const readBuiltRevision = async (db: Pick<PoolConnection, "query">) => {
  const [[state]] = await db.query<StateRow[]>(
    `SELECT revision FROM ${quote(summaryStateTableName)} WHERE id = 1`,
  );

  return state?.revision ?? null;
};

// Other app processes (or the dev server) share the database, so a named lock
// lets one of them rebuild while the rest wait and then find it done.
const refresh = async () => {
  const current = await readMaterialRevision(dbPool);

  if ((await readBuiltRevision(dbPool)) === current) {
    readyRevision = current;

    return;
  }
  const connection = await dbPool.getConnection();

  try {
    await connection.query("SELECT GET_LOCK(?, 600)", [summaryTableName]);
    const latest = await readMaterialRevision(connection);

    readyRevision =
      (await readBuiltRevision(connection)) === latest
        ? latest
        : await rebuildMaterialSummary();
  } finally {
    await connection.query("SELECT RELEASE_LOCK(?)", [summaryTableName]);
    connection.release();
  }
};

/**
 * Makes sure the summary matches `revision`, rebuilding it once if imports
 * changed since it was built, including changes made outside the app. Callers
 * share one rebuild; a few retries cover imports landing during a rebuild.
 */
export const ensureMaterialSummary = async (revision: string) => {
  for (let attempt = 0; attempt < 3 && readyRevision !== revision; attempt++) {
    refreshing ??= refresh().finally(() => {
      refreshing = null;
    });
    await refreshing;
  }
};
