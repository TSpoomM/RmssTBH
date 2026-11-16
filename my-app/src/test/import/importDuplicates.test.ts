import { beforeEach, describe, expect, it, vi } from "vitest";

import { MaterialImportService } from "@/src/core/services/import/materialImport.service";

// Lines already in the database, as the batch lookup returns them.
const { existing } = vi.hoisted(() => ({
  existing: [] as { batch: string; entryDate: string; entryTime: string }[],
}));

vi.mock("@/src/lib/db", () => ({
  dbPool: { query: vi.fn(async () => [existing]) },
}));

const headers = ["Batch", "Entry Date", "Time of Entry", "Qty in Un. of Entry"];
const skip = (rows: unknown[][]) =>
  (
    new MaterialImportService() as unknown as {
      skipImportedLines: (h: string[], r: unknown[][]) => Promise<unknown[][]>;
    }
  ).skipImportedLines(headers, rows);

describe("skipping repeated import lines", () => {
  beforeEach(() => {
    existing.length = 0;
  });

  it("keeps a purchase and its cancellation, which SAP entered at different times", async () => {
    const rows = [
      ["B1", "2025-03-14", "11:35:57", 125],
      ["B1", "2025-03-14", "11:42:00", -125],
      ["B1", "2025-03-14", "11:46:51", 125],
    ];

    expect(await skip(rows)).toEqual(rows);
  });

  it("keeps only the last copy of a line the file repeats", async () => {
    const rows = [
      ["B1", "2025-03-14", "11:35:57", 100],
      ["B2", "2025-03-14", "11:35:57", 7],
      ["b1 ", "2025-03-14", "11:35:57", 125],
    ];

    expect(await skip(rows)).toEqual([rows[1], rows[2]]);
  });

  it("skips lines already imported, matching batch without case", async () => {
    existing.push({
      batch: "B1",
      entryDate: "2025-03-14",
      entryTime: "11:35:57",
    });
    const rows = [
      ["b1", "2025-03-14", "11:35:57", 125],
      ["B1", "2025-03-14", "11:42:00", -125],
    ];

    expect(await skip(rows)).toEqual([rows[1]]);
  });

  it("keeps lines it can't tell apart: no batch, date or time", async () => {
    const rows = [
      ["", "2025-03-14", "11:35:57", 1],
      ["", "2025-03-14", "11:35:57", 2],
      ["B1", "2025-03-14", "", 3],
      ["B1", "2025-03-14", "", -3],
      ["B1", null, "11:35:57", 4],
      ["B1", null, "11:35:57", -4],
    ];

    expect(await skip(rows)).toEqual(rows);
  });
});
