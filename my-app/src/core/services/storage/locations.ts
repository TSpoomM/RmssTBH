import type { RowDataPacket } from "mysql2";
import type {
  StorageBatchModel,
  StorageLocationModel,
  StoragePondClosing,
  StorageQualityKey,
  StorageQualityValues,
  StorageVolumeShare,
} from "@/src/core/models/storage";

import {
  storageBatchColumn,
  storageLocationColumn,
  storageLocationNameColumn,
  storageLocationTableName,
  storagePlantColumn,
} from "./sql";
import { readMergedBatches } from "./mergedBatches";

import { MaterialQueryService } from "@/src/core/services/dashboard/materialQuery";
import {
  batchKeyColumnName,
  documentDateColumnName,
  factoryCodeExpression,
  materialExpression,
  materialTableName,
  provinceExpression,
  quantityColumnName,
  drcLineSource,
  sourceToken,
  validDrcPredicate,
} from "@/src/core/services/dashboard/sql";
import { dbPool } from "@/src/lib/db";
import {
  recommendStorage,
  type StorageRecommendation,
} from "@/src/core/domain/storage/recommendation";
import { toNumber } from "@/src/lib/formatters";
import {
  findMergedFactory,
  findOriginPond,
  resolveMergedBatches,
} from "@/src/core/domain/storage/mergedBatches";
import {
  meetsStorageLimits,
  storageOutsideSpec,
  storageQualityKeys,
  type StorageSearch,
} from "@/src/core/domain/storage/quality";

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

