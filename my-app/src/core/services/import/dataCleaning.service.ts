import type { PoolConnection, RowDataPacket } from "mysql2/promise";
import type {
  DataCleaningGroup,
  DataCleaningGroupKind,
  DataCleaningPreview,
} from "@/src/core/models/import/dataCleaning.model";

import { dbPool } from "@/src/lib/db";
import { clearQueryCache } from "@/src/lib/queryCache";
import {
  batchExpression,
  cancelledDrcLineQuery,
  districtExpression,
  materialTableName,
  documentDateColumnName,
  grossWeightColumnName,
  provinceExpression,
  quantityColumnName,
  unusedBatchPredicate,
  usedBatchPredicate,
} from "@/src/core/services/summary/sql";

type CancelledLineRow = RowDataPacket & {
  rmss_record_id: number;
  quantity: number;
  wholeBatch: number;
};

type GroupSummaryRow = RowDataPacket & {
  duplicateGroups: number | string;
  duplicateLines: number | string;
  positiveLines: number | string;
  negativeLines: number | string;
  groupsWithCancellations: number | string;
  fullyCancelledGroups: number | string;
};

type LineCountRow = RowDataPacket & {
  negativeLines: number | string | null;
  unusedBatchLines: number | string | null;
};
type RecordIdRow = RowDataPacket & { rmss_record_id: number };
type ImportCountRow = RowDataPacket & {
  importId: number;
  lineCount: number | string;
};
type GroupKeyRow = RowDataPacket & {
  batch: string;
  province: string | null;
  district: string | null;
};
type GroupLineRow = GroupKeyRow & {
  id: number;
  provinceLocal: string | null;
  districtLocal: string | null;
  documentDate: string | null;
  vendorName: string | null;
  quantity: number | string;
  grossWeight: number | string;
};

const materialTable = `\`${materialTableName}\``;
const quantity = `\`${quantityColumnName}\``;
const grossWeight = `\`${grossWeightColumnName}\``;
const groupKindFilters: Record<DataCleaningGroupKind, string> = {
  fullyCancelled: `SUM(${quantity} < 0) > 0 AND SUM(${quantity}) = 0`,
  partiallyCancelled: `SUM(${quantity} < 0) > 0 AND SUM(${quantity}) <> 0`,
  uncancelled: `SUM(${quantity} < 0) = 0`,
};

// Removes the purchase lines that cancellations reverse, using the same rule
// as %DRC (see `cancelledDrcLineQuery`), so every page sees the cleaned data.
// Lines of unused batches are removed too and left out of the groups.
export class DataCleaningService {
  async preview(): Promise<DataCleaningPreview> {
    const [[[groups]], [[counts]], cancelled] = await Promise.all([
      dbPool.query<GroupSummaryRow[]>(`
        SELECT
          COUNT(*) AS duplicateGroups,
          COALESCE(SUM(lineCount), 0) AS duplicateLines,
          COALESCE(SUM(positiveLines), 0) AS positiveLines,
          COALESCE(SUM(negativeLines), 0) AS negativeLines,
          COALESCE(SUM(negativeLines > 0), 0) AS groupsWithCancellations,
          COALESCE(SUM(negativeLines > 0 AND netQuantity = 0), 0) AS fullyCancelledGroups
        FROM (
          SELECT
            COUNT(*) AS lineCount,
            SUM(${quantity} > 0) AS positiveLines,
            SUM(${quantity} < 0) AS negativeLines,
            SUM(${quantity}) AS netQuantity
          FROM ${materialTable}
          WHERE ${batchExpression} IS NOT NULL AND ${usedBatchPredicate}
          GROUP BY ${batchExpression}, ${provinceExpression}, ${districtExpression}
          HAVING COUNT(*) > 1
        ) AS batch_group
      `),
      dbPool.query<LineCountRow[]>(`
        SELECT
          SUM(${quantity} < 0 AND ${usedBatchPredicate}) AS negativeLines,
          SUM(COALESCE(${unusedBatchPredicate}, 0)) AS unusedBatchLines
        FROM ${materialTable}
      `),
      this.findCancelledLines(dbPool),
    ]);
    const removableNegativeLines = cancelled.filter(
      (line) => line.quantity < 0,
    ).length;

    return {
      duplicateGroups: Number(groups.duplicateGroups),
      duplicateLines: Number(groups.duplicateLines),
      positiveLines: Number(groups.positiveLines),
      negativeLines: Number(groups.negativeLines),
      groupsWithCancellations: Number(groups.groupsWithCancellations),
      fullyCancelledGroups: Number(groups.fullyCancelledGroups),
      fullyCancelledLines: cancelled.filter((line) => line.wholeBatch).length,
      pairedLines: cancelled.filter((line) => !line.wholeBatch).length,
      removablePositiveLines: cancelled.length - removableNegativeLines,
      removableNegativeLines,
      remainingNegativeLines:
        Number(counts.negativeLines ?? 0) - removableNegativeLines,
      unusedBatchLines: Number(counts.unusedBatchLines ?? 0),
    };
  }

