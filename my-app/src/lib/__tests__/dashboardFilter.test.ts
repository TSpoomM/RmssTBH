import { describe, expect, it } from "vitest";
import {
  buildFilterQuery,
  parseDashboardFilter,
} from "@/src/lib/dashboardFilter";

describe("parseDashboardFilter", () => {
  it("reads and trims params, keeping every repeated value", async () => {
    const filter = await parseDashboardFilter(
      Promise.resolve({
        factory: [" 01 ", "02"],
        material: "  ",
        from: "2025-01",
      }),
    );

    expect(filter).toEqual({
      factoryCodes: ["01", "02"],
      materialDescriptions: undefined,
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
      { factoryCodes: ["01"] },
      new URLSearchParams("view=table&from=2025-01"),
    );
    const params = new URLSearchParams(query);

    expect(params.get("view")).toBe("table");
    expect(params.get("factory")).toBe("01");
    expect(params.has("from")).toBe(false);
  });

  it("writes one param per selected value for multi-select filters", () => {
    const query = buildFilterQuery({
      factoryCodes: ["01", "02"],
      materialDescriptions: ["RSS3"],
    });
    const params = new URLSearchParams(query);

    expect(params.getAll("factory")).toEqual(["01", "02"]);
    expect(params.getAll("material")).toEqual(["RSS3"]);
  });
});
