import { describe, expect, it } from "vitest";
import { nextTableSort, sortTableRows } from "./sortableTableHeader";

describe("table sorting", () => {
  const rows = [
    { name: "A", value: 2 },
    { name: "B", value: null },
    { name: "C", value: 5 },
  ];

  it("cycles through descending, ascending, and original order", () => {
    const descending = nextTableSort(null, "value");
    expect(sortTableRows(rows, descending, (row) => row.value).map((row) => row.name))
      .toEqual(["C", "A", "B"]);

    const ascending = nextTableSort(descending, "value");
    expect(sortTableRows(rows, ascending, (row) => row.value).map((row) => row.name))
      .toEqual(["A", "C", "B"]);

    const normal = nextTableSort(ascending, "value");
    expect(normal).toBeNull();
    expect(sortTableRows(rows, normal, (row) => row.value).map((row) => row.name))
      .toEqual(["A", "B", "C"]);
    expect(rows.map((row) => row.name)).toEqual(["A", "B", "C"]);
  });
});
