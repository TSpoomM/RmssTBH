import { describe, expect, it } from "vitest";

import { ImportDate } from "../../lib/import/date";

describe("normalizeImportDate", () => {
  it("accepts ISO dates and Excel date-time exports", () => {
    expect(ImportDate.normalize("2026-10-26")).toBe("2026-10-26");
    expect(ImportDate.normalize("2026-10-26 00:00:00")).toBe("2026-10-26");
  });

  it("reads day/month/year, and month/day/year when only that order is valid", () => {
    expect(ImportDate.normalize("26/10/2026")).toBe("2026-10-26");
    expect(ImportDate.normalize("1/2/2026")).toBe("2026-02-01");
    expect(ImportDate.normalize("02/03/2026")).toBe("2026-03-02");
    expect(ImportDate.normalize("26/10/2569")).toBe("2026-10-26");
    expect(ImportDate.normalize("1/13/2026")).toBe("2026-01-13");
    expect(ImportDate.normalize("10/26/2026")).toBe("2026-10-26");
  });

  it("reads Excel date serial numbers", () => {
    expect(ImportDate.normalize("45292")).toBe("2024-01-01");
    expect(ImportDate.normalize("45292.5")).toBe("2024-01-01");
  });

  it("rejects impossible dates", () => {
    expect(ImportDate.normalize("2026-02-30")).toBeNull();
    expect(ImportDate.normalize("31/04/2026")).toBeNull();
    expect(ImportDate.normalize("not a date")).toBeNull();
  });
});
