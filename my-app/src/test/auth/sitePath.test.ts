import { describe, expect, it } from "vitest";

import { isSitePath } from "@/src/lib/sitePath";

describe("isSitePath", () => {
  it("accepts a page of this site", () => {
    expect(isSitePath("/")).toBe(true);
    expect(isSitePath("/purchasing?factory=H7")).toBe(true);
    expect(isSitePath("/logs?tab=history")).toBe(true);
  });

  it("refuses anything that leads to another site", () => {
    expect(isSitePath("//evil.example/login")).toBe(false);
    // A backslash, which browsers read as a slash.
    expect(isSitePath(String.raw`/\evil.example`)).toBe(false);
    expect(isSitePath("https://evil.example")).toBe(false);
    expect(isSitePath("javascript:alert(1)")).toBe(false);
    expect(isSitePath("evil.example")).toBe(false);
    expect(isSitePath("")).toBe(false);
  });
});
