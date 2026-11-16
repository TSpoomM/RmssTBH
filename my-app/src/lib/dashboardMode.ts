// Area levels, largest first: region (ภาค), province, district, subdistrict.
// Every page offers them in this order.
export const areaModes = [
  "region",
  "province",
  "district",
  "subdistrict",
] as const;
export type AreaMode = (typeof areaModes)[number];
export type RankingMode = "vendor" | AreaMode;

const firstValue = (value: string | string[] | undefined) =>
  Array.isArray(value) ? value[0] : value;

const isAreaMode = (value: string | undefined): value is AreaMode =>
  (areaModes as readonly string[]).includes(value ?? "");

export const parseAreaMode = (
  value: string | string[] | undefined,
): AreaMode => {
  const mode = firstValue(value);

  return isAreaMode(mode) ? mode : "province";
};

export const parseRankingMode = (
  value: string | string[] | undefined,
): RankingMode => {
  const mode = firstValue(value);

  return isAreaMode(mode) ? mode : "vendor";
};

export const buildDashboardModeHref = (
  pathname: string,
  searchParams: Record<string, string | string[] | undefined>,
  mode: RankingMode,
  defaultMode: "province" | "vendor",
) => {
  const params = new URLSearchParams();

  Object.entries(searchParams).forEach(([key, value]) => {
    for (const entry of Array.isArray(value)
      ? value
      : value === undefined
        ? []
        : [value]) {
      params.append(key, entry);
    }
  });
  params.delete("mode");
  if (mode !== defaultMode) params.set("mode", mode);

  return `${pathname}${params.size ? `?${params}` : ""}`;
};
