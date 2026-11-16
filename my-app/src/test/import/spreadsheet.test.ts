import { describe, expect, it } from "vitest";
import { utils, write } from "xlsx";

import { ImportCsv } from "../../lib/import/csv";
import { ImportDate } from "../../lib/import/date";
import { ImportSpreadsheet } from "../../lib/import/spreadsheet";

describe("import Excel workbooks", () => {
  it.each(["xlsx", "biff8"] as const)(
    "reads %s and maps %DRC to the database DRC column",
    (bookType) => {
      const workbook = utils.book_new();

      utils.book_append_sheet(
        workbook,
        utils.aoa_to_sheet([
          ["Unused", "Plant", "%DRC", "Document Date"],
          ["ignored", "H1", 72.5, 45292],
        ]),
        "Materials",
      );
      const bytes = write(workbook, { bookType, type: "buffer" }) as Uint8Array;
      const rows = ImportSpreadsheet.parse(bytes);
      const selection = ImportCsv.selectColumns(rows[0], [
        { name: "Plant", nullable: "YES", defaultValue: null },
        { name: "DRC", nullable: "YES", defaultValue: null },
        { name: "Document Date", nullable: "YES", defaultValue: null },
      ]);

      expect(selection).toEqual({
        mapped: [
          { name: "Plant", index: 1 },
          { name: "DRC", index: 2 },
          { name: "Document Date", index: 3 },
        ],
        duplicates: [],
        missingRequired: [],
      });
      expect(rows[1][selection.mapped[1].index]).toBe("72.5");
      expect(ImportDate.normalize(rows[1][selection.mapped[2].index])).toBe(
        "2024-01-01",
      );
    },
  );

  it("reads date, time and date-time cells in local time", () => {
    const sheet = utils.aoa_to_sheet([["Entry Date", "Time of Entry", "At"]]);

    // 46000 is 2025-12-09; .5729166667 of a day is 13:45.
    sheet.A2 = { t: "n", v: 46000, z: "dd.mm.yyyy" };
    sheet.B2 = { t: "n", v: 0.5729166667, z: "hh:mm:ss" };
    sheet.C2 = { t: "n", v: 46000.25, z: "dd.mm.yyyy hh:mm" };
    sheet["!ref"] = "A1:C2";
    const workbook = utils.book_new();

    utils.book_append_sheet(workbook, sheet, "Materials");
    const rows = ImportSpreadsheet.parse(
      write(workbook, { bookType: "xlsx", type: "buffer" }) as Uint8Array,
    );

    expect(rows[1]).toEqual(["2025-12-09", "13:45:00", "2025-12-09 06:00:00"]);
  });
});
