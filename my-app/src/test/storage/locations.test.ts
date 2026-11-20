import type { StorageBatchModel } from "@/src/core/models/storage";
import type { ImportColumn } from "@/src/core/services/import/file";

import { describe, expect, it, vi } from "vitest";

// No database: the stock rows and batch quality below are made up.
const db = vi.hoisted(() => ({
  query: vi.fn(),
  connection: {
    beginTransaction: vi.fn(),
    query: vi.fn(),
    commit: vi.fn(),
    rollback: vi.fn(),
    release: vi.fn(),
  },
}));

vi.mock("@/src/lib/db", () => ({
  dbPool: { query: db.query, getConnection: async () => db.connection },
}));
// No pond has been closed here; mergedBatches.test.ts covers merged batches.
vi.mock("@/src/core/services/storage/mergedBatches", () => ({
  readMergedBatches: async () => ({
    sources: new Map(),
    tests: new Map(),
    factories: new Map(),
    purchasedOriginals: [],
  }),
}));

import { StorageLocationImportService } from "@/src/core/services/import/storageLocations";
import { StorageLocationService } from "@/src/core/services/storage/locations";
import {
  describeStorageLimit,
  meetsStorageLimits,
  parseStorageLimits,
  parseStorageTolerances,
  storageOutsideSpec,
  storageQualityKeys,
} from "@/src/core/domain/storage/quality";
import {
  buildStorageQuery,
  parseStorageGradeId,
  parseStorageSearch,
} from "@/src/lib/storageQuery";

const values = (drc: number | null, pri: number | null = null) => ({
  drc,
  dirt: null,
  n2: null,
  p0: null,
  p30: null,
  pri,
  mv: null,
  ash: null,
});

