import { describe, expect, it } from "vitest";

import { ImportTime } from "../../lib/import/time";

describe("ImportTime.normalize", () => {
  it("reads clock times, with or without seconds and AM/PM", () => {
    expect(ImportTime.normalize("13:45:12")).toBe("13:45:12");
    expect(ImportTime.normalize("9:05")).toBe("09:05:00");
    expect(ImportTime.normalize("13:45:12.500")).toBe("13:45:12");
    expect(ImportTime.normalize("1:45:12 PM")).toBe("13:45:12");
    expect(ImportTime.normalize("12:10 am")).toBe("00:10:00");
    expect(ImportTime.normalize("12:10 p.m.")).toBe("12:10:00");
  });

  it("takes the time of a date-time", () => {
    expect(ImportTime.normalize("2026-10-26 13:45:12")).toBe("13:45:12");
    expect(ImportTime.normalize("26/10/2026 08:30")).toBe("08:30:00");
  });

  it("reads SAP's HHMMSS, also without its leading zero", () => {
    expect(ImportTime.normalize("134512")).toBe("13:45:12");
    expect(ImportTime.normalize("93012")).toBe("09:30:12");
    expect(ImportTime.normalize("000000")).toBe("00:00:00");
  });

  it("reads Excel time serials, alone or with a date", () => {
    expect(ImportTime.normalize("0.5")).toBe("12:00:00");
    expect(ImportTime.normalize("0.5729166667")).toBe("13:45:00");
    expect(ImportTime.normalize("45292.25")).toBe("06:00:00");
  });

  it("rejects impossible or unclear times", () => {
    expect(ImportTime.normalize("24:00")).toBeNull();
    expect(ImportTime.normalize("13:60")).toBeNull();
    expect(ImportTime.normalize("13:45 PM")).toBeNull();
    expect(ImportTime.normalize("256000")).toBeNull();
    expect(ImportTime.normalize("1345")).toBeNull();
    expect(ImportTime.normalize("not a time")).toBeNull();
  });
});
