export type AreaMode = "province" | "district" | "subdistrict";
export type RankingMode = "vendor" | AreaMode;

const firstValue = (value: string | string[] | undefined) =>
  Array.isArray(value) ? value[0] : value;

export const parseAreaMode = (
  value: string | string[] | undefined,
): AreaMode => {
  const mode = firstValue(value);

  return mode === "district" || mode === "subdistrict" ? mode : "province";
};

export const parseRankingMode = (
  value: string | string[] | undefined,
): RankingMode => {
  const mode = firstValue(value);

  return mode === "province" || mode === "district" || mode === "subdistrict"
    ? mode
    : "vendor";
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
