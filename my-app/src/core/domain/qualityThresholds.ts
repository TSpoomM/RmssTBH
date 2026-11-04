export type QualityMetricKey =
  | "drc"
  | "dirt"
  | "n2"
  | "p0"
  | "p30"
  | "pri"
  | "mv"
  | "ash";

export type QualityRiskLevel = "low" | "medium" | "high";

type QualityThreshold = {
  // "below": lower values are worse (DRC, PRI). "above": higher values are worse.
  direction: "below" | "above";
  medium: number;
  high: number;
};

// Preliminary watch thresholds for the average of each quality metric.
export const qualityThresholds: Record<QualityMetricKey, QualityThreshold> = {
  drc: { direction: "below", medium: 60, high: 55 },
  pri: { direction: "below", medium: 50, high: 40 },
  ash: { direction: "above", medium: 0.5, high: 0.7 },
  dirt: { direction: "above", medium: 0.03, high: 0.05 },
  mv: { direction: "above", medium: 25, high: 35 },
  n2: { direction: "above", medium: 0.5, high: 0.7 },
  p0: { direction: "above", medium: 10, high: 20 },
  p30: { direction: "above", medium: 5, high: 10 },
};

export const getQualityRisk = (
  key: QualityMetricKey,
  value: number,
): QualityRiskLevel => {
  const { direction, medium, high } = qualityThresholds[key];

  if (direction === "below") {
    if (value < high) return "high";
    if (value < medium) return "medium";

    return "low";
  }

  if (value > high) return "high";
  if (value > medium) return "medium";

  return "low";
};