  // Every line of the repeated groups of one kind, marking the lines a clean
  // would remove.
  async groups(kind: DataCleaningGroupKind): Promise<DataCleaningGroup[]> {
    const [groupRows] = await dbPool.query<GroupKeyRow[]>(`
      SELECT
        ${batchExpression} AS batch,
        ${provinceExpression} AS province,
        ${districtExpression} AS district
      FROM ${materialTable}
      WHERE ${batchExpression} IS NOT NULL AND ${usedBatchPredicate}
      GROUP BY ${batchExpression}, ${provinceExpression}, ${districtExpression}
      HAVING COUNT(*) > 1 AND ${groupKindFilters[kind]}
    `);

    if (!groupRows.length) return [];
    const groupKey = (row: GroupKeyRow) =>
      JSON.stringify([row.batch, row.province, row.district]);
    const groupKeys = new Set(groupRows.map(groupKey));
    const batches = [...new Set(groupRows.map((row) => row.batch))];

    // Joining the grouped keys back is very slow on MariaDB 10.4, so the
    // lines are fetched by batch and the area is matched here instead.
    const [[rows], cancelled] = await Promise.all([
      dbPool.query<GroupLineRow[]>(
        `
        SELECT
          material.rmss_record_id AS id,
          ${batchExpression} AS batch,
          ${provinceExpression} AS province,
          NULLIF(TRIM(material.\`Province Name Local\`), '') AS provinceLocal,
          ${districtExpression} AS district,
          NULLIF(TRIM(material.\`District Name Local\`), '') AS districtLocal,
          DATE_FORMAT(material.\`${documentDateColumnName}\`, '%Y-%m-%d') AS documentDate,
          NULLIF(TRIM(material.\`Vendor Name\`), '') AS vendorName,
          material.${quantity} AS quantity,
          material.${grossWeight} AS grossWeight
        FROM ${materialTable} AS material
        WHERE ${batchExpression} IN (${batches.map(() => "?").join(", ")})
        ORDER BY batch, province, district, documentDate, id
      `,
        batches,
      ),
      kind === "partiallyCancelled"
        ? this.findCancelledLines(dbPool)
        : Promise.resolve([]),
    ]);
    const cancelledIds = new Set(cancelled.map((line) => line.rmss_record_id));
    const groups = new Map<string, DataCleaningGroup>();

    rows.forEach((row) => {
      const key = groupKey(row);

      if (!groupKeys.has(key)) return;
      const group = groups.get(key) ?? {
        batch: row.batch,
        province: row.province,
        provinceLocal: row.provinceLocal,
        district: row.district,
        districtLocal: row.districtLocal,
        netQuantity: 0,
        netGrossWeight: 0,
        lines: [],
      };
      const line = {
        id: Number(row.id),
        documentDate: row.documentDate,
        vendorName: row.vendorName,
        quantity: Number(row.quantity),
        grossWeight: Number(row.grossWeight),
        removed: kind === "fullyCancelled" || cancelledIds.has(Number(row.id)),
      };

      group.netQuantity += line.quantity;
      group.netGrossWeight += line.grossWeight;
      group.lines.push(line);
      groups.set(key, group);
    });

    return [...groups.values()];
  }

  // Deletes the cancelled lines and the unused batches, and lowers each
  // import's row count to match.
  async clean() {
    const connection = await dbPool.getConnection();

    try {
      await connection.beginTransaction();
      const [unusedRows] = await connection.query<RecordIdRow[]>(
        `SELECT rmss_record_id FROM ${materialTable} WHERE ${unusedBatchPredicate}`,
      );
      const ids = [
        ...(await this.findCancelledLines(connection)).map(
          (line) => line.rmss_record_id,
        ),
        ...unusedRows.map((row) => Number(row.rmss_record_id)),
      ];

      if (ids.length) {
        const idList = ids.join(", ");
        const [imports] = await connection.query<ImportCountRow[]>(
          `SELECT rmss_import_batch_id AS importId, COUNT(*) AS lineCount
           FROM ${materialTable} WHERE rmss_record_id IN (${idList})
           GROUP BY rmss_import_batch_id`,
        );

        await connection.query(
          `DELETE FROM ${materialTable} WHERE rmss_record_id IN (${idList})`,
        );
        for (const { importId, lineCount } of imports) {
          await connection.query(
            "UPDATE `tb_material_imports` SET row_count = GREATEST(row_count - ?, 0) WHERE id = ?",
            [Number(lineCount), importId],
          );
        }
      }
      await connection.commit();
      clearQueryCache();

      return ids.length;
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  }

  private async findCancelledLines(db: Pick<PoolConnection, "query">) {
    const [rows] = await db.query<CancelledLineRow[]>(cancelledDrcLineQuery);

    return rows.map((row) => ({
      rmss_record_id: Number(row.rmss_record_id),
      quantity: Number(row.quantity),
      wholeBatch: Boolean(Number(row.wholeBatch)),
    }));
  }
}
