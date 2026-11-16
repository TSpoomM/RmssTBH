import { describe, expect, it } from "vitest";

import { ImportNumber } from "../../lib/import/number";

describe("parseImportNumber", () => {
  it("accepts a normal decimal", () => {
    expect(ImportNumber.parse("34.5")).toBe(34.5);
  });

  it("removes invisible format characters from spreadsheet exports", () => {
    expect(ImportNumber.parse("34.5\u200B")).toBe(34.5);
    expect(ImportNumber.parse("\u200E34.5\uFEFF")).toBe(34.5);
    expect(ImportNumber.parse("３４．５")).toBe(34.5);
  });

  it("still rejects text and non-finite values", () => {
    expect(ImportNumber.parse("34.5 note")).toBeNull();
    expect(ImportNumber.parse("Infinity")).toBeNull();
    expect(ImportNumber.parse("\u200B")).toBeNull();
  });
});
