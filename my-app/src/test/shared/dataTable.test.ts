import { describe, expect, it } from "vitest";

import { TableRows } from "../../components/ui/dataTable";

describe("DataTable sorting", () => {
  const rows = [
    { name: "A", value: 2 },
    { name: "B", value: null },
    { name: "C", value: 5 },
  ];

  it("cycles through descending, ascending, and original order", () => {
    const descending = TableRows.nextSort(null, "value");

    expect(
      TableRows.sort(rows, descending, (row) => row.value).map(
        (row) => row.name,
      ),
    ).toEqual(["C", "A", "B"]);

    const ascending = TableRows.nextSort(descending, "value");

    expect(
      TableRows.sort(rows, ascending, (row) => row.value).map(
        (row) => row.name,
      ),
    ).toEqual(["A", "C", "B"]);

    const normal = TableRows.nextSort(ascending, "value");

    expect(normal).toBeNull();
    expect(
      TableRows.sort(rows, normal, (row) => row.value).map((row) => row.name),
    ).toEqual(["A", "B", "C"]);
    expect(rows.map((row) => row.name)).toEqual(["A", "B", "C"]);
  });

  it("sorts the full data set before keeping the top rows", () => {
    const allRows = Array.from({ length: 12 }, (_, index) => ({
      name: `Vendor ${index + 1}`,
      volume: 12 - index,
      dirt: index === 11 ? 99 : index,
    }));

    expect(
      TableRows.select(
        allRows,
        null,
        (row, key) => row[key as "volume" | "dirt"],
        10,
      ),
    ).toHaveLength(10);
    expect(
      TableRows.select(
        allRows,
        { key: "dirt", direction: "descending" },
        (row, key) => row[key as "volume" | "dirt"],
        10,
      )[0].name,
    ).toBe("Vendor 12");
  });
});
