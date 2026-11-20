import type { StorageQualityLimit } from "@/src/core/models/storage";

import {
  defaultStoragePriorities,
  parseStorageLimits,
  parseStoragePriorities,
  parseStorageTolerances,
  storageGradeKeys,
  storageGradeLimits,
  type StorageSearch,
} from "@/src/core/domain/storage/quality";

// The storage page's search in its URL: what is read from the query string
// and how a search is written back to it. The rules for limits and
// priorities themselves are in core/domain/storage/quality.

/** The URL parameter holding the chosen customer grade's id. */
export const storageGradeParamKey = "grade";
const customerParamKey = "customer";
const priorityParamKey = "priority";

/** The URL parameter of a limit, such as `pri_min` or `mv_max`. */
export const storageLimitParamKey = ({
  key,
  bound,
}: Omit<StorageQualityLimit, "value">) => `${key}_${bound}`;

/** The URL parameter of a quality's tolerance, such as `pri_tol`. */
export const storageToleranceParamKey = (key: string) => `${key}_tol`;

export const parseStorageGradeId = (value: string | string[] | undefined) => {
  const id = Number(Array.isArray(value) ? value[0] : value);

  return Number.isSafeInteger(id) && id > 0 ? id : null;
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

const samePriorities = (first: string[], second: string[]) =>
  first.join(",") === second.join(",");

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
    // A tolerance that is not a number of zero or more is dropped.
    tolerances: Object.assign(
      {},
      ...storageGradeKeys.map((key) => {
        const [text] = readAll(params[storageToleranceParamKey(key)]);

        return (
          parseStorageTolerances({
            [key]: text === undefined ? undefined : Number(text),
          }) ?? {}
        );
      }),
    ),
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
  storageGradeKeys.forEach((key) => {
    const value = search.tolerances[key];

    if (value) params.set(storageToleranceParamKey(key), String(value));
  });
  if (!samePriorities(search.priorities, defaultStoragePriorities))
    params.set(priorityParamKey, search.priorities.join(",") || "none");
  const query = params.toString();

  return query ? `?${query}` : "";
};
