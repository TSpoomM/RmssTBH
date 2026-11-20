import type { CustomerGradeModel } from "@/src/core/models/storage";
import type {
  StorageLimitBound,
  StorageQualityKey,
  StorageQualityLimit,
  StorageQualityValues,
  StorageTolerances,
} from "@/src/core/models/storage";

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

/**
 * The storage page's search. The grade only fills in the limits when chosen,
 * so the URL holds what is actually searched for; its approved factories are
 * shown, not searched by.
 */
export type StorageSearch = {
  customer: string | null;
  gradeId: number | null;
  limits: StorageQualityLimit[];
  /** How far each quality may miss its limits and still be accepted. */
  tolerances: StorageTolerances;
  /** The qualities that matter most, most important first; used to recommend locations. */
  priorities: StorageQualityKey[];
};

/** The qualities a grade is judged on, shown with %DRC once one is chosen. */
export const storageGradeKeys: StorageQualityKey[] = [
  "p0",
  "pri",
  "mv",
  "dirt",
  "ash",
];

/** The limits a grade can set, in display order: a range for each quality. */
export const storageGradeLimits: Omit<StorageQualityLimit, "value">[] =
  storageGradeKeys.flatMap((key) => [
    { key, bound: "min" as const },
    { key, bound: "max" as const },
  ]);

export const storageLimitSign = (bound: StorageLimitBound) =>
  bound === "max" ? "≤" : "≥";

/**
 * One quality's limits as text: "≥ 70" or "≤ 0.05" for a single bound,
 * "50 – 60" for a range, or "" when it has none.
 */
export const describeStorageLimit = (
  limits: StorageQualityLimit[],
  key: StorageQualityKey,
) => {
  const min = limits.find(
    (limit) => limit.key === key && limit.bound === "min",
  );
  const max = limits.find(
    (limit) => limit.key === key && limit.bound === "max",
  );

  if (min && max) return `${min.value} – ${max.value}`;
  if (min) return `${storageLimitSign("min")} ${min.value}`;
  if (max) return `${storageLimitSign("max")} ${max.value}`;

  return "";
};

/**
 * Limits in display order from untrusted input such as a server action's
 * arguments. Returns null if any value is not a finite number, or if a
 * minimum is above the maximum of the same quality.
 */
export const parseStorageLimits = (
  input: unknown,
): StorageQualityLimit[] | null => {
  if (!Array.isArray(input)) return null;
  const values = new Map<string, number>();
  const id = (key: string, bound: string) => `${key}:${bound}`;

  for (const entry of input as unknown[]) {
    const { key, bound, value } = (entry ?? {}) as Record<string, unknown>;

    if (
      !storageGradeLimits.some(
        (limit) => limit.key === key && limit.bound === bound,
      )
    )
      continue;
    if (typeof value !== "number" || !Number.isFinite(value)) return null;
    values.set(id(String(key), String(bound)), value);
  }

  const limits = storageGradeLimits.flatMap(({ key, bound }) => {
    const value = values.get(id(key, bound));

    return value === undefined ? [] : [{ key, bound, value }];
  });
  const isReversed = storageGradeKeys.some((key) => {
    const min = values.get(id(key, "min"));
    const max = values.get(id(key, "max"));

    return min !== undefined && max !== undefined && min > max;
  });

  return isReversed ? null : limits;
};

/** The usual order of importance: P0, then PRI, then MV. */
export const defaultStoragePriorities: StorageQualityKey[] = [
  "p0",
  "pri",
  "mv",
];

/**
 * Priorities from untrusted input: an array of keys or a comma-separated
 * list. Unknown and repeated keys are dropped.
 */
export const parseStoragePriorities = (input: unknown): StorageQualityKey[] => {
  const items = Array.isArray(input)
    ? input
    : typeof input === "string"
      ? input.split(",")
      : [];

  return [
    ...new Set(
      items.filter(
        (item): item is StorageQualityKey =>
          typeof item === "string" &&
          storageGradeKeys.includes(item.trim() as StorageQualityKey),
      ),
    ),
  ];
};

/**
 * Tolerances from untrusted input such as a server action's arguments or
 * the URL: zero or more per graded quality. Unknown qualities and empty
 * values are dropped; returns null if any value is not a number, or is
 * negative.
 */
export const parseStorageTolerances = (
  input: unknown,
): StorageTolerances | null => {
  if (input === null || input === undefined) return {};
  if (typeof input !== "object" || Array.isArray(input)) return null;
  const tolerances: StorageTolerances = {};

  for (const key of storageGradeKeys) {
    const value = (input as Record<string, unknown>)[key];

    if (value === undefined || value === null || value === "") continue;
    if (typeof value !== "number" || !Number.isFinite(value) || value < 0)
      return null;
    if (value > 0) tolerances[key] = value;
  }

  return tolerances;
};

/**
 * Whether a location's averages meet every limit: a value may miss its limit
 * by no more than its tolerance. A missing value never meets a limit.
 */
export const meetsStorageLimits = (
  values: StorageQualityValues,
  limits: StorageQualityLimit[],
  tolerances: StorageTolerances = {},
) =>
  limits.every(({ key, bound, value: limit }) => {
    const value = values[key];

    if (value === null) return false;
    const miss = bound === "max" ? value - limit : limit - value;

    // A hair over, from adding decimals, is still within the tolerance.
    return miss <= (tolerances[key] ?? 0) + 1e-9;
  });

/**
 * The qualities whose values miss their limits (and so pass only by their
 * tolerance), in the order of `storageQualityKeys`; none when every value is
 * within its limits.
 */
export const storageOutsideSpec = (
  values: StorageQualityValues,
  limits: StorageQualityLimit[],
): StorageQualityKey[] =>
  storageQualityKeys.filter((key) =>
    limits.some(({ key: limitKey, bound, value: limit }) => {
      const value = values[key];

      if (limitKey !== key || value === null) return false;

      return (bound === "max" ? value - limit : limit - value) > 1e-9;
    }),
  );

/**
 * The factories whose locations a search shows: a chosen grade can only be
 * made by the factories approving it; without one (or one approved by none)
 * every factory's are shown, as an empty list.
 */
export const approvedFactoryCodes = (
  grades: Pick<CustomerGradeModel, "id" | "factoryCodes">[],
  gradeId: number | null,
) => grades.find((grade) => grade.id === gradeId)?.factoryCodes ?? [];