type BatchProvinceRow = RowDataPacket & {
  batch: string;
  province: string | null;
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

// A lab result over a batch's lines, each weighted by its quantity, counting
// only the lines tested (a result of 0 is untested), as on the quality pages.
const weightedLabAverage = (name: string) => {
  const reading = `NULLIF(${column(name)}, 0)`;

  return `SUM(${reading} * ${quantity}) / NULLIF(SUM(CASE WHEN ${reading} IS NOT NULL THEN ${quantity} END), 0)`;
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

// Names in alphabetical order, numbers by value: A2 before A10.
const compareNames = new Intl.Collator("en", {
  numeric: true,
  sensitivity: "base",
}).compare;

type BatchFactoryRow = RowDataPacket & {
  batch: string;
  factoryCode: string | null;
};

// The factory each batch was bought for, over all purchase lines rather than
// the dashboard filter, keyed in upper case like the batch quality.
const getBatchFactories = async (batches: string[]) => {
  const [rows] = await dbPool.query<BatchFactoryRow[]>(
    `
      SELECT ${column(batchKeyColumnName)} AS batch,
        MIN(${factoryCodeExpression}) AS factoryCode
      FROM ${column(materialTableName)}
      WHERE ${column(batchKeyColumnName)} IN (${batches.map(() => "?").join(", ")})
      GROUP BY ${column(batchKeyColumnName)}
    `,
    batches,
  );

  return new Map(
    rows.flatMap((row): [string, string][] =>
      row.factoryCode ? [[row.batch.toUpperCase(), row.factoryCode]] : [],
    ),
  );
};

const locationKeyOf = (row: Pick<StoredBatchRow, "plant" | "location">) =>
  JSON.stringify([row.plant, row.location]);

// The stock table is the source of each location (pond); its factory is the
// one most of the location's own batches were bought for in the purchase
// lines. A location none of whose batches were purchased has no factory.
const getLocationFactories = (
  stored: StoredBatchRow[],
  factoryByBatch: Map<string, string>,
) => {
  const counts = new Map<string, Map<string, number>>();

  stored.forEach((row) => {
    const factory = factoryByBatch.get(row.batch.toUpperCase());

    if (!factory) return;
    const key = locationKeyOf(row);
    const locationCounts = counts.get(key) ?? new Map<string, number>();

    locationCounts.set(factory, (locationCounts.get(factory) ?? 0) + 1);
    counts.set(key, locationCounts);
  });

  return new Map(
    [...counts].map(([key, locationCounts]): [string, string] => [
      key,
      [...locationCounts].sort(
        (first, second) =>
          second[1] - first[1] || first[0].localeCompare(second[0]),
      )[0][0],
    ]),
  );
};

// Answers "which storage location holds rubber of this quality": each stored
// batch takes the quality of its purchase lines (cancellations netted, as on
// the %DRC page), then batches are grouped by location. Every purchase line
// counts, whatever its date: the stock is what is stored now, however long
// ago it was bought. A merged batch from closing a pond (193, in PS00) has no
// purchase lines of its own; see `resolveMergedBatches`.
export class StorageLocationService extends MaterialQueryService {
  // Batches need the purchase lines themselves, not the summary.
  protected async getBaseSource() {
    return `${drcLineSource} AS drc_line`;
  }

  /**
   * The locations whose averages are within the limits (checked against
   * each location's averages, not batch by batch), sorted by storage
   * location, then plant. When none is, the closest are recommended,
   * ranked by the priorities. With `factoryCodes` (the factories approving
   * the chosen grade), only their locations are searched, and each of those
   * factories gets its own closest locations, in the order of `factoryCodes`.
   */
  async search(
    search: Pick<StorageSearch, "limits" | "priorities"> & {
      tolerances?: StorageSearch["tolerances"];
      factoryCodes?: string[];
    },
  ): Promise<{
    locations: StorageLocationModel[];
    recommendations: StorageRecommendation[];
  }> {
    const factoryCodes = search.factoryCodes ?? [];
    const all = (await this.listLocations()).filter(
      (location) =>
        !factoryCodes.length ||
        (location.factoryCode !== null &&
          factoryCodes.includes(location.factoryCode)),
    );
    // A value outside a limit but within its tolerance still passes, marked
    // with the qualities outside; those meeting the limits outright come
    // first, each group in its usual order.
    const passing = all
      .filter((location) =>
        meetsStorageLimits(location.averages, search.limits, search.tolerances),
      )
      .map((location) => {
        const outsideSpec = storageOutsideSpec(
          location.averages,
          search.limits,
        );

        return outsideSpec.length ? { ...location, outsideSpec } : location;
      });
    const locations = [
      ...passing.filter((location) => !location.outsideSpec),
      ...passing.filter((location) => location.outsideSpec),
    ];

    const recommend = (candidates: StorageLocationModel[]) =>
      recommendStorage(candidates, search.limits, search.priorities);

    return {
      locations,
      recommendations: locations.length
        ? []
        : factoryCodes.length
          ? factoryCodes.flatMap((code) =>
              recommend(
                all.filter((location) => location.factoryCode === code),
              ),
            )
          : recommend(all),
    };
  }

  /** The locations within the limits; see `search`. */
  async getLocations(search: Pick<StorageSearch, "limits">) {
    return (await this.search({ ...search, priorities: [] })).locations;
  }

  /** Every location in the stock table, with its batches that have quality data. */
  private async listLocations(): Promise<StorageLocationModel[]> {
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

    const batchList = stored.map((row) => row.batch);
    const { qualityByBatch, factoryByBatch, sources } =
      await this.getStoredBatches(batchList);
    // A merged batch is listed in the pond it came from, where the rubber
    // stays, rather than where the system moved it.
    const closings = new Map<string, StoragePondClosing>();
    const names = new Map(
      stored.flatMap((row): [string, string][] =>
        row.name ? [[locationKeyOf(row), row.name]] : [],
      ),
    );

    stored.forEach((row) => {
      const pond = findOriginPond(row.batch, sources, row.location);

      if (!pond || (pond.plant === row.plant && pond.location === row.location))
        return;
      const key = locationKeyOf(pond);
      const closing = closings.get(key) ?? { mergedBatches: [] };

      closing.mergedBatches.push({
        batch: row.batch,
        systemPlant: row.plant ?? "-",
        systemLocation: row.location ?? "-",
      });
      closings.set(key, closing);
      row.plant = pond.plant;
      row.location = pond.location;
      row.name = names.get(key) ?? null;
    });
    const locationFactories = getLocationFactories(stored, factoryByBatch);
    const locations = new Map<
      string,
      StorageLocationModel & { qualityBatches: StorageBatchModel[] }
    >();

    stored.forEach((row) => {
      const key = locationKeyOf(row);
      const location = locations.get(key) ?? {
        plant: row.plant ?? "-",
        location: row.location ?? "-",
        name: row.name,
        factoryCode: locationFactories.get(key) ?? null,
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
        const batches = [...qualityBatches].sort(
          (first, second) => second.volumeTon - first.volumeTon,
        );

        return {
          ...location,
          qualityBatchCount: qualityBatches.length,
          batches,
          matchVolumeTon: batches.reduce(
            (total, batch) => total + batch.volumeTon,
            0,
          ),
          averages: averageValues(batches),
          ...(closings.has(locationKeyOf(location))
            ? { closing: closings.get(locationKeyOf(location)) }
            : {}),
        };
      })
      .sort(
        (first, second) =>
          compareNames(first.location, second.location) ||
          compareNames(first.plant, second.plant),
      );
  }

  // Quality and factory of each stored batch: purchased batches from their
  // purchase lines, merged batches from their original batches.
  private async getStoredBatches(batches: string[]) {
    const [qualityByBatch, factoryByBatch, merged] = await Promise.all([
      this.getBatchQuality(batches),
      getBatchFactories(batches),
      readMergedBatches(batches),
    ]);
    const { sources } = merged;
    const originals = merged.purchasedOriginals.filter(
      (batch) => !qualityByBatch.has(batch),
    );
    const [originalQuality, originalFactories] = originals.length
      ? await Promise.all([
          this.getBatchQuality(originals),
          getBatchFactories(originals),
        ])
      : [new Map<string, StorageBatchModel>(), new Map<string, string>()];
    const purchased = new Map([...qualityByBatch, ...originalQuality]);
    const purchasedFactories = new Map([
      ...factoryByBatch,
      ...originalFactories,
    ]);

    resolveMergedBatches(batches, { sources, purchased }).forEach(
      (quality, key) => qualityByBatch.set(key, quality),
    );
    batches.forEach((batch) => {
      const key = batch.toUpperCase();

      if (factoryByBatch.has(key) || !sources.has(key)) return;
      const factory = findMergedFactory(key, sources, purchasedFactories);

      if (factory) factoryByBatch.set(key, factory);
    });

    return { qualityByBatch, factoryByBatch, sources };
  }

  // Batches are passed as constants: MariaDB matches a long IN list quickly,
  // while joining the grouped lines back to the stock table is very slow.
  private async getBatchQuality(batches: string[]) {
    const [[rows], provinces] = await Promise.all([
      this.query<BatchQualityRow[]>(
        `
        SELECT
          ${column(batchKeyColumnName)} AS batch,
          MIN(${materialExpression}) AS materialDescription,
          DATE_FORMAT(MAX(${column(documentDateColumnName)}), '%Y-%m-%d') AS lastDocumentDate,
          SUM(${quantity}) / 1000 AS volumeTon,
          SUM(CASE WHEN ${validDrcPredicate} THEN lineDrc * ${quantity} END) /
            NULLIF(SUM(CASE WHEN ${validDrcPredicate} THEN ${quantity} END), 0) AS drc,
          ${labTests.map((key) => `${weightedLabAverage(labColumns[key])} AS ${key}`).join(",\n          ")}
        FROM ${sourceToken}
        WHERE ${column(batchKeyColumnName)} IN (${batches.map(() => "?").join(", ")})
        GROUP BY ${column(batchKeyColumnName)}
      `,
        batches,
      ),
      this.getBatchProvinces(batches),
    ]);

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
          provinces: provinces.get(row.batch.toUpperCase()) ?? [],
        },
      ]),
    );
  }

  // Each batch's volume by the province it was bought from, over the same
  // purchase lines as its quality; lines without a province are left out.
  private async getBatchProvinces(batches: string[]) {
    const [rows] = await this.query<BatchProvinceRow[]>(
      `
        SELECT
          ${column(batchKeyColumnName)} AS batch,
          ${provinceExpression} AS province,
          SUM(${quantity}) / 1000 AS volumeTon
        FROM ${sourceToken}
        WHERE ${column(batchKeyColumnName)} IN (${batches.map(() => "?").join(", ")})
          AND ${provinceExpression} IS NOT NULL
        GROUP BY ${column(batchKeyColumnName)}, ${provinceExpression}
      `,
      batches,
    );
    const provinces = new Map<string, StorageVolumeShare[]>();

    rows.forEach((row) => {
      const volumeTon = toNumber(row.volumeTon);

      if (!row.province || volumeTon <= 0) return;
      const key = row.batch.toUpperCase();
      const list = provinces.get(key) ?? [];

      list.push({ name: row.province, volumeTon });
      provinces.set(key, list);
    });
    provinces.forEach((list) =>
      list.sort((first, second) => second.volumeTon - first.volumeTon),
    );

    return provinces;
  }
}
