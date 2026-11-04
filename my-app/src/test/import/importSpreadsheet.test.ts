import { describe, expect, it } from "vitest";
import { utils, write } from "xlsx";

import { ImportCsv } from "../../lib/importCsv";
import { ImportDate } from "../../lib/importDate";
import { ImportSpreadsheet } from "../../lib/importSpreadsheet";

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
});
