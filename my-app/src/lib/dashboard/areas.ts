import { getThaiRegionForProvince } from "@/src/core/domain/areas/regions";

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

type AreaOption = { value: string };

/**
 * The area choices left by those made above them: the provinces of the chosen
 * regions (every province when none), the districts of the chosen provinces
 * and the subdistricts of the chosen districts (none until one is chosen).
 */
export const narrowAreaOptions = <Option extends AreaOption>(
  options: { provinces: Option[]; districts: Option[]; subdistricts: Option[] },
  selection: { regions?: string[]; provinces?: string[]; districts?: string[] },
) => {
  const regions = new Set(selection.regions ?? []);
  const provinces = new Set(selection.provinces ?? []);
  const districts = new Set(selection.districts ?? []);

  return {
    provinces: regions.size
      ? options.provinces.filter((option) =>
          regions.has(getThaiRegionForProvince(option.value) ?? ""),
        )
      : options.provinces,
    districts: options.districts.filter((option) => {
      const path = decodeAreaPath(option.value, 2);

      return path && provinces.has(path[0]);
    }),
    subdistricts: options.subdistricts.filter((option) => {
      const path = decodeAreaPath(option.value, 3);

      return path && districts.has(encodeAreaPath(path.slice(0, 2)));
    }),
  };
};