describe("storage quality limits", () => {
  it("reads limits in display order and refuses values that are not numbers", () => {
    expect(
      parseStorageLimits([
        { key: "mv", bound: "max", value: 60 },
        { key: "pri", bound: "min", value: 70 },
        { key: "mv", bound: "min", value: 50 },
        { key: "drc", bound: "min", value: 60 },
        { key: "pri", bound: "max", value: 90 },
      ]),
    ).toEqual([
      { key: "pri", bound: "min", value: 70 },
      { key: "pri", bound: "max", value: 90 },
      { key: "mv", bound: "min", value: 50 },
      { key: "mv", bound: "max", value: 60 },
    ]);
    expect(
      parseStorageLimits([{ key: "pri", bound: "min", value: "70" }]),
    ).toBeNull();
    expect(
      parseStorageLimits([{ key: "pri", bound: "min", value: Infinity }]),
    ).toBeNull();
    expect(parseStorageLimits("pri:70")).toBeNull();
  });

  it("shows a single bound with its sign and both as a range", () => {
    const limits = [
      { key: "pri", bound: "min", value: 70 },
      { key: "dirt", bound: "max", value: 0.05 },
      { key: "mv", bound: "min", value: 50 },
      { key: "mv", bound: "max", value: 60 },
    ] as const;

    expect(describeStorageLimit([...limits], "pri")).toBe("≥ 70");
    expect(describeStorageLimit([...limits], "dirt")).toBe("≤ 0.05");
    expect(describeStorageLimit([...limits], "mv")).toBe("50 – 60");
    expect(describeStorageLimit([...limits], "ash")).toBe("");
  });

  it("refuses an MV minimum above its maximum", () => {
    expect(
      parseStorageLimits([
        { key: "mv", bound: "min", value: 70 },
        { key: "mv", bound: "max", value: 60 },
      ]),
    ).toBeNull();
  });

  it("reads a search from the URL and writes it back", () => {
    const search = parseStorageSearch({
      customer: "Acme",
      grade: "4",
      factory: ["H1", "H2", "H1"],
      pri_min: "70",
      mv_min: "50",
      mv_max: "60",
      dirt_max: "x",
    });

    expect(search).toEqual({
      customer: "Acme",
      gradeId: 4,
      limits: [
        { key: "pri", bound: "min", value: 70 },
        { key: "mv", bound: "min", value: 50 },
        { key: "mv", bound: "max", value: 60 },
      ],
      tolerances: {},
      priorities: ["p0", "pri", "mv"],
    });
    expect(parseStorageSearch({ priority: "mv,p0,xx,mv" }).priorities).toEqual([
      "mv",
      "p0",
    ]);
    expect(parseStorageSearch({ priority: "none" }).priorities).toEqual([]);
    expect(
      buildStorageQuery({
        customer: null,
        gradeId: null,
        limits: [],
        tolerances: {},
        priorities: ["mv", "p0", "pri"],
      }),
    ).toBe("?priority=mv%2Cp0%2Cpri");
    expect(
      parseStorageSearch(
        Object.fromEntries(
          new URLSearchParams(buildStorageQuery(search)).entries(),
        ),
      ),
    ).toMatchObject({ customer: "Acme", gradeId: 4, limits: search.limits });
    expect(parseStorageSearch({ mv_min: "70", mv_max: "60" }).limits).toEqual(
      [],
    );
    expect(
      buildStorageQuery({
        customer: null,
        gradeId: null,
        limits: [],
        tolerances: {},
        priorities: ["p0", "pri", "mv"],
      }),
    ).toBe("");
  });

  it("reads a grade id from the URL", () => {
    expect(parseStorageGradeId("12")).toBe(12);
    expect(parseStorageGradeId(["3", "4"])).toBe(3);
    expect(parseStorageGradeId("0")).toBeNull();
    expect(parseStorageGradeId("x")).toBeNull();
    expect(parseStorageGradeId(undefined)).toBeNull();
  });

  it("keeps only values reaching every minimum", () => {
    const limits = [
      { key: "drc", bound: "min", value: 60 },
      { key: "pri", bound: "min", value: 70 },
    ] as const;

    expect(meetsStorageLimits(values(62, 70), [...limits])).toBe(true);
    expect(meetsStorageLimits(values(62, 65), [...limits])).toBe(false);
    expect(meetsStorageLimits(values(62, null), [...limits])).toBe(false);
    expect(meetsStorageLimits(values(null), [])).toBe(true);
  });

  it("keeps values at or under each maximum", () => {
    const limits = [
      { key: "dirt", bound: "max", value: 0.05 },
      { key: "ash", bound: "max", value: 0.5 },
    ] as const;
    const batch = (dirt: number | null, ash: number | null) => ({
      ...values(60),
      dirt,
      ash,
    });

    expect(meetsStorageLimits(batch(0.03, 0.5), [...limits])).toBe(true);
    expect(meetsStorageLimits(batch(0.08, 0.4), [...limits])).toBe(false);
    expect(meetsStorageLimits(batch(0.03, 0.6), [...limits])).toBe(false);
    expect(meetsStorageLimits(batch(null, 0.4), [...limits])).toBe(false);
  });

  it("keeps MV within its range", () => {
    const limits = [
      { key: "mv", bound: "min", value: 50 },
      { key: "mv", bound: "max", value: 60 },
    ] as const;
    const batch = (mv: number) => ({ ...values(60), mv });

    expect(meetsStorageLimits(batch(55), [...limits])).toBe(true);
    expect(meetsStorageLimits(batch(60), [...limits])).toBe(true);
    expect(meetsStorageLimits(batch(49), [...limits])).toBe(false);
    expect(meetsStorageLimits(batch(61), [...limits])).toBe(false);
  });

  it("accepts a miss within its tolerance, naming the quality", () => {
    const limits = [
      { key: "pri", bound: "min", value: 70 },
      { key: "dirt", bound: "max", value: 0.05 },
    ] as const;
    const batch = (pri: number, dirt: number) => ({
      ...values(60),
      pri,
      dirt,
    });
    const tolerances = { pri: 3, dirt: 0.01 };

    expect(meetsStorageLimits(batch(72, 0.04), [...limits], tolerances)).toBe(
      true,
    );
    // PRI 67 is 3 under, and Dirt 0.06 is 0.01 over: both accepted.
    expect(meetsStorageLimits(batch(67, 0.06), [...limits], tolerances)).toBe(
      true,
    );
    // PRI 66.9 misses by more than 3.
    expect(meetsStorageLimits(batch(66.9, 0.04), [...limits], tolerances)).toBe(
      false,
    );
    // No tolerance: as strict as before.
    expect(meetsStorageLimits(batch(69, 0.04), [...limits])).toBe(false);
  });

  it("names the qualities a location passes only by their tolerance", () => {
    const limits = [
      { key: "pri", bound: "min", value: 70 },
      { key: "dirt", bound: "max", value: 0.05 },
    ] as const;
    const batch = (pri: number | null, dirt: number) => ({
      ...values(60),
      pri,
      dirt,
    });

    // Within every limit: none outside.
    expect(storageOutsideSpec(batch(72, 0.04), [...limits])).toEqual([]);
    // Exactly on a limit is within it.
    expect(storageOutsideSpec(batch(70, 0.05), [...limits])).toEqual([]);
    // Both missed (by any amount): both named, in display order.
    expect(storageOutsideSpec(batch(67, 0.06), [...limits])).toEqual(
      storageQualityKeys.filter((key) => key === "pri" || key === "dirt"),
    );
    // A missing value fails the search outright, so it is not "outside".
    expect(storageOutsideSpec(batch(null, 0.04), [...limits])).toEqual([]);
  });

  it("reads tolerances of zero or more, and writes them to the URL", () => {
    expect(parseStorageTolerances({ pri: 3, mv: 0, zz: 1 })).toEqual({
      pri: 3,
    });
    expect(parseStorageTolerances({ pri: -1 })).toBeNull();
    expect(parseStorageTolerances(undefined)).toEqual({});
    const query = buildStorageQuery({
      customer: null,
      gradeId: null,
      limits: [{ key: "pri", bound: "min", value: 70 }],
      tolerances: { pri: 3 },
      priorities: ["p0", "pri", "mv"],
    });

    expect(query).toBe("?pri_min=70&pri_tol=3");
    expect(
      parseStorageSearch({ pri_min: "70", pri_tol: "3", mv_tol: "-2" })
        .tolerances,
    ).toEqual({ pri: 3 });
  });
});

