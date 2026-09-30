import type { DashboardFilter } from "@/src/core/models/dashboard/dashboardFilter.model";

export type DashboardSearchParams = Promise<
  Record<string, string | string[] | undefined>
>;

export const filterParamKeys = {
  factoryCodes: "factory",
  materialDescriptions: "material",
  fromMonth: "from",
  toMonth: "to",
} as const satisfies Record<keyof DashboardFilter, string>;

const arrayFilterKeys: (keyof DashboardFilter)[] = [
  "factoryCodes",
  "materialDescriptions",
];

const monthPattern = /^\d{4}-(0[1-9]|1[0-2])$/;

const readParam = (value: string | string[] | undefined) => {
  const text = Array.isArray(value) ? value[0] : value;
  const trimmed = text?.trim();

  return trimmed ? trimmed : undefined;
};

const readParams = (value: string | string[] | undefined) => {
  const values = Array.isArray(value) ? value : value !== undefined ? [value] : [];
  const trimmed = Array.from(
    new Set(values.map((entry) => entry.trim()).filter(Boolean)),
  );

  return trimmed.length ? trimmed : undefined;
};

export const searchParamsToRecord = (params: URLSearchParams) => {
  const record: Record<string, string | string[]> = {};

  params.forEach((_, key) => {
    const values = params.getAll(key);

    record[key] = values.length > 1 ? values : values[0];
  });

  return record;
};

export const parseFilterRecord = (
  params: Record<string, string | string[] | undefined>,
): DashboardFilter => {
  const fromMonth = readParam(params[filterParamKeys.fromMonth]);
  const toMonth = readParam(params[filterParamKeys.toMonth]);
  const filter: DashboardFilter = {
    factoryCodes: readParams(params[filterParamKeys.factoryCodes]),
    materialDescriptions: readParams(params[filterParamKeys.materialDescriptions]),
    fromMonth: fromMonth && monthPattern.test(fromMonth) ? fromMonth : undefined,
    toMonth: toMonth && monthPattern.test(toMonth) ? toMonth : undefined,
  };

  // A reversed range is almost certainly a mis-click; swap instead of
  // returning an empty dashboard.
  if (filter.fromMonth && filter.toMonth && filter.fromMonth > filter.toMonth) {
    [filter.fromMonth, filter.toMonth] = [filter.toMonth, filter.fromMonth];
  }

  return filter;
};

export const parseDashboardFilter = async (
  searchParams: DashboardSearchParams,
): Promise<DashboardFilter> => parseFilterRecord(await searchParams);

// `baseParams` carries non-filter params (e.g. a page's view mode) so they
// survive applying a new filter.
export const buildFilterQuery = (
  filter: DashboardFilter,
  baseParams?: URLSearchParams,
) => {
  const params = new URLSearchParams(baseParams);

  Object.values(filterParamKeys).forEach((key) => params.delete(key));

  (Object.keys(filterParamKeys) as (keyof DashboardFilter)[]).forEach(
    (key) => {
      const value = filter[key];

      if (arrayFilterKeys.includes(key)) {
        (value as string[] | undefined)?.forEach((entry) =>
          params.append(filterParamKeys[key], entry),
        );
      } else if (value) {
        params.set(filterParamKeys[key], value as string);
      }
    },
  );

  const query = params.toString();

  return query ? `?${query}` : "";
};
