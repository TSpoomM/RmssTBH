import { describe, expect, it } from "vitest";

import { getQualityRisk } from "../../core/domain/qualityThresholds";

describe("getQualityRisk", () => {
  it("treats lower DRC as worse", () => {
    expect(getQualityRisk("drc", 65)).toBe("low");
    expect(getQualityRisk("drc", 60)).toBe("low");
    expect(getQualityRisk("drc", 59.9)).toBe("medium");
    expect(getQualityRisk("drc", 55)).toBe("medium");
    expect(getQualityRisk("drc", 54.9)).toBe("high");
  });

  it("treats higher ash as worse", () => {
    expect(getQualityRisk("ash", 0.5)).toBe("low");
    expect(getQualityRisk("ash", 0.6)).toBe("medium");
    expect(getQualityRisk("ash", 0.7)).toBe("medium");
    expect(getQualityRisk("ash", 0.71)).toBe("high");
  });
});
