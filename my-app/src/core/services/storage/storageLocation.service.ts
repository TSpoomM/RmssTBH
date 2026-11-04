import type { RowDataPacket } from "mysql2";
import type {
  StorageBatchModel,
  StorageLocationModel,
  StorageQualityKey,
  StorageQualityMinimum,
  StorageQualityValues,
} from "@/src/core/models/storage/storageLocation.model";

import {
  storageBatchColumn,
  storageLocationColumn,
  storageLocationNameColumn,
  storageLocationTableName,
  storagePlantColumn,
} from "./storageSql";

import { DrcSummaryService } from "@/src/core/services/summary/drc.service";
import {
  batchExpression,
  documentDateColumnName,
  materialExpression,
  quantityColumnName,
  sourceToken,
  validDrcPredicate,
} from "@/src/core/services/summary/sql";
import { dbPool } from "@/src/lib/db";
import { toNumber } from "@/src/lib/formatters";
import {
  meetsStorageMinimums,
  storageQualityKeys,
} from "@/src/lib/storageQuality";

type StoredBatchRow = RowDataPacket & {
  plant: string | null;
  location: string | null;
  name: string | null;
  batch: string;
};

type BatchQualityRow = RowDataPacket &
  Record<StorageQualityKey, number | string | null> & {
    batch: string;
    materialDescription: string | null;
    lastDocumentDate: string | null;
    volumeTon: number | string | null;
  };

const column = (name: string) => `\`${name}\``;
const quantity = column(quantityColumnName);
const labTests: Exclude<StorageQualityKey, "drc">[] = [
  "dirt",
  "n2",
  "p0",
  "p30",
  "pri",
  "mv",
  "ash",
];
const labColumns: Record<(typeof labTests)[number], string> = {
  dirt: "Dirt",
  n2: "N2",
  p0: "P0",
  p30: "P30",
  pri: "PRI",
  mv: "MV",
  ash: "Ash",
};

const emptyValues = (): StorageQualityValues =>
  Object.fromEntries(
    storageQualityKeys.map((key) => [key, null]),
  ) as StorageQualityValues;

// Volume-weighted, skipping batches without the value.
const averageValues = (batches: StorageBatchModel[]): StorageQualityValues => {
  const averages = emptyValues();

  storageQualityKeys.forEach((key) => {
    let weighted = 0;
    let weight = 0;

    batches.forEach(({ values, volumeTon }) => {
      const value = values[key];

      if (value === null || volumeTon <= 0) return;
      weighted += value * volumeTon;
      weight += volumeTon;
    });
    averages[key] = weight > 0 ? weighted / weight : null;
  });

  return averages;
};

// Answers "which storage location holds rubber of this quality": each stored
// batch takes the quality of its purchase lines (cancellations netted, as on
// the %DRC page, and narrowed by the dashboard filter), then batches are
// grouped by location.
export class StorageLocationService extends DrcSummaryService {
  async getLocations(
    minimums: StorageQualityMinimum[],
  ): Promise<StorageLocationModel[]> {
    // Stock changes outside the purchase imports, so it is read fresh.
    const [stored] = await dbPool.query<StoredBatchRow[]>(`
      SELECT
        TRIM(${column(storagePlantColumn)}) AS plant,
        TRIM(${column(storageLocationColumn)}) AS location,
        NULLIF(TRIM(${column(storageLocationNameColumn)}), '') AS name,
        TRIM(${column(storageBatchColumn)}) AS batch
      FROM ${column(storageLocationTableName)}
      WHERE NULLIF(TRIM(${column(storageBatchColumn)}), '') IS NOT NULL
    `);

    if (!stored.length) return [];

    const qualityByBatch = await this.getBatchQuality(
      stored.map((row) => row.batch),
    );
    const locations = new Map<
      string,
      StorageLocationModel & { qualityBatches: StorageBatchModel[] }
    >();

    stored.forEach((row) => {
      const key = JSON.stringify([row.plant, row.location]);
      const location = locations.get(key) ?? {
        plant: row.plant ?? "-",
        location: row.location ?? "-",
        name: row.name,
        batchCount: 0,
        qualityBatchCount: 0,
        batches: [],
        matchVolumeTon: 0,
        averages: emptyValues(),
        qualityBatches: [],
      };
      const batch = qualityByBatch.get(row.batch.toUpperCase());

      location.batchCount += 1;
      location.name ??= row.name;
      if (batch) location.qualityBatches.push(batch);
      locations.set(key, location);
    });

    return [...locations.values()]
      .map(({ qualityBatches, ...location }) => {
        const batches = qualityBatches
          .filter((batch) => meetsStorageMinimums(batch.values, minimums))
          .sort((first, second) => second.volumeTon - first.volumeTon);

        return {
          ...location,
          qualityBatchCount: qualityBatches.length,
          batches,
          matchVolumeTon: batches.reduce(
            (total, batch) => total + batch.volumeTon,
            0,
          ),
          averages: averageValues(batches),
        };
      })
      .filter((location) => location.batches.length > 0)
      .sort(
        (first, second) =>
          second.batches.length - first.batches.length ||
          second.matchVolumeTon - first.matchVolumeTon,
      );
  }

  // Batches are passed as constants: MariaDB matches a long IN list quickly,
  // while joining the grouped lines back to the stock table is very slow.
  private async getBatchQuality(batches: string[]) {
    const [rows] = await this.query<BatchQualityRow[]>(
      `
        SELECT
          ${batchExpression} AS batch,
          MIN(${materialExpression}) AS materialDescription,
          DATE_FORMAT(MAX(${column(documentDateColumnName)}), '%Y-%m-%d') AS lastDocumentDate,
          SUM(${quantity}) / 1000 AS volumeTon,
          SUM(CASE WHEN ${validDrcPredicate} THEN lineDrc * ${quantity} END) /
            NULLIF(SUM(CASE WHEN ${validDrcPredicate} THEN ${quantity} END), 0) AS drc,
          ${labTests.map((key) => `AVG(NULLIF(${column(labColumns[key])}, 0)) AS ${key}`).join(",\n          ")}
        FROM ${sourceToken}
        WHERE ${batchExpression} IN (${batches.map(() => "?").join(", ")})
        GROUP BY ${batchExpression}
      `,
      batches,
    );

    // Keyed in upper case, as the database compares batches without case.
    return new Map(
      rows.map((row): [string, StorageBatchModel] => [
        row.batch.toUpperCase(),
        {
          batch: row.batch,
          materialDescription: row.materialDescription ?? "N/A",
          lastDocumentDate: row.lastDocumentDate,
          volumeTon: toNumber(row.volumeTon),
          values: Object.fromEntries(
            storageQualityKeys.map((key) => [
              key,
              row[key] === null ? null : toNumber(row[key]),
            ]),
          ) as StorageQualityValues,
        },
      ]),
    );
  }
}
