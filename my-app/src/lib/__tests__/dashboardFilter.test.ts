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
        from: "2025-01-17",
      }),
    );

    expect(filter).toEqual({
      factoryCodes: ["01", "02"],
      materialDescriptions: undefined,
      fromDate: "2025-01-17",
      toDate: undefined,
    });
  });

  it("drops malformed dates, including impossible calendar days", async () => {
    const filter = await parseDashboardFilter(
      Promise.resolve({ from: "2025-02-30", to: "abc" }),
    );

    expect(filter.fromDate).toBeUndefined();
    expect(filter.toDate).toBeUndefined();
  });

  it("swaps a reversed date range", async () => {
    const filter = await parseDashboardFilter(
      Promise.resolve({ from: "2025-06-12", to: "2025-02-04" }),
    );

    expect(filter.fromDate).toBe("2025-02-04");
    expect(filter.toDate).toBe("2025-06-12");
  });

  it("expands saved month-only links to their full date boundaries", async () => {
    const filter = await parseDashboardFilter(
      Promise.resolve({ from: "2024-02", to: "2024-02" }),
    );

    expect(filter.fromDate).toBe("2024-02-01");
    expect(filter.toDate).toBe("2024-02-29");
  });
});

describe("buildFilterQuery", () => {
  it("keeps unrelated params and removes cleared filters", () => {
    const query = buildFilterQuery(
      { factoryCodes: ["01"] },
      new URLSearchParams("view=table&from=2025-01-17"),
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
