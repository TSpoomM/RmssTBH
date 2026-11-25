import { describe, expect, it } from "vitest";

import {
  chartPickOf,
  monthOptions,
  periodModeOf,
  queryOfCatalog,
  whyNotPick,
} from "@/src/components/pages/analysis/widgetEditorModel";
import { newValue } from "@/src/core/domain/analysis/builder";

const unavailable = { single: "single", area: "area" };

describe("chartPickOf", () => {
  it("is the chart type itself apart from a combo", () => {
    expect(chartPickOf("pie", { values: [], by: "month" })).toBe("pie");
  });

  it("names a combo by its values' kinds", () => {
    const tons = newValue("tons", 0);
    const drc = newValue("drc", 1);

    expect(
      chartPickOf("combo", {
        values: [
          { ...tons, kind: "column" },
          { ...drc, kind: "line" },
        ],
        by: "month",
      }),
    ).toBe("combo");
    expect(
      chartPickOf("combo", {
        values: [
          { ...tons, kind: "line" },
          { ...drc, kind: "line" },
        ],
        by: "month",
      }),
    ).toBe("line");
  });
});

describe("whyNotPick", () => {
  const one = { values: [newValue("tons", 0)], by: "province" as const };

  it("allows a map only of one value by area", () => {
    expect(whyNotPick("map", one, unavailable)).toBeNull();
    expect(whyNotPick("map", { ...one, by: "month" }, unavailable)).toBe(
      "area",
    );
    expect(whyNotPick("map", { ...one, split: "factory" }, unavailable)).toBe(
      "single",
    );
  });

  it("allows a summary number of one value only", () => {
    expect(whyNotPick("kpi", one, unavailable)).toBeNull();
    expect(
      whyNotPick(
        "kpi",
        { ...one, values: [...one.values, newValue("drc", 1)] },
        unavailable,
      ),
    ).toBe("single");
  });

  it("allows any other type", () => {
    expect(whyNotPick("column", one, unavailable)).toBeNull();
  });
});

describe("periodModeOf", () => {
  it("reads which period a chart's filter sets", () => {
    expect(periodModeOf({})).toBe("page");
    expect(periodModeOf({ lastMonths: 6 })).toBe("months");
    expect(periodModeOf({ currentYear: true })).toBe("year");
    expect(periodModeOf({ fromDate: "2025-01-01" })).toBe("since");
    // A range with an end is an older own filter, not a period.
    expect(periodModeOf({ fromDate: "2025-01-01", toDate: "2025-03-31" })).toBe(
      "page",
    );
  });
});

describe("monthOptions", () => {
  it("lists the months with data, newest first", () => {
    expect(
      monthOptions({ firstDate: "2025-11-15", lastDate: "2026-02-03" }),
    ).toEqual(["2026-02-01", "2026-01-01", "2025-12-01", "2025-11-01"]);
  });

  it("is empty without data", () => {
    expect(monthOptions({ firstDate: null, lastDate: null })).toEqual([]);
  });
});

describe("queryOfCatalog", () => {
  it("builds volume and %DRC by a dimension the builder has", () => {
    expect(queryOfCatalog("volume", "month")).toMatchObject({
      by: "month",
      values: [{ measure: "tons" }],
    });
    expect(queryOfCatalog("drc", "province")?.values[0].measure).toBe("drc");
  });

  it("is null for a metric the builder cannot make", () => {
    expect(queryOfCatalog("report", "month")).toBeNull();
  });
});