describe("StorageLocationService", () => {
  const batch = (
    name: string,
    volumeTon: number,
    drc: number,
  ): StorageBatchModel => ({
    batch: name,
    materialDescription: "CUPLUMP",
    lastDocumentDate: null,
    volumeTon,
    values: values(drc),
    provinces: [],
  });
  const quality = new Map([
    ["B1", batch("B1", 1, 61)],
    ["B2", batch("B2", 3, 63)],
    ["B3", batch("B3", 10, 64)],
    ["B4", batch("B4", 5, 70)],
  ]);

  // The stock rows, then the factory each batch was bought for: plant P1's
  // batches went to H2 and P2's to H1.
  const load = (
    search: Partial<Parameters<StorageLocationService["getLocations"]>[0]>,
  ) => {
    db.query
      .mockResolvedValueOnce([
        [
          { plant: "P1", location: "A01", name: "Pond A", batch: "b1" },
          { plant: "P1", location: "A01", name: "Pond A", batch: "B2" },
          { plant: "P1", location: "A01", name: "Pond A", batch: "B9" },
          { plant: "P1", location: "C01", name: null, batch: "B10" },
          { plant: "P2", location: "B01", name: null, batch: "B3" },
          { plant: "P2", location: "B02", name: null, batch: "B4" },
        ],
      ])
      .mockResolvedValueOnce([
        [
          { batch: "B1", factoryCode: "H2" },
          { batch: "B2", factoryCode: "H2" },
          { batch: "B3", factoryCode: "H1" },
          { batch: "B4", factoryCode: "H1" },
        ],
      ]);
    const service = new StorageLocationService();

    vi.spyOn(
      service as unknown as { getBatchQuality: () => unknown },
      "getBatchQuality",
    ).mockResolvedValue(quality);

    return service.getLocations({ limits: [], ...search });
  };

  it("shows every location without a search, by storage location", async () => {
    const locations = await load({});

    expect(
      locations.map((location) => [
        location.location,
        location.factoryCode,
        location.batches.map((item) => item.batch),
      ]),
    ).toEqual([
      ["A01", "H2", ["B2", "B1"]],
      ["B01", "H1", ["B3"]],
      ["B02", "H1", ["B4"]],
      // None of C01's batches were purchased, so it has no factory.
      ["C01", null, []],
    ]);
  });

  it("keeps the locations of every factory whose averages are within the limits", async () => {
    const locations = await load({
      limits: [{ key: "drc", bound: "min", value: 65 }],
    });

    expect(
      locations.map((location) => [
        location.location,
        location.batches.map((item) => item.batch),
      ]),
    ).toEqual([["B02", ["B4"]]]);

    // B1 (61) is under the limit, but the location's average (62.5) is not,
    // so the location is kept with every batch.
    const [pond] = await load({
      limits: [{ key: "drc", bound: "min", value: 62 }],
    });

    expect(pond.batches.map((item) => item.batch)).toEqual(["B2", "B1"]);
    expect(pond).toMatchObject({
      location: "A01",
      factoryCode: "H2",
      batchCount: 3,
      qualityBatchCount: 2,
      matchVolumeTon: 4,
    });
    expect(pond.averages.drc).toBeCloseTo(62.5);

    // Every batch of A01 is within the range, but not its average.
    await expect(
      load({
        limits: [
          { key: "drc", bound: "min", value: 63 },
          { key: "drc", bound: "max", value: 63.5 },
        ],
      }),
    ).resolves.toEqual([]);
  });

  it("sorts storage locations by name, numbers by value, then by plant", async () => {
    db.query
      .mockResolvedValueOnce([
        [
          { plant: "P2", location: "a10", name: null, batch: "B1" },
          { plant: "P1", location: "B01", name: null, batch: "B2" },
          { plant: "P2", location: "A2", name: null, batch: "B3" },
          { plant: "P1", location: "A2", name: null, batch: "B4" },
        ],
      ])
      .mockResolvedValueOnce([[]]);
    const service = new StorageLocationService();

    vi.spyOn(
      service as unknown as { getBatchQuality: () => unknown },
      "getBatchQuality",
    ).mockResolvedValue(new Map());

    expect(
      (await service.getLocations({ limits: [] })).map(
        (location) => `${location.plant}/${location.location}`,
      ),
    ).toEqual(["P1/A2", "P2/A2", "P2/a10", "P1/B01"]);
  });
});

