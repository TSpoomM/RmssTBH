import type {
  StorageLocationModel,
  StorageQualityKey,
  StorageQualityLimit,
} from "@/src/core/models/storage/storageLocation.model";

/** How a location's average compares with one quality's limits. */
export type StorageLimitCheck = {
  key: StorageQualityKey;
  value: number | null;
  status: "met" | "low" | "high" | "missing";
  /** How far outside the limits the value is, in the quality's own unit; 0 when met. */
  gap: number;
  /** 1 for the most important quality, null when it is not a priority. */
  priority: number | null;
};

/** A location suggested when none meets every limit, with how it compares. */
export type StorageRecommendation = {
  location: StorageLocationModel;
  checks: StorageLimitCheck[];
  metCount: number;
};

/** How many locations are suggested. */
export const storageRecommendationCount = 5;

/**
 * Compares a location's averages with each limited quality, priorities first
 * in their order, then the others.
 */
export const checkStorageLimits = (
  location: StorageLocationModel,
  limits: StorageQualityLimit[],
  priorities: StorageQualityKey[],
): StorageLimitCheck[] => {
  const keys = [...new Set(limits.map((limit) => limit.key))].sort(
    (first, second) => {
      const rank = (key: StorageQualityKey) => {
        const index = priorities.indexOf(key);

        return index === -1 ? priorities.length : index;
      };

      return rank(first) - rank(second);
    },
  );

  return keys.map((key) => {
    const value = location.averages[key];
    const min = limits.find(
      (limit) => limit.key === key && limit.bound === "min",
    );
    const max = limits.find(
      (limit) => limit.key === key && limit.bound === "max",
    );
    const index = priorities.indexOf(key);
    const priority = index === -1 ? null : index + 1;

    if (value === null)
      return { key, value, status: "missing", gap: 0, priority };
    if (min && value < min.value)
      return { key, value, status: "low", gap: min.value - value, priority };
    if (max && value > max.value)
      return { key, value, status: "high", gap: value - max.value, priority };

    return { key, value, status: "met", gap: 0, priority };
  });
};

// A gap relative to the limit it misses, so qualities of different scales
// (MV around 60, Dirt around 0.05) can be added up. No data counts as 100%.
const relativeGap = (
  check: StorageLimitCheck,
  limits: StorageQualityLimit[],
) => {
  if (check.status === "missing") return 1;
  if (check.status === "met") return 0;
  const bound = limits.find(
    (limit) =>
      limit.key === check.key &&
      limit.bound === (check.status === "low" ? "min" : "max"),
  );

  return check.gap / (Math.abs(bound?.value ?? 0) || 1);
};

/**
 * The locations closest to the limits, for when none meets them all. They are
 * ranked by:
 * 1. the priorities met, in order: meeting the first beats meeting any later ones;
 * 2. how many limits are met in all;
 * 3. how far off the rest are, relative to each limit, priorities weighing more.
 * Locations without quality data are left out.
 */
export const recommendStorage = (
  locations: StorageLocationModel[],
  limits: StorageQualityLimit[],
  priorities: StorageQualityKey[],
  count = storageRecommendationCount,
): StorageRecommendation[] => {
  if (!limits.length) return [];
  const scored = locations
    .filter((location) => location.batches.length > 0)
    .map((location) => {
      const checks = checkStorageLimits(location, limits, priorities);
      const prioritized = checks.filter((check) => check.priority !== null);
      const distance = checks.reduce(
        (total, check) =>
          total +
          relativeGap(check, limits) *
            (check.priority === null
              ? 1
              : priorities.length - check.priority + 2),
        0,
      );

      return {
        recommendation: {
          location,
          checks,
          metCount: checks.filter((check) => check.status === "met").length,
        },
        // Ordered by priority, so comparing them in turn ranks the first highest.
        priorityMet: prioritized.map((check) => check.status === "met"),
        distance,
      };
    });

  return scored
    .sort((first, second) => {
      for (let index = 0; index < first.priorityMet.length; index += 1) {
        if (first.priorityMet[index] !== second.priorityMet[index])
          return first.priorityMet[index] ? -1 : 1;
      }

      return (
        second.recommendation.metCount - first.recommendation.metCount ||
        first.distance - second.distance
      );
    })
    .slice(0, count)
    .map((item) => item.recommendation);
};
