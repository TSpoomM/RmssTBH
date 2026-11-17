import type { RubberType } from "@/src/core/domain/materialGroups";

/** The Excel reports, as named in the export URL (/api/export/<key>). */
export type ReportKey =
  | "intake"
  | "sourcing"
  | "branches"
  | "drc"
  | "quality"
  | "lines";

export const reportKeys: ReportKey[] = [
  "intake",
  "sourcing",
  "branches",
  "drc",
  "quality",
  "lines",
];

/** Twelve monthly values, January first; null where there is no data. */
export type MonthValues = (number | null)[];

export type YearMonths = {
  year: number;
  months: MonthValues;
  total: number | null;
};

/** One Monday-to-Sunday week of the current year. */
export type IntakeWeek = {
  from: string;
  to: string;
  /** Days with a purchase. */
  days: number;
  tons: number;
};

export type IntakeReport = {
  /** Every year with data, oldest first; the last is the current year. */
  history: YearMonths[];
  currentYear: number | null;
  /** The latest Document Date. */
  lastDate: string | null;
  /** The years before the current one that the average and median cover. */
  averageYears: number[];
  average: YearMonths | null;
  median: YearMonths | null;
  /** The current year by rubber type. */
  types: (YearMonths & { type: RubberType })[];
  weeks: IntakeWeek[];
};

/** Tons with their quantity-weighted %DRC (a fraction, 0.65 = 65%). */
export type VolumeDrc = {
  tons: number;
  drc: number | null;
};

export type SourcingReport = {
  total: VolumeDrc;
  regions: (VolumeDrc & { region: string | null })[];
  vendors: (VolumeDrc & { vendorKey: string | null; vendor: string | null })[];
  provinces: (VolumeDrc & {
    province: string | null;
    provinceLocal: string | null;
    region: string | null;
  })[];
};

export type BranchYearMonths = YearMonths & {
  factoryCode: string;
  factory: string;
};

export type BranchReport = {
  years: number[];
  branches: { factoryCode: string; factory: string }[];
  rows: BranchYearMonths[];
};

/** %DRC (a fraction) of one month for one group, with the tons it covers. */
export type DrcMonthCell = {
  month: string;
  key: string | null;
  label: string | null;
  drc: number | null;
  tons: number;
};

export type DrcReport = {
  months: string[];
  total: DrcMonthCell[];
  branches: DrcMonthCell[];
  regions: DrcMonthCell[];
};

/** Each lab test's quantity-weighted average, by test key. */
export type QualityAverages = Record<string, number | null>;

export type QualityRow = {
  key: string | null;
  label: string | null;
  /** The region of a province row. */
  region?: string | null;
  tons: number;
  averages: QualityAverages;
};

export type QualityReport = {
  tests: { key: string; name: string }[];
  total: QualityRow;
  regions: QualityRow[];
  provinces: QualityRow[];
  vendors: QualityRow[];
};
