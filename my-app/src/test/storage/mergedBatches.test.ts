import type {
  StorageBatchModel,
  StorageQualityValues,
} from "@/src/core/models/storage";

import { describe, expect, it } from "vitest";

import {
  findMergedFactory,
  findOriginPond,
  resolveMergedBatches,
  type BatchMergeSource,
} from "@/src/core/domain/storage/mergedBatches";

const values = (
  partial: Partial<StorageQualityValues> = {},
): StorageQualityValues => ({
  drc: null,
  dirt: null,
  n2: null,
  p0: null,
  p30: null,
  pri: null,
  mv: null,
  ash: null,
  ...partial,
});

const purchase = (
  batch: string,
  volumeTon: number,
  quality: Partial<StorageQualityValues>,
  province = "Songkhla",
): [string, StorageBatchModel] => [
  batch.toUpperCase(),
  {
    batch,
    materialDescription: "Cup lump",
    lastDocumentDate: "2026-10-01",
    volumeTon,
    values: values(quality),
    provinces: [{ name: province, volumeTon }],
  },
];

const source = (
  originalBatch: string,
  originalQuantity: number,
  location: string | null = "R01",
): BatchMergeSource => ({
  originalBatch,
  originalQuantity,
  mergedQuantity: null,
  grDate: "2026-11-01",
  material: null,
  plant: "P1",
  location,
});

describe("findOriginPond", () => {
  it("finds the pond most of a merged batch came from, not the system location", () => {
    const sources = new Map([
      [
        "1930001",
        [
          source("A1", 1000, "R01"),
          source("A2", 3000, "R02"),
          source("A3", 9000, "PS00"),
        ],
      ],
    ]);

    expect(findOriginPond("1930001", sources, "PS00")).toEqual({
      plant: "P1",
      location: "R02",
    });
    expect(findOriginPond("A1", sources, "PS00")).toBeNull();
  });

  it("follows a pond closed again back to where its rubber stays", () => {
    const sources = new Map([
      ["1930001", [source("A1", 1000, "R07")]],
      ["1930002", [source("1930001", 1000, "PS00")]],
    ]);

    expect(findOriginPond("1930002", sources, "PS00")).toEqual({
      plant: "P1",
      location: "R07",
    });
  });
});

describe("resolveMergedBatches", () => {
  const purchased = new Map([
    purchase("A1", 10, { p0: 30, dirt: 0.1 }, "Songkhla"),
    purchase("A2", 20, { p0: 40 }, "Trang"),
  ]);

  it("weights each value by how much of each original went in, skipping originals without the value", () => {
    const merged = resolveMergedBatches(["1930001"], {
      sources: new Map([["1930001", [source("A1", 1000), source("A2", 3000)]]]),
      purchased,
    }).get("1930001")!;

    expect(merged.values.pri).toBeNull();
    expect(merged.values.p0).toBe(37.5);
    // Only A1 has Dirt, so it is A1's value rather than diluted by A2.
    expect(merged.values.dirt).toBe(0.1);
    expect(merged.values.ash).toBeNull();
    expect(merged.volumeTon).toBe(4);
    expect(merged.provinces).toEqual([
      { name: "Trang", volumeTon: 3 },
      { name: "Songkhla", volumeTon: 1 },
    ]);
  });

  it("follows a pond closed again through each layer", () => {
    const merged = resolveMergedBatches(["1930002"], {
      sources: new Map([
        ["1930001", [source("A1", 1000), source("A2", 3000)]],
        ["1930002", [source("1930001", 4000), source("A1", 4000)]],
      ]),
      purchased,
    }).get("1930002")!;

    // Half 1930001 (P0 37.5), half A1 (P0 30).
    expect(merged.values.p0).toBe(33.75);
    expect(merged.volumeTon).toBe(8);
  });

  it("leaves out stored batches that were never merged and survives a cycle", () => {
    const merged = resolveMergedBatches(["A1", "1930003"], {
      sources: new Map([["1930003", [source("1930003", 1000)]]]),
      purchased,
    });

    expect(merged.has("A1")).toBe(false);
    expect(merged.get("1930003")?.values.p0 ?? null).toBeNull();
  });
});

describe("findMergedFactory", () => {
  const factories = new Map([
    ["A1", "01"],
    ["A2", "02"],
  ]);

  it("takes the factory most of the rubber was bought for", () => {
    const sources = new Map([
      ["1930001", [source("A1", 1000), source("A2", 3000)]],
    ]);

    expect(findMergedFactory("1930001", sources, factories)).toBe("02");
  });

  it("weights through every layer and survives a cycle", () => {
    const sources = new Map([
      ["1930001", [source("A2", 1000)]],
      // 1930001 is 2,000 kg here, A1 3,000 kg: factory 01 wins.
      ["1930002", [source("1930001", 2000), source("A1", 3000)]],
      ["1930003", [source("1930003", 1000)]],
    ]);

    expect(findMergedFactory("1930002", sources, factories)).toBe("01");
    expect(findMergedFactory("1930003", sources, factories)).toBeNull();
  });
});
