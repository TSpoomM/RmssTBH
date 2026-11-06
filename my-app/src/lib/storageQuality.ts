import type {
  StorageLimitBound,
  StorageQualityKey,
  StorageQualityLimit,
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

/** The URL parameter holding the chosen customer grade's id. */
export const storageGradeParamKey = "grade";
const customerParamKey = "customer";
const priorityParamKey = "priority";

/**
 * The storage page's search. The grade only fills in the limits when chosen,
 * so the URL holds what is actually searched for; its approved factories are
 * shown, not searched by.
 */
export type StorageSearch = {
  customer: string | null;
  gradeId: number | null;
  limits: StorageQualityLimit[];
  /** The qualities that matter most, most important first; used to recommend locations. */
  priorities: StorageQualityKey[];
};

/** The URL parameter of a limit, such as `pri_min` or `mv_max`. */
export const storageLimitParamKey = ({
  key,
  bound,
}: Omit<StorageQualityLimit, "value">) => `${key}_${bound}`;

export const parseStorageGradeId = (value: string | string[] | undefined) => {
  const id = Number(Array.isArray(value) ? value[0] : value);

  return Number.isSafeInteger(id) && id > 0 ? id : null;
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

type SearchParams = Record<string, string | string[] | undefined>;

const readAll = (value: string | string[] | undefined) =>
  [
    ...new Set(
      (Array.isArray(value) ? value : value ? [value] : []).map((item) =>
        item.trim(),
      ),
    ),
  ].filter(Boolean);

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

const samePriorities = (
  first: StorageQualityKey[],
  second: StorageQualityKey[],
) => first.join(",") === second.join(",");

export const parseStorageSearch = (params: SearchParams): StorageSearch => {
  const limits = storageGradeLimits.flatMap((limit) => {
    const [text] = readAll(params[storageLimitParamKey(limit)]);
    const value = text === undefined ? Number.NaN : Number(text);

    return Number.isFinite(value) ? [{ ...limit, value }] : [];
  });

  return {
    customer: readAll(params[customerParamKey])[0] ?? null,
    gradeId: parseStorageGradeId(params[storageGradeParamKey]),
    // A minimum above its maximum matches nothing, so it is dropped.
    limits: parseStorageLimits(limits) ?? [],
    priorities: params[priorityParamKey]
      ? parseStoragePriorities(readAll(params[priorityParamKey])[0])
      : defaultStoragePriorities,
  };
};

/** The query string for a search, starting with "?" unless it is empty. */
export const buildStorageQuery = (search: StorageSearch) => {
  const params = new URLSearchParams();

  if (search.customer) params.set(customerParamKey, search.customer);
  if (search.gradeId) params.set(storageGradeParamKey, String(search.gradeId));
  search.limits.forEach((limit) =>
    params.set(storageLimitParamKey(limit), String(limit.value)),
  );
  if (!samePriorities(search.priorities, defaultStoragePriorities))
    params.set(priorityParamKey, search.priorities.join(",") || "none");
  const query = params.toString();

  return query ? `?${query}` : "";
};

/** Whether a location's averages are within every limit; a missing value never is. */
export const meetsStorageLimits = (
  values: StorageQualityValues,
  limits: StorageQualityLimit[],
) =>
  limits.every(({ key, bound, value: limit }) => {
    const value = values[key];

    if (value === null) return false;

    return bound === "max" ? value <= limit : value >= limit;
  });
