import type { RubberType } from "@/src/core/domain/materialGroups";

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
