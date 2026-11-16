import type { StorageLocationModel } from "@/src/core/models/storage";

import {
  getMaterialLabelParts,
  type MaterialMarker,
} from "@/src/core/domain/materialLabel";
import { storageGradeKeys } from "@/src/core/domain/storage/quality";

/** Identifies a location: its plant and storage location. */
export const locationKey = (location: StorageLocationModel) =>
  `${location.plant}|${location.location}`;

/** The averages shown on each location, in column order. */
export const storageQualityColumns = ["drc", ...storageGradeKeys] as const;

/** What a list of locations can be sorted by. */
export type StorageSortKey =
  | "location"
  | "volume"
  | (typeof storageQualityColumns)[number];

export type StorageSort = {
  key: StorageSortKey;
  direction: "asc" | "desc";
};

// Names in alphabetical order, numbers by value: A2 before A10.
const compareNames = new Intl.Collator("en", {
  numeric: true,
  sensitivity: "base",
}).compare;

const sortValue = (location: StorageLocationModel, key: StorageSortKey) =>
  key === "volume"
    ? location.matchVolumeTon
    : key === "location"
      ? null
      : location.averages[key];

/** Sorts locations; those without the value go last either way. */
export const sortLocations = (
  locations: StorageLocationModel[],
  { key, direction }: StorageSort,
) => {
  const sign = direction === "asc" ? 1 : -1;

  return [...locations].sort((first, second) => {
    if (key === "location") {
      return (
        sign *
        (compareNames(first.location, second.location) ||
          compareNames(first.plant, second.plant))
      );
    }
    const a = sortValue(first, key);
    const b = sortValue(second, key);

    if (a === null || b === null) return a === null ? (b === null ? 0 : 1) : -1;

    return sign * (a - b);
  });
};

const markerOrder: MaterialMarker[] = ["tnr", "fsc"];

/**
 * A location holds one kind of rubber: TNR locations only TNR, FSC ones only
 * FSC, so the markers of its batches' rubber types tell which it is.
 */
export const getLocationMarkers = (location: StorageLocationModel) => {
  const markers = new Set<MaterialMarker>();

  location.batches.forEach((batch) =>
    getMaterialLabelParts(batch.materialDescription).markers.forEach((marker) =>
      markers.add(marker),
    ),
  );

  return markerOrder.filter((marker) => markers.has(marker));
};

/** The kind of rubber a location holds, as on the dashboard's material filter. */
export type RubberType = "nonTnr" | "tnr" | "fsc";

export const rubberTypes: RubberType[] = ["nonTnr", "tnr", "fsc"];

export const getRubberType = (location: StorageLocationModel): RubberType => {
  const markers = getLocationMarkers(location);

  return markers.includes("fsc")
    ? "fsc"
    : markers.includes("tnr")
      ? "tnr"
      : "nonTnr";
};