describe("StorageLocationImportService", () => {
  const columns = [
    {
      name: "Plant",
      type: "varchar",
      nullable: "YES",
      defaultValue: null,
      extraInfo: "",
    },
    {
      name: "Storage Location",
      type: "varchar",
      nullable: "YES",
      defaultValue: null,
      extraInfo: "",
    },
    {
      name: "Batch",
      type: "varchar",
      nullable: "YES",
      defaultValue: null,
      extraInfo: "",
    },
    {
      name: "Unrestricted",
      type: "int",
      nullable: "YES",
      defaultValue: null,
      extraInfo: "",
    },
  ] as ImportColumn[];
  const csv = (body: string) => new File([body], "stock.csv");
  const service = () => {
    const instance = new StorageLocationImportService();

    vi.spyOn(instance, "columns").mockResolvedValue(columns);

    return instance;
  };

  it("replaces the whole table with the file", async () => {
    db.connection.query.mockClear();

    await expect(
      service().importFile(
        csv(
          "Plant,Storage Location,Batch,Unrestricted\nP1,A01,B1,10\nP1,A02,B2,5\nP1,A02,,3\nP1,A03,,1\n",
        ),
      ),
    ).resolves.toBe(4);
    const statements = db.connection.query.mock.calls.map(([sql]) =>
      String(sql),
    );

    expect(statements[0]).toBe("DELETE FROM `tb_storage_location`");
    expect(statements[1]).toContain(
      "INSERT INTO `tb_storage_location` (`Plant`, `Storage Location`, `Batch`, `Unrestricted`)",
    );
    expect(db.connection.commit).toHaveBeenCalled();
  });

  it("refuses repeated batches and missing key columns before touching the table", async () => {
    db.connection.query.mockClear();

    await expect(
      service().importFile(
        csv("Plant,Storage Location,Batch\nP1,A01,B1\nP1,A02,B1\n"),
      ),
    ).rejects.toThrow("Batch ซ้ำ");
    await expect(
      service().importFile(csv("Plant,Batch\nP1,B1\n")),
    ).rejects.toThrow("Storage Location");
    expect(db.connection.query).not.toHaveBeenCalled();
  });
});
