import type { StorageLocationModel } from "@/src/core/models/storage";

import { describe, expect, it } from "vitest";

import {
  getRubberType,
  locationKey,
  sortLocations,
} from "@/src/core/domain/storage/locations";

const values = (drc: number | null) => ({
  drc,
  dirt: null,
  n2: null,
  p0: null,
  p30: null,
  pri: null,
  mv: null,
  ash: null,
});

const location = (
  plant: string,
  name: string,
  volume: number,
  drc: number | null,
  materials: string[] = ["CUPLUMP RUBBER"],
): StorageLocationModel => ({
  plant,
  location: name,
  name: null,
  factoryCode: "H1",
  batchCount: materials.length,
  qualityBatchCount: materials.length,
  batches: materials.map((materialDescription, index) => ({
    batch: `${name}-${index}`,
    materialDescription,
    lastDocumentDate: null,
    volumeTon: volume,
    values: values(drc),
    provinces: [],
  })),
  matchVolumeTon: volume,
  averages: values(drc),
});

describe("storage locations", () => {
  it("sorts names by number value (A2 before A10), then by plant", () => {
    const sorted = sortLocations(
      [
        location("P2", "A10", 1, 1),
        location("P1", "A2", 1, 1),
        location("P1", "A10", 1, 1),
      ],
      { key: "location", direction: "asc" },
    );

    expect(sorted.map(locationKey)).toEqual(["P1|A2", "P1|A10", "P2|A10"]);
  });

  it("puts locations without the value last, whichever way the column sorts", () => {
    const rows = [
      location("P", "A", 1, 60),
      location("P", "B", 1, null),
      location("P", "C", 1, 70),
    ];

    expect(
      sortLocations(rows, { key: "drc", direction: "desc" }).map(
        (row) => row.location,
      ),
    ).toEqual(["C", "A", "B"]);
    expect(
      sortLocations(rows, { key: "drc", direction: "asc" }).map(
        (row) => row.location,
      ),
    ).toEqual(["A", "C", "B"]);
    // The list it was given is left as it was.
    expect(rows.map((row) => row.location)).toEqual(["A", "B", "C"]);
  });

  it("tells the kind of rubber a location holds from its batches", () => {
    expect(getRubberType(location("P", "A", 1, 1))).toBe("nonTnr");
    expect(
      getRubberType(location("P", "B", 1, 1, ["CUPLUMP RUBBER - TRACEABLE"])),
    ).toBe("tnr");
    expect(
      getRubberType(location("P", "C", 1, 1, ["FSC CUPLUMP RUBBER"])),
    ).toBe("fsc");
  });
});
