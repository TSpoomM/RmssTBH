export type VendorDependencyRiskLevel = "low" | "medium" | "high";

export type VendorDependencyRiskModel = {
  factoryCode: string;
  factoryLabel: string;
  topVendor: string;
  topVendorShare: number;
  topTwoShare: number;
  riskLevel: VendorDependencyRiskLevel;
};
