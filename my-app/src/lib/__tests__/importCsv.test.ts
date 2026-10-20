import { describe, expect, it } from "vitest";
import { parseCsv } from "../importCsv";

describe("parseCsv", () => {
  it("reads BOM, quoted commas, escaped quotes, and embedded newlines", () => {
    expect(
      parseCsv('\uFEFFName,Note\r\n"A,B","line 1\nline ""2"""\r\n'),
    ).toEqual([
      ["Name", "Note"],
      ["A,B", 'line 1\nline "2"'],
    ]);
  });

  it("rejects an unfinished quoted value", () => {
    expect(() => parseCsv('Name\n"unfinished')).toThrow();
  });
});
