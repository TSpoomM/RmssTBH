import { describe, expect, it } from "vitest";

import {
  buildIntakeReport,
  intakeWeeks,
  median,
} from "@/src/core/domain/analysis/intake";
import {
  rawMaterialGroupOf,
  rubberTypeOf,
} from "@/src/core/domain/materialGroups";

describe("material groups — from the Material Description", () => {
  it.each([
    ["CUPLUMP RUBBER", "nonTnr", "cuplump"],
    ["CUPLUMP RUBBER - TRACEABLE", "tnr", "cuplump"],
    ["CUPLUMP N7.1 RUBBER/LATEX (FSC100%)", "fsc", "cuplump"],
    ["USS N7.1 RUBBER/ LATEX (FSC100%)", "fsc", "uss"],
    ["USS SHEET THUNG SONG", "nonTnr", "uss"],
    ["CL CREPE - TRACEABLE", "tnr", "crepe"],
    ["LATEX CREPE - TRACEABLE", "tnr", "crepe"],
    ["CUTTING RUBBER", "nonTnr", "cutting"],
    ["N/A", "nonTnr", "other"],
  ])("%s is %s, %s", (description, type, group) => {
    expect(rubberTypeOf(description)).toBe(type);
    expect(rawMaterialGroupOf(description)).toBe(group);
  });
});

describe("RM Intake", () => {
  it("takes the median of an even count as the middle two's mean", () => {
    expect(median([4, 1, 3, 2])).toBe(2.5);
    expect(median([5, 1, 3])).toBe(3);
    expect(median([])).toBeNull();
  });

  it("groups days into Monday-to-Sunday weeks, counting days with a purchase", () => {
    // 2026-04-06 is a Monday.
    const weeks = intakeWeeks(
      [
        { day: "2026-04-06", tons: 300 },
        { day: "2026-04-08", tons: 100 },
        { day: "2026-04-09", tons: 0 },
        { day: "2026-04-12", tons: 200 },
        { day: "2026-04-13", tons: 50 },
        { day: "2025-04-07", tons: 999 },
      ],
      2026,
    );

    expect(weeks).toEqual([
      { from: "2026-04-06", to: "2026-04-12", days: 3, tons: 600 },
      { from: "2026-04-13", to: "2026-04-19", days: 1, tons: 50 },
    ]);
  });

  it("averages each month over the years before the latest, and splits the latest by type", () => {
    const report = buildIntakeReport(
      [
        {
          year: 2024,
          month: 1,
          materialDescription: "CUPLUMP RUBBER",
          tons: 10,
        },
        {
          year: 2025,
          month: 1,
          materialDescription: "CUPLUMP RUBBER",
          tons: 30,
        },
        {
          year: 2025,
          month: 2,
          materialDescription: "CUPLUMP RUBBER",
          tons: 5,
        },
        {
          year: 2026,
          month: 1,
          materialDescription: "CUPLUMP RUBBER",
          tons: 7,
        },
        {
          year: 2026,
          month: 1,
          materialDescription: "CUPLUMP RUBBER - TRACEABLE",
          tons: 3,
        },
      ],
      [{ day: "2026-01-05", tons: 10 }],
    );

    expect(report.currentYear).toBe(2026);
    expect(report.averageYears).toEqual([2024, 2025]);
    expect(report.history.map((year) => year.total)).toEqual([10, 35, 10]);
    // February only has 2025, so its average is 2025's value.
    expect(report.average?.months.slice(0, 3)).toEqual([20, 5, null]);
    expect(report.average?.total).toBe(22.5);
    expect(report.median?.months[0]).toBe(20);
    expect(
      Object.fromEntries(report.types.map((type) => [type.type, type.total])),
    ).toEqual({ nonTnr: 7, tnr: 3, fsc: null });
    expect(report.lastDate).toBe("2026-01-05");
    expect(report.weeks).toEqual([
      { from: "2026-01-05", to: "2026-01-11", days: 1, tons: 10 },
    ]);
  });

  it("has no average with only one year", () => {
    const report = buildIntakeReport(
      [{ year: 2026, month: 3, materialDescription: "USS SHEET", tons: 1 }],
      [],
    );

    expect(report.average).toBeNull();
    expect(report.median).toBeNull();
    expect(report.averageYears).toEqual([]);
  });
});
