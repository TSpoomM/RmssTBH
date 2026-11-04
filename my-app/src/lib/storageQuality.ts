import type {
  StorageQualityKey,
  StorageQualityMinimum,
  StorageQualityValues,
} from "@/src/core/models/storage/storageLocation.model";

// The tests most often searched by come first.
export const storageQualityKeys: StorageQualityKey[] = [
  "p0",
  "pri",
  "dirt",
  "ash",
  "drc",
  "n2",
  "p30",
  "mv",
];

export const storageQualityLabels: Record<StorageQualityKey, string> = {
  drc: "%DRC",
  dirt: "Dirt",
  n2: "N2",
  p0: "P0",
  p30: "P30",
  pri: "PRI",
  mv: "MV",
  ash: "Ash",
};

export const storageRangeParamKey = "q";

/** `pri:70` is PRI of 70 or more; anything after a second colon is ignored. */
export const parseStorageMinimums = (
  value: string | string[] | undefined,
): StorageQualityMinimum[] => {
  const values = Array.isArray(value) ? value : value ? [value] : [];
  const minimums = new Map<StorageQualityKey, number>();

  values.forEach((entry) => {
    const [key, minText] = entry.split(":");
    const qualityKey = storageQualityKeys.find((item) => item === key);
    const min = minText?.trim() ? Number(minText) : NaN;

    if (qualityKey && Number.isFinite(min)) minimums.set(qualityKey, min);
  });

  return storageQualityKeys.flatMap((key) =>
    minimums.has(key) ? [{ key, min: minimums.get(key)! }] : [],
  );
};

export const serializeStorageMinimum = ({ key, min }: StorageQualityMinimum) =>
  `${key}:${min}`;

/** Whether a batch reaches every minimum; a missing value never does. */
export const meetsStorageMinimums = (
  values: StorageQualityValues,
  minimums: StorageQualityMinimum[],
) =>
  minimums.every(({ key, min }) => {
    const value = values[key];

    return value !== null && value >= min;
  });
