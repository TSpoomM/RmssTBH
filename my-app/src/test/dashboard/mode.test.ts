import { describe, expect, it } from "vitest";

import {
  buildDashboardModeHref,
  parseAreaMode,
  parseRankingMode,
} from "@/src/lib/dashboard/mode";

describe("dashboard mode links", () => {
  it("defaults unknown modes to the page's first chart", () => {
    expect(parseAreaMode(undefined)).toBe("province");
    expect(parseAreaMode("vendor")).toBe("province");
    expect(parseRankingMode("unknown")).toBe("vendor");
    expect(parseRankingMode(["district", "province"])).toBe("district");
  });

  it("preserves repeated filters and rank while switching modes", () => {
    const href = buildDashboardModeHref(
      "/top-vendors",
      { factory: ["H1", "H2"], rank: "20", mode: "vendor" },
      "subdistrict",
      "vendor",
    );
    const url = new URL(href, "https://example.test");

    expect(url.searchParams.getAll("factory")).toEqual(["H1", "H2"]);
    expect(url.searchParams.get("rank")).toBe("20");
    expect(url.searchParams.get("mode")).toBe("subdistrict");
  });

  it("removes the mode parameter when returning to the default chart", () => {
    const href = buildDashboardModeHref(
      "/purchasing",
      { province: "Bangkok", mode: "district" },
      "province",
      "province",
    );
    const url = new URL(href, "https://example.test");

    expect(url.searchParams.get("province")).toBe("Bangkok");
    expect(url.searchParams.has("mode")).toBe(false);
  });
});
