import type {
  StorageLocationModel,
  StorageQualityLimit,
  StorageQualityValues,
} from "@/src/core/models/storage/storageLocation.model";

import { describe, expect, it } from "vitest";

import {
  checkStorageLimits,
  recommendStorage,
} from "@/src/lib/storageRecommendation";

// Made-up locations: only their averages matter here.
const location = (
  name: string,
  averages: Partial<StorageQualityValues>,
  hasBatches = true,
): StorageLocationModel => ({
  plant: "P1",
  location: name,
  name: null,
  factoryCode: "H1",
  batchCount: 1,
  qualityBatchCount: 1,
  batches: hasBatches
    ? [
        {
          batch: name,
          materialDescription: "CUPLUMP",
          lastDocumentDate: null,
          volumeTon: 1,
          values: {} as StorageQualityValues,
          provinces: [],
        },
      ]
    : [],
  matchVolumeTon: 1,
  averages: {
    drc: null,
    dirt: null,
    n2: null,
    p0: null,
    p30: null,
    pri: null,
    mv: null,
    ash: null,
    ...averages,
  },
});

const limits: StorageQualityLimit[] = [
  { key: "p0", bound: "min", value: 30 },
  { key: "pri", bound: "min", value: 60 },
  { key: "mv", bound: "min", value: 50 },
  { key: "mv", bound: "max", value: 60 },
];

describe("storage recommendations", () => {
  it("checks each limited quality, priorities first", () => {
    expect(
      checkStorageLimits(location("A", { p0: 28, pri: 65, mv: 62 }), limits, [
        "mv",
        "p0",
      ]),
    ).toEqual([
      { key: "mv", value: 62, status: "high", gap: 2, priority: 1 },
      { key: "p0", value: 28, status: "low", gap: 2, priority: 2 },
      { key: "pri", value: 65, status: "met", gap: 0, priority: null },
    ]);
  });

  it("ranks locations meeting the first priority above those meeting more of the rest", () => {
    const locations = [
      // Meets PRI and MV, misses P0 slightly.
      location("A", { p0: 29.5, pri: 65, mv: 55 }),
      // Meets P0 only, far off on the rest.
      location("B", { p0: 31, pri: 40, mv: 80 }),
      // Meets P0 and PRI.
      location("C", { p0: 32, pri: 61, mv: 63 }),
      location("D", {}, false),
    ];

    expect(
      recommendStorage(locations, limits, ["p0", "pri", "mv"]).map(
        (item) => item.location.location,
      ),
    ).toEqual(["C", "B", "A"]);
    // With MV first, A (the only one within MV) comes first.
    expect(
      recommendStorage(locations, limits, ["mv", "p0", "pri"]).map(
        (item) => item.location.location,
      ),
    ).toEqual(["A", "C", "B"]);
  });

  it("ranks by limits met, then by how close the rest are, without priorities", () => {
    const locations = [
      location("A", { p0: 20, pri: 61, mv: 55 }),
      location("B", { p0: 29, pri: 61, mv: 55 }),
      location("C", { p0: 20, pri: 40, mv: 55 }),
    ];

    expect(
      recommendStorage(locations, limits, []).map((item) => [
        item.location.location,
        item.metCount,
      ]),
    ).toEqual([
      ["B", 2],
      ["A", 2],
      ["C", 1],
    ]);
  });

  it("suggests nothing without limits and at most the asked number", () => {
    const locations = ["A", "B", "C"].map((name) => location(name, { p0: 1 }));

    expect(recommendStorage(locations, [], ["p0"])).toEqual([]);
    expect(recommendStorage(locations, limits, ["p0"], 2)).toHaveLength(2);
  });
});
