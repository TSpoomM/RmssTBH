import { describe, expect, it } from "vitest";

import {
  documentTestColumns,
  hasOtherTestPredicate,
  testedDocumentPredicate,
  testSummaryColumns,
  toTestResults,
  toTestTrendResults,
} from "@/src/core/services/summary/qualityTests";

describe("quality test SQL", () => {
  it("weights each test by the quantity it was measured on", () => {
    // A value and its quantity per test.
    expect(documentTestColumns.split(",\n")).toHaveLength(16);
    expect(documentTestColumns).toContain(
      "SUM(`test_drc_sum`) / NULLIF(SUM(`test_drc_qty`), 0) AS drc",
    );
    expect(documentTestColumns).toContain("SUM(`test_drc_qty`) AS drcQty");
    expect(testSummaryColumns).toContain(
      "COUNT(pri) AS priCount, SUM(pri * priQty) / NULLIF(SUM(CASE WHEN pri IS NOT NULL THEN priQty END), 0) AS priAverage",
    );
  });

  it("counts a document as tested only with DRC and another test", () => {
    expect(hasOtherTestPredicate).not.toContain("drc");
    expect(testedDocumentPredicate).toBe(
      `drc IS NOT NULL AND (${hasOtherTestPredicate})`,
    );
  });
});

describe("toTestResults", () => {
  const row = {
    drcCount: "40",
    drcAverage: "61.5",
    dirtCount: 0,
    dirtAverage: null,
  };

  it("turns counts into coverage over all documents", () => {
    const [drc, dirt] = toTestResults(row, 50);

    expect(drc).toEqual({
      testName: "DRC",
      coveragePercent: 80,
      inspectedCount: 40,
      averageValue: 61.5,
    });
    expect(dirt).toEqual({
      testName: "Dirt",
      coveragePercent: 0,
      inspectedCount: 0,
      averageValue: 0,
    });
  });

  it("keeps a missing average for trends, and copes with no documents", () => {
    expect(toTestTrendResults(row, 50)[1].averageValue).toBeNull();
    expect(
      toTestResults(undefined, 0).every((test) => test.coveragePercent === 0),
    ).toBe(true);
  });
});
