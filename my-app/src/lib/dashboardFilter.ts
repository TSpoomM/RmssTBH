import type { DashboardFilter } from "@/src/core/models/dashboard/dashboardFilter.model";

import {
  decodeAreaPath,
  normalizeRegionAreaSelections,
} from "@/src/lib/areaFilter";
import { isThaiRegionId } from "@/src/lib/thaiRegions";

export type DashboardSearchParams = Promise<
  Record<string, string | string[] | undefined>
>;

export const filterParamKeys = {
  factoryCodes: "factory",
  materialDescriptions: "material",
  vendors: "vendor",
  regions: "region",
  provinces: "province",
  districts: "district",
  subdistricts: "subdistrict",
  fromDate: "from",
  toDate: "to",
} as const satisfies Record<keyof DashboardFilter, string>;

const arrayFilterKeys: (keyof DashboardFilter)[] = [
  "factoryCodes",
  "materialDescriptions",
  "vendors",
  "regions",
  "provinces",
  "districts",
  "subdistricts",
];

const datePattern = /^\d{4}-(0[1-9]|1[0-2])-([0-2]\d|3[01])$/;

const normalizeDate = (
  value: string | undefined,
  boundary: "start" | "end",
) => {
  if (!value) return undefined;

  // Keep existing month-only links working when users open saved dashboard URLs.
  const candidate = /^\d{4}-(0[1-9]|1[0-2])$/.test(value)
    ? boundary === "start"
      ? `${value}-01`
      : new Date(
          Date.UTC(Number(value.slice(0, 4)), Number(value.slice(5, 7)), 0),
        )
          .toISOString()
          .slice(0, 10)
    : value;

  if (!datePattern.test(candidate)) return undefined;
  const [year, month, day] = candidate.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));

  return date.getUTCFullYear() === year &&
    date.getUTCMonth() + 1 === month &&
    date.getUTCDate() === day
    ? candidate
    : undefined;
};

const readParam = (value: string | string[] | undefined) => {
  const text = Array.isArray(value) ? value[0] : value;
  const trimmed = text?.trim();

  return trimmed ? trimmed : undefined;
};

/** Each value becomes a query parameter, so a crafted URL cannot send thousands. */
export const maxFilterValues = 500;

const readParams = (value: string | string[] | undefined) => {
  const values = Array.isArray(value)
    ? value
    : value !== undefined
      ? [value]
      : [];
  const trimmed = Array.from(
    new Set(values.map((entry) => entry.trim()).filter(Boolean)),
  ).slice(0, maxFilterValues);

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
  const fromDate = readParam(params[filterParamKeys.fromDate]);
  const toDate = readParam(params[filterParamKeys.toDate]);
  const regions = readParams(params[filterParamKeys.regions])?.filter(
    isThaiRegionId,
  );
  const filter: DashboardFilter = {
    factoryCodes: readParams(params[filterParamKeys.factoryCodes]),
    materialDescriptions: readParams(
      params[filterParamKeys.materialDescriptions],
    ),
    vendors: readParams(params[filterParamKeys.vendors]),
    regions: regions?.length ? regions : undefined,
    provinces: readParams(params[filterParamKeys.provinces]),
    districts: readParams(params[filterParamKeys.districts])?.filter((value) =>
      decodeAreaPath(value, 2),
    ),
    subdistricts: readParams(params[filterParamKeys.subdistricts])?.filter(
      (value) => decodeAreaPath(value, 3),
    ),
    fromDate: normalizeDate(fromDate, "start"),
    toDate: normalizeDate(toDate, "end"),
  };

  Object.assign(
    filter,
    normalizeRegionAreaSelections(
      filter.regions,
      filter.provinces,
      filter.districts,
      filter.subdistricts,
    ),
  );

  // A reversed range is almost certainly a mis-click; swap instead of
  // returning an empty dashboard.
  if (filter.fromDate && filter.toDate && filter.fromDate > filter.toDate) {
    [filter.fromDate, filter.toDate] = [filter.toDate, filter.fromDate];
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

  (Object.keys(filterParamKeys) as (keyof DashboardFilter)[]).forEach((key) => {
    const value = filter[key];

    if (arrayFilterKeys.includes(key)) {
      (value as string[] | undefined)?.forEach((entry) =>
        params.append(filterParamKeys[key], entry),
      );
    } else if (value) {
      params.set(filterParamKeys[key], value as string);
    }
  });

  const query = params.toString();

  return query ? `?${query}` : "";
};
