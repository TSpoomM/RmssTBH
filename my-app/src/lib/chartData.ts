import type { LanguageMode } from "@/src/lib/navigation";

export type TrendSeries = {
  id: string;
  name: string;
  data: (number | null)[];
  color?: string;
  dashed?: boolean;
};

export type TrendPlotLine = {
  value: number;
  label: string;
  color: string;
};

export type TrendView = {
  id: string;
  label: string;
  /** The series are parts of one total, so they can be stacked. */
  additive?: boolean;
  series: TrendSeries[];
  valueSuffix?: string;
  valueDecimals?: number;
  yAxisTitle?: string;
  yMin?: number;
  yMax?: number;
  plotLines?: TrendPlotLine[];
};

export type StackedBarData = {
  categories: string[];
  series: {
    name: string;
    data: number[];
  }[];
};

export const overallSeriesId = "__overall__";

export const collectMonths = (rows: { month: string }[]) =>
  Array.from(new Set(rows.map((row) => row.month).filter(Boolean))).sort();

const monthLabelLocale: Record<LanguageMode, string> = {
  th: "th-TH",
  en: "en-US",
};

export const formatMonthLabel = (
  month: string,
  language: LanguageMode = "th",
) => {
  const [year, monthIndex] = month.split("-").map(Number);

  if (!year || !monthIndex) {
    return month;
  }

  return new Date(year, monthIndex - 1, 1).toLocaleDateString(
    monthLabelLocale[language],
    { month: "short", year: "2-digit" },
  );
};

// Pivots month-level rows into one series per key, aligned with `months`.
// Missing months become null so the line shows a gap instead of a fake zero.
export const pivotMonthlySeries = <T extends { month: string }>(
  rows: T[],
  months: string[],
  getKey: (row: T) => string,
  getName: (row: T) => string,
  getValue: (row: T) => number | null,
): TrendSeries[] => {
  const names = new Map<string, string>();
  const values = new Map<string, number | null>();

  rows.forEach((row) => {
    const key = getKey(row);

    if (!names.has(key)) {
      names.set(key, getName(row));
    }

    values.set(`${key}::${row.month}`, getValue(row));
  });

  return Array.from(names, ([id, name]) => ({
    id,
    name,
    data: months.map((month) => values.get(`${id}::${month}`) ?? null),
  }));
};

// Weighted average per month, e.g. volume-weighted %DRC across factories.
export const weightedMonthlySeries = <T extends { month: string }>(
  rows: T[],
  months: string[],
  getValue: (row: T) => number | null,
  getWeight: (row: T) => number,
  seriesName: string,
): TrendSeries => {
  const totals = new Map<string, { sum: number; weight: number }>();

  rows.forEach((row) => {
    const value = getValue(row);
    const weight = getWeight(row);

    if (value === null || weight <= 0) {
      return;
    }

    const total = totals.get(row.month) ?? { sum: 0, weight: 0 };

    total.sum += value * weight;
    total.weight += weight;
    totals.set(row.month, total);
  });

  return {
    id: overallSeriesId,
    name: seriesName,
    dashed: true,
    color: "var(--foreground)",
    data: months.map((month) => {
      const total = totals.get(month);

      return total && total.weight > 0 ? total.sum / total.weight : null;
    }),
  };
};

// Builds a category x stack matrix for stacked bar charts. Categories keep the
// given order; stacks are ordered by their overall total, largest first.
export const buildStackedBarData = <T>(
  rows: T[],
  categories: string[],
  getCategory: (row: T) => string,
  getStack: (row: T) => string,
  getValue: (row: T) => number,
): StackedBarData => {
  const categorySet = new Set(categories);
  const stackTotals = new Map<string, number>();
  const values = new Map<string, number>();

  rows.forEach((row) => {
    const category = getCategory(row);

    if (!categorySet.has(category)) {
      return;
    }

    const stack = getStack(row);
    const key = `${category}::${stack}`;
    const value = getValue(row);

    values.set(key, (values.get(key) ?? 0) + value);
    stackTotals.set(stack, (stackTotals.get(stack) ?? 0) + value);
  });

  const stacks = Array.from(stackTotals.entries())
    .sort(([, first], [, second]) => second - first)
    .map(([stack]) => stack);

  return {
    categories,
    series: stacks.map((stack) => ({
      name: stack,
      data: categories.map(
        (category) => values.get(`${category}::${stack}`) ?? 0,
      ),
    })),
  };
};
