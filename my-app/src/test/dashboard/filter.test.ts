import { describe, expect, it } from "vitest";

import {
  buildFilterQuery,
  parseDashboardFilter,
} from "@/src/lib/dashboard/filter";
import {
  encodeAreaPath,
  normalizeAreaSelections,
  normalizeRegionAreaSelections,
} from "@/src/lib/dashboard/areas";

describe("parseDashboardFilter", () => {
  it("reads and trims params, keeping every repeated value", async () => {
    const filter = await parseDashboardFilter(
      Promise.resolve({
        factory: [" 01 ", "02"],
        material: "  ",
        vendor: [" 1000123 ", "1000456"],
        from: "2025-01-17",
      }),
    );

    expect(filter).toEqual({
      factoryCodes: ["01", "02"],
      materialDescriptions: undefined,
      vendors: ["1000123", "1000456"],
      regions: undefined,
      provinces: undefined,
      districts: undefined,
      subdistricts: undefined,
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

  it("reads area selections and ignores malformed paths", async () => {
    const filter = await parseDashboardFilter(
      Promise.resolve({
        province: [" สงขลา ", "ตรัง"],
        district: ['["สงขลา","หาดใหญ่"]', "invalid"],
        subdistrict: '["สงขลา","หาดใหญ่","คอหงส์"]',
      }),
    );

    expect(filter.provinces).toEqual(["สงขลา", "ตรัง"]);
    expect(filter.districts).toEqual(['["สงขลา","หาดใหญ่"]']);
    expect(filter.subdistricts).toEqual(['["สงขลา","หาดใหญ่","คอหงส์"]']);
  });

  it("requires a selected parent area for district and subdistrict links", async () => {
    const district = encodeAreaPath(["สงขลา", "หาดใหญ่"]);
    const subdistrict = encodeAreaPath(["สงขลา", "หาดใหญ่", "คอหงส์"]);
    const withoutProvince = await parseDashboardFilter(
      Promise.resolve({
        district,
        subdistrict,
      }),
    );

    expect(withoutProvince.districts).toBeUndefined();
    expect(withoutProvince.subdistricts).toBeUndefined();

    const withoutDistrict = await parseDashboardFilter(
      Promise.resolve({
        province: "สงขลา",
        subdistrict,
      }),
    );

    expect(withoutDistrict.subdistricts).toBeUndefined();
  });

  it("keeps provinces only in the selected region and clears their child areas", async () => {
    const southDistrict = encodeAreaPath(["Songkhla", "Hat Yai"]);
    const filter = await parseDashboardFilter(
      Promise.resolve({
        region: "north",
        province: ["Songkhla", "Chiang Mai"],
        district: southDistrict,
      }),
    );

    expect(filter.regions).toEqual(["north"]);
    expect(filter.provinces).toEqual(["Chiang Mai"]);
    expect(filter.districts).toBeUndefined();
    expect(normalizeRegionAreaSelections(["south"], ["Songkhla"])).toEqual({
      provinces: ["Songkhla"],
      districts: undefined,
      subdistricts: undefined,
    });
  });

  it("keeps only child selections within the selected parents", () => {
    const songkhlaDistrict = encodeAreaPath(["สงขลา", "หาดใหญ่"]);
    const trangDistrict = encodeAreaPath(["ตรัง", "เมืองตรัง"]);
    const songkhlaSubdistrict = encodeAreaPath(["สงขลา", "หาดใหญ่", "คอหงส์"]);
    const trangSubdistrict = encodeAreaPath(["ตรัง", "เมืองตรัง", "ทับเที่ยง"]);

    expect(
      normalizeAreaSelections(
        ["สงขลา"],
        [songkhlaDistrict, trangDistrict],
        [songkhlaSubdistrict, trangSubdistrict],
      ),
    ).toEqual({
      districts: [songkhlaDistrict],
      subdistricts: [songkhlaSubdistrict],
    });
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
      vendors: ["1000123"],
      regions: ["south", "north"],
      provinces: ["สงขลา"],
      districts: ['["สงขลา","หาดใหญ่"]'],
      subdistricts: ['["สงขลา","หาดใหญ่","คอหงส์"]'],
    });
    const params = new URLSearchParams(query);

    expect(params.getAll("factory")).toEqual(["01", "02"]);
    expect(params.getAll("material")).toEqual(["RSS3"]);
    expect(params.getAll("vendor")).toEqual(["1000123"]);
    expect(params.getAll("region")).toEqual(["south", "north"]);
    expect(params.getAll("province")).toEqual(["สงขลา"]);
    expect(params.getAll("district")).toEqual(['["สงขลา","หาดใหญ่"]']);
    expect(params.getAll("subdistrict")).toEqual([
      '["สงขลา","หาดใหญ่","คอหงส์"]',
    ]);
  });
});
