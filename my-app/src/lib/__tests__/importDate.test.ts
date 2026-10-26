import { describe, expect, it } from "vitest";
import { normalizeImportDate } from "../importDate";

describe("normalizeImportDate", () => {
  it("accepts ISO dates and Excel date-time exports", () => {
    expect(normalizeImportDate("2026-10-26")).toBe("2026-10-26");
    expect(normalizeImportDate("2026-10-26 00:00:00")).toBe("2026-10-26");
  });

  it("reads day/month/year, and month/day/year when only that order is valid", () => {
    expect(normalizeImportDate("26/10/2026")).toBe("2026-10-26");
    expect(normalizeImportDate("1/2/2026")).toBe("2026-02-01");
    expect(normalizeImportDate("02/03/2026")).toBe("2026-03-02");
    expect(normalizeImportDate("26/10/2569")).toBe("2026-10-26");
    expect(normalizeImportDate("1/13/2026")).toBe("2026-01-13");
    expect(normalizeImportDate("10/26/2026")).toBe("2026-10-26");
  });

  it("reads Excel date serial numbers", () => {
    expect(normalizeImportDate("45292")).toBe("2024-01-01");
    expect(normalizeImportDate("45292.5")).toBe("2024-01-01");
  });

  it("rejects impossible dates", () => {
    expect(normalizeImportDate("2026-02-30")).toBeNull();
    expect(normalizeImportDate("31/04/2026")).toBeNull();
    expect(normalizeImportDate("not a date")).toBeNull();
  });
});
