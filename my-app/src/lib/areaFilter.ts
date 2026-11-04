import { getThaiRegionForProvince } from "@/src/lib/thaiRegions";

export const encodeAreaPath = (parts: string[]) => JSON.stringify(parts);

export const decodeAreaPath = (
  value: string,
  length: number,
): string[] | null => {
  try {
    const parts: unknown = JSON.parse(value);

    return Array.isArray(parts) &&
      parts.length === length &&
      parts.every((part) => typeof part === "string" && part.trim().length > 0)
      ? parts
      : null;
  } catch {
    return null;
  }
};

export const normalizeAreaSelections = (
  provinces?: string[],
  districts?: string[],
  subdistricts?: string[],
) => {
  const selectedProvinces = new Set(provinces ?? []);
  const validDistricts = districts?.filter((value) => {
    const path = decodeAreaPath(value, 2);

    return path && selectedProvinces.has(path[0]);
  });
  const selectedDistricts = new Set(validDistricts ?? []);
  const validSubdistricts = subdistricts?.filter((value) => {
    const path = decodeAreaPath(value, 3);

    return path && selectedDistricts.has(encodeAreaPath(path.slice(0, 2)));
  });

  return {
    districts: validDistricts?.length ? validDistricts : undefined,
    subdistricts: validSubdistricts?.length ? validSubdistricts : undefined,
  };
};

export const normalizeRegionAreaSelections = (
  regions?: string[],
  provinces?: string[],
  districts?: string[],
  subdistricts?: string[],
) => {
  const selectedRegions = new Set(regions ?? []);
  const validProvinces = selectedRegions.size
    ? provinces?.filter((province) =>
        selectedRegions.has(getThaiRegionForProvince(province) ?? ""),
      )
    : provinces;

  return {
    provinces: validProvinces?.length ? validProvinces : undefined,
    ...normalizeAreaSelections(validProvinces, districts, subdistricts),
  };
};
