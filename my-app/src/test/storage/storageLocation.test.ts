import type { StorageBatchModel } from "@/src/core/models/storage/storageLocation.model";
import type { ImportColumn } from "@/src/core/services/import/importFile";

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

import { StorageLocationImportService } from "@/src/core/services/import/storageLocationImport.service";
import { StorageLocationService } from "@/src/core/services/storage/storageLocation.service";
import {
  meetsStorageMinimums,
  parseStorageMinimums,
  serializeStorageMinimum,
} from "@/src/lib/storageQuality";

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

describe("storage quality minimums", () => {
  it("reads minimums in display order and drops unusable ones", () => {
    // Old links may carry a maximum after a second colon; it is ignored.
    expect(
      parseStorageMinimums(["drc:60:65", "pri:70", "ash:", "nope:1", "mv:x"]),
    ).toEqual([
      { key: "pri", min: 70 },
      { key: "drc", min: 60 },
    ]);
    expect(serializeStorageMinimum({ key: "pri", min: 70 })).toBe("pri:70");
  });

  it("keeps only batches reaching every minimum", () => {
    const minimums = parseStorageMinimums(["drc:60", "pri:70"]);

    expect(meetsStorageMinimums(values(62, 70), minimums)).toBe(true);
    expect(meetsStorageMinimums(values(62, 65), minimums)).toBe(false);
    expect(meetsStorageMinimums(values(62, null), minimums)).toBe(false);
    expect(meetsStorageMinimums(values(null), [])).toBe(true);
  });
});

describe("StorageLocationService", () => {
  it("groups matching batches by location, most matches first", async () => {
    db.query.mockResolvedValueOnce([
      [
        { plant: "P1", location: "A01", name: "Pond A", batch: "b1" },
        { plant: "P1", location: "A01", name: "Pond A", batch: "B2" },
        { plant: "P1", location: "A01", name: "Pond A", batch: "B9" },
        { plant: "P2", location: "B01", name: null, batch: "B3" },
        { plant: "P2", location: "B02", name: null, batch: "B4" },
      ],
    ]);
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
    });
    const quality = new Map([
      ["B1", batch("B1", 1, 61)],
      ["B2", batch("B2", 3, 63)],
      ["B3", batch("B3", 10, 64)],
      ["B4", batch("B4", 5, 70)],
    ]);
    const service = new StorageLocationService();

    vi.spyOn(
      service as unknown as { getBatchQuality: () => unknown },
      "getBatchQuality",
    ).mockResolvedValue(quality);

    const locations = await service.getLocations(
      parseStorageMinimums(["drc:61"]),
    );

    expect(
      locations.map((location) => [
        location.location,
        location.batches.map((item) => item.batch),
      ]),
    ).toEqual([
      ["A01", ["B2", "B1"]],
      ["B01", ["B3"]],
      ["B02", ["B4"]],
    ]);
    expect(locations[0]).toMatchObject({
      batchCount: 3,
      qualityBatchCount: 2,
      matchVolumeTon: 4,
    });
    expect(locations[0].averages.drc).toBeCloseTo(62.5);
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
