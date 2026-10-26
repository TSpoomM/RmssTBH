import { describe, expect, it } from "vitest";
import { parseImportNumber } from "../importNumber";

describe("parseImportNumber", () => {
  it("accepts a normal decimal", () => {
    expect(parseImportNumber("34.5")).toBe(34.5);
  });

  it("removes invisible format characters from spreadsheet exports", () => {
    expect(parseImportNumber("34.5\u200B")).toBe(34.5);
    expect(parseImportNumber("\u200E34.5\uFEFF")).toBe(34.5);
    expect(parseImportNumber("３４．５")).toBe(34.5);
  });

  it("still rejects text and non-finite values", () => {
    expect(parseImportNumber("34.5 note")).toBeNull();
    expect(parseImportNumber("Infinity")).toBeNull();
    expect(parseImportNumber("\u200B")).toBeNull();
  });
});
