import { describe, expect, it } from "vitest";

import {
  readViewParam,
  sanitizeAnalysisQuery,
  withViewParam,
} from "@/src/lib/analysisQuery";

describe("the open saved view in the URL", () => {
  it("is added, replaced and removed without touching the rest", () => {
    const query = "?factory=H7&w=volume-monthly.line.6";
    const opened = withViewParam(query, 12);

    expect(readViewParam(opened)).toBe(12);
    expect(readViewParam(withViewParam(opened, 3))).toBe(3);
    expect(withViewParam(opened, null)).toBe(query);
    // A built-in template's id is negative.
    expect(readViewParam(withViewParam(query, -3))).toBe(-3);
    expect(readViewParam("?view=0")).toBeNull();
    expect(readViewParam("?view=abc")).toBeNull();
    expect(readViewParam("")).toBeNull();
  });

  it("is never part of what a view saves", () => {
    const query = "?w=volume-monthly.line.6";

    expect(sanitizeAnalysisQuery(withViewParam(query, 12))).toBe(
      sanitizeAnalysisQuery(query),
    );
  });
});
