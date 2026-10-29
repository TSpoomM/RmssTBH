import { describe, expect, it } from "vitest";
import { ImportCsv } from "../../lib/importCsv";

describe("parseCsv", () => {
  it("reads BOM, quoted commas, escaped quotes, and embedded newlines", () => {
    expect(
      ImportCsv.parse('\uFEFFName,Note\r\n"A,B","line 1\nline ""2"""\r\n'),
    ).toEqual([
      ["Name", "Note"],
      ["A,B", 'line 1\nline "2"'],
    ]);
  });

  it("rejects an unfinished quoted value", () => {
    expect(() => ImportCsv.parse('Name\n"unfinished')).toThrow();
  });

  it("reads semicolon and tab separated Excel exports", () => {
    expect(ImportCsv.parse('Name;Note\r\n"A;B";one\r\n')).toEqual([
      ["Name", "Note"],
      ["A;B", "one"],
    ]);
    expect(ImportCsv.parse("Name\tNote\r\nA\tone\r\n")).toEqual([
      ["Name", "Note"],
      ["A", "one"],
    ]);
  });
});

describe("decodeCsv", () => {
  it("reads UTF-16LE CSV from Excel", () => {
    const bytes = new Uint8Array([
      0xff,
      0xfe,
      ...Buffer.from("Name,จังหวัด\r\nA,กรุงเทพ\r\n", "utf16le"),
    ]);
    expect(ImportCsv.parse(ImportCsv.decode(bytes))[1]).toEqual(["A", "กรุงเทพ"]);
  });

  it("identifies a renamed Excel workbook", () => {
    expect(() => ImportCsv.decode(new Uint8Array([0x50, 0x4b, 0x03, 0x04]))).toThrow(
      "Excel",
    );
  });
});

describe("compareCsvHeaders", () => {
  it("maps whitespace and case variants to database column names", () => {
    expect(
      ImportCsv.compareHeaders(
        [" posting   date ", "VENDOR"],
        ["Posting Date", "Vendor"],
      ),
    ).toEqual({
      duplicates: [],
      expected: ["Posting Date", "Vendor"],
      missing: [],
      unexpected: [],
    });
  });

  it("reports missing, extra, and duplicate columns", () => {
    expect(
      ImportCsv.compareHeaders(
        ["Vendor", " vendor ", "Other"],
        ["Vendor", "Province"],
      ),
    ).toEqual({
      duplicates: [" vendor "],
      expected: ["Vendor", "Vendor", undefined],
      missing: ["Province"],
      unexpected: ["Other"],
    });
  });

  it("maps the observed %DRC and repeated Order Unit headers", () => {
    const comparison = ImportCsv.compareHeaders(
      ["Plant", "%DRC", "Order Unit", "Order Unit", "Document Date"],
      ["Plant", "DRC", "Order Unit", "Order Unit1", "Document Date"],
    );
    expect(comparison).toEqual({
      duplicates: [],
      expected: ["Plant", "DRC", "Order Unit", "Order Unit1", "Document Date"],
      missing: [],
      unexpected: [],
    });
  });

  it("does not replace an existing DRC or Order Unit1 column", () => {
    const comparison = ImportCsv.compareHeaders(
      ["DRC", "%DRC", "Order Unit", "Order Unit1", "Order Unit"],
      ["DRC", "Order Unit", "Order Unit1"],
    );
    expect(comparison.unexpected).toEqual(["%DRC"]);
    expect(comparison.duplicates).toEqual(["Order Unit"]);
  });
});

describe("omitLegacyDateColumn", () => {
  it("removes Date and its values while keeping Document Date", () => {
    const rows = [
      ["Plant", " Date ", "Document Date"],
      ["A", "2025-01-01", "2025-02-03"],
    ];
    const cleaned = ImportCsv.omitLegacyDateColumn(rows);
    expect(cleaned).toEqual([
      ["Plant", "Document Date"],
      ["A", "2025-02-03"],
    ]);
    expect(
      ImportCsv.compareHeaders(cleaned[0], ["Plant", "Document Date"]).unexpected,
    ).toEqual([]);
  });

  it("rejects a row with a different column count before removing Date", () => {
    expect(() =>
      ImportCsv.omitLegacyDateColumn([
        ["Plant", "Document Date", "Date"],
        ["A", "2025-02-03"],
      ]),
    ).toThrow("แถว 2");
  });

  it("leaves duplicate Date headers for header validation", () => {
    const rows = [["Document Date", "Date", " date "]];
    expect(ImportCsv.omitLegacyDateColumn(rows)).toBe(rows);
  });
});
