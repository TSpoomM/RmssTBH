import { describe, expect, it } from "vitest";
import {
  buildFilterQuery,
  parseDashboardFilter,
} from "@/src/lib/dashboardFilter";

describe("parseDashboardFilter", () => {
  it("reads and trims params, taking the first of repeated values", async () => {
    const filter = await parseDashboardFilter(
      Promise.resolve({
        factory: [" 01 ", "02"],
        material: "  ",
        from: "2025-01",
      }),
    );

    expect(filter).toEqual({
      factoryCode: "01",
      materialDescription: undefined,
      fromMonth: "2025-01",
      toMonth: undefined,
    });
  });

  it("drops malformed months", async () => {
    const filter = await parseDashboardFilter(
      Promise.resolve({ from: "2025-13", to: "abc" }),
    );

    expect(filter.fromMonth).toBeUndefined();
    expect(filter.toMonth).toBeUndefined();
  });

  it("swaps a reversed month range", async () => {
    const filter = await parseDashboardFilter(
      Promise.resolve({ from: "2025-06", to: "2025-02" }),
    );

    expect(filter.fromMonth).toBe("2025-02");
    expect(filter.toMonth).toBe("2025-06");
  });
});

describe("buildFilterQuery", () => {
  it("keeps unrelated params and removes cleared filters", () => {
    const query = buildFilterQuery(
      { factoryCode: "01" },
      new URLSearchParams("view=table&from=2025-01"),
    );
    const params = new URLSearchParams(query);

    expect(params.get("view")).toBe("table");
    expect(params.get("factory")).toBe("01");
    expect(params.has("from")).toBe(false);
  });
});
