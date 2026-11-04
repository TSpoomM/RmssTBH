import { describe, expect, it } from "vitest";

import { PurchasingStats } from "../../components/purchase/purchasingStats";

const stats = [
  { id: "total-volume" as const, value: 1234.5 },
  { id: "vendor-count" as const, value: 12 },
  { id: "province-count" as const, value: 3 },
  { id: "factory-count" as const, value: 2 },
];

describe("presentPurchasingStats", () => {
  it("keeps KPI order, formatting, tones, and localized text", () => {
    const thai = PurchasingStats.present(stats, "th");
    const english = PurchasingStats.present(stats, "en");

    expect(thai.map((stat) => stat.id)).toEqual(stats.map((stat) => stat.id));
    expect(thai.map((stat) => stat.value)).toEqual([
      "1,234.50",
      "12",
      "3",
      "2",
    ]);
    expect(thai.map((stat) => stat.tone)).toEqual([
      "accent",
      "success",
      "warning",
      "danger",
    ]);
    expect(thai[0]).toMatchObject({ label: "ปริมาณตัน", unit: "ตัน" });
    expect(english[0]).toMatchObject({ label: "Tons", unit: "tons" });
    expect(english[1]).toMatchObject({ label: "Vendors", unit: "vendors" });
  });
});
