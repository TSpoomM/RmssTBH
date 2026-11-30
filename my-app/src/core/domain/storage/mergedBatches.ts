import type {
  StorageBatchModel,
  StorageQualityValues,
  StorageVolumeShare,
} from "@/src/core/models/storage";

import { storageQualityKeys } from "@/src/core/domain/storage/quality";

/** One original batch that went into a merged batch (one `tb_batch_merges` row). */
export type BatchMergeSource = {
  originalBatch: string;
  /** Kilograms of the original batch moved in. */
  originalQuantity: number;
  /** Kilograms of the merged batch, repeated on each of its rows. */
  mergedQuantity: number | null;
  grDate: string | null;
  material: string | null;
  /** The pond the original batch was in when it was closed. */
  plant: string | null;
  location: string | null;
};

export type StoragePond = { plant: string; location: string };

/**
 * The pond a merged batch physically stays in. Closing a pond only moves its
 * batches in the system (to PS00); the rubber stays where it was. That is the
 * pond most of the batch came from, skipping `systemLocation` (where the
 * system holds it). When every original was already merged (a pond closed
 * again), the pond of the largest of those is used.
 */
export const findOriginPond = (
  batch: string,
  sources: Map<string, BatchMergeSource[]>,
  systemLocation: string | null,
  seen = new Set<string>(),
): StoragePond | null => {
  const key = batch.trim().toUpperCase();
  const parts = sources.get(key);

  if (!parts || seen.has(key)) return null;
  seen.add(key);
  const system = systemLocation?.trim().toUpperCase() ?? null;
  const tons = new Map<string, number>();

  parts.forEach((part) => {
    const plant = part.plant?.trim();
    const location = part.location?.trim();

    if (!plant || !location || location.toUpperCase() === system) return;
    const pond = JSON.stringify([plant, location]);

    tons.set(pond, (tons.get(pond) ?? 0) + part.originalQuantity);
  });
  const [largest] = [...tons].sort((first, second) => second[1] - first[1]);

  if (largest) {
    const [plant, location] = JSON.parse(largest[0]) as [string, string];

    return { plant, location };
  }

  for (const part of [...parts].sort(
    (first, second) => second.originalQuantity - first.originalQuantity,
  )) {
    const pond = findOriginPond(
      part.originalBatch,
      sources,
      systemLocation,
      seen,
    );

    if (pond) return pond;
  }

  return null;
};

/**
 * The factory a merged batch counts for: the one most of its rubber was
 * bought for, through every layer of closings, by how much of each original
 * went in. Null when none of its originals has a factory.
 */
export const findMergedFactory = (
  batch: string,
  sources: Map<string, BatchMergeSource[]>,
  purchasedFactories: Map<string, string>,
) => {
  const tons = new Map<string, number>();
  const visit = (key: string, share: number, seen: Set<string>) => {
    const parts = sources.get(key);

    if (!parts) {
      const factory = purchasedFactories.get(key);

      if (factory) tons.set(factory, (tons.get(factory) ?? 0) + share);

      return;
    }
    if (seen.has(key)) return;
    const total = parts.reduce(
      (sum, part) => sum + Math.max(part.originalQuantity, 0),
      0,
    );

    if (total <= 0) return;
    parts.forEach((part) => {
      if (part.originalQuantity <= 0) return;
      visit(
        part.originalBatch.trim().toUpperCase(),
        (share * part.originalQuantity) / total,
        new Set(seen).add(key),
      );
    });
  };

  visit(batch.trim().toUpperCase(), 1, new Set());
  const [largest] = [...tons].sort(
    (first, second) =>
      second[1] - first[1] || first[0].localeCompare(second[0]),
  );

  return largest?.[0] ?? null;
};

type ResolveInput = {
  /** Original batches of each merged batch, keyed by the merged batch in upper case. */
  sources: Map<string, BatchMergeSource[]>;
  /** Quality of purchased (never merged) batches, keyed in upper case. */
  purchased: Map<string, StorageBatchModel>;
};

const emptyValues = (): StorageQualityValues =>
  Object.fromEntries(
    storageQualityKeys.map((key) => [key, null]),
  ) as StorageQualityValues;

const hasQuality = (batch: StorageBatchModel) =>
  batch.volumeTon > 0 ||
  storageQualityKeys.some((key) => batch.values[key] !== null);

/**
 * The quality of the batches made by closing a pond (ปิดบ่อ). Each value of a
 * merged batch is the average of its original batches, weighted by how much
 * of each went in, over only the originals that have that value. An original
 * may itself be a merged batch (a pond closed again), so batches are resolved
 * through every layer. Returns the merged batches among `batches` that have
 * any quality or volume, keyed in upper case.
 */
export const resolveMergedBatches = (
  batches: string[],
  { sources, purchased }: ResolveInput,
) => {
  const resolved = new Map<string, StorageBatchModel | null>();
  const resolving = new Set<string>();

  const resolve = (batch: string): StorageBatchModel | null => {
    const key = batch.trim().toUpperCase();

    if (resolved.has(key)) return resolved.get(key)!;
    const parts = sources.get(key);

    if (!parts) return purchased.get(key) ?? null;
    // A batch listed among its own originals cannot be resolved; leave it out.
    if (resolving.has(key)) return null;
    resolving.add(key);

    const components = parts.flatMap((part) => {
      const quality = resolve(part.originalBatch);

      return quality && part.originalQuantity > 0
        ? [{ quality, weightTon: part.originalQuantity / 1000 }]
        : [];
    });
    const values = emptyValues();

    storageQualityKeys.forEach((key) => {
      let weighted = 0;
      let weight = 0;

      components.forEach(({ quality, weightTon }) => {
        const value = quality.values[key];

        if (value === null) return;
        weighted += value * weightTon;
        weight += weightTon;
      });
      values[key] = weight > 0 ? weighted / weight : null;
    });

    // Each original's provinces, scaled to the share of it that went in.
    const provinceTons = new Map<string, number>();

    components.forEach(({ quality, weightTon }) => {
      const total = quality.provinces.reduce(
        (sum, share) => sum + share.volumeTon,
        0,
      );

      if (total <= 0) return;
      quality.provinces.forEach(({ name, volumeTon }) =>
        provinceTons.set(
          name,
          (provinceTons.get(name) ?? 0) + (volumeTon / total) * weightTon,
        ),
      );
    });
    const provinces: StorageVolumeShare[] = [...provinceTons]
      .map(([name, volumeTon]) => ({ name, volumeTon }))
      .sort((first, second) => second.volumeTon - first.volumeTon);

    const quantity =
      parts.find((part) => part.mergedQuantity !== null)?.mergedQuantity ??
      parts.reduce((sum, part) => sum + part.originalQuantity, 0);
    const dates = parts
      .map((part) => part.grDate)
      .filter((date): date is string => Boolean(date))
      .sort();
    const result: StorageBatchModel = {
      batch: batch.trim(),
      materialDescription:
        components[0]?.quality.materialDescription ??
        parts.find((part) => part.material)?.material ??
        "N/A",
      lastDocumentDate: dates.at(-1) ?? null,
      volumeTon: quantity / 1000,
      values,
      provinces,
    };

    resolving.delete(key);
    resolved.set(key, result);

    return result;
  };

  const merged = new Map<string, StorageBatchModel>();

  batches.forEach((batch) => {
    const key = batch.trim().toUpperCase();

    if (!sources.has(key)) return;
    const quality = resolve(batch);

    if (quality && hasQuality(quality)) merged.set(key, quality);
  });

  return merged;
};
