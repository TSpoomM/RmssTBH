import { getDictionary } from "@/src/i18n/dictionary";
import type { LanguageMode } from "@/src/lib/navigation";

export type AnalysisMetricGroup = "purchasing" | "vendor" | "drc" | "quality";

/** "series" is one value per month per entity; "ranking" is one value per entity. */
export type AnalysisMetricKind = "series" | "ranking";

export type AnalysisChartType =
  | "line"
  | "column"
  | "bar"
  | "pie"
  | "table"
  | "kpi";

export type AnalysisAggregate = "sum" | "avg" | "latest";

export type AnalysisMetricUnit = "ton" | "percent" | "none";

export type AnalysisMetricId =
  | "volume-monthly"
  | "volume-by-factory"
  | "volume-by-material"
  | "volume-by-province"
  | "volume-by-vendor"
  | "vendor-dependency"
  | "vendor-dependency-monthly"
  | "drc-monthly"
  | "drc-by-factory"
  | "drc-by-vendor"
  | "drc-by-province"
  | "test-coverage"
  | "test-average";

export type AnalysisMetricModel = {
  id: AnalysisMetricId;
  group: AnalysisMetricGroup;
  kind: AnalysisMetricKind;
  /**
   * Whether values may be added up. Volumes may (so they stack and work in a
   * pie); averages and shares may not, so those chart types are not offered.
   */
  additive: boolean;
  aggregate: AnalysisAggregate;
  decimals: number;
  unit: AnalysisMetricUnit;
  /** Overrides the chart types derived from `kind`/`additive`; first is default. */
  charts?: AnalysisChartType[];
};

export const analysisMetricGroupOrder: AnalysisMetricGroup[] = [
  "purchasing",
  "vendor",
  "drc",
  "quality",
];

export const analysisMetrics: AnalysisMetricModel[] = [
  {
    id: "volume-monthly",
    group: "purchasing",
    kind: "series",
    additive: true,
    aggregate: "sum",
    decimals: 0,
    unit: "ton",
  },
  {
    id: "volume-by-factory",
    group: "purchasing",
    kind: "ranking",
    additive: true,
    aggregate: "sum",
    decimals: 0,
    unit: "ton",
  },
  {
    id: "volume-by-material",
    group: "purchasing",
    kind: "ranking",
    additive: true,
    aggregate: "sum",
    decimals: 0,
    unit: "ton",
  },
  {
    id: "volume-by-province",
    group: "purchasing",
    kind: "ranking",
    additive: true,
    aggregate: "sum",
    decimals: 0,
    unit: "ton",
  },
  {
    id: "volume-by-vendor",
    group: "vendor",
    kind: "ranking",
    additive: true,
    aggregate: "sum",
    decimals: 0,
    unit: "ton",
  },
  {
    id: "vendor-dependency",
    group: "vendor",
    kind: "ranking",
    additive: false,
    aggregate: "avg",
    decimals: 1,
    unit: "percent",
  },
  {
    id: "vendor-dependency-monthly",
    group: "vendor",
    kind: "series",
    additive: false,
    aggregate: "latest",
    decimals: 1,
    unit: "percent",
  },
  {
    id: "drc-monthly",
    group: "drc",
    kind: "series",
    additive: false,
    aggregate: "latest",
    decimals: 2,
    unit: "percent",
  },
  {
    id: "drc-by-factory",
    group: "drc",
    kind: "ranking",
    additive: false,
    aggregate: "avg",
    decimals: 2,
    unit: "percent",
  },
  {
    id: "drc-by-vendor",
    group: "drc",
    kind: "ranking",
    additive: false,
    aggregate: "avg",
    decimals: 2,
    unit: "percent",
  },
  {
    id: "drc-by-province",
    group: "quality",
    kind: "ranking",
    additive: false,
    aggregate: "avg",
    decimals: 2,
    unit: "percent",
  },
  {
    id: "test-coverage",
    group: "quality",
    kind: "ranking",
    additive: false,
    aggregate: "avg",
    decimals: 1,
    unit: "percent",
  },
  {
    id: "test-average",
    group: "quality",
    kind: "ranking",
    additive: false,
    aggregate: "avg",
    decimals: 2,
    unit: "none",
    // Each test uses its own unit, so a table leads and a single summary number
    // across all of them would be meaningless.
    charts: ["table", "bar", "column"],
  },
];

export const getAnalysisMetric = (metricId: string) =>
  analysisMetrics.find((metric) => metric.id === metricId);

export const getMetricChartTypes = (
  metric: AnalysisMetricModel,
): AnalysisChartType[] => {
  if (metric.charts) {
    return metric.charts;
  }

  if (metric.kind === "series") {
    return metric.additive
      ? ["line", "column", "table", "kpi"]
      : ["line", "table", "kpi"];
  }

  return metric.additive
    ? ["bar", "column", "pie", "table", "kpi"]
    : ["bar", "column", "table", "kpi"];
};

export const getDefaultChartType = (metric: AnalysisMetricModel) =>
  getMetricChartTypes(metric)[0];

export const getMetricLabel = (
  metric: AnalysisMetricModel,
  language: LanguageMode,
) => getDictionary(language).analysis.metrics[metric.id].label;

export const getMetricDescription = (
  metric: AnalysisMetricModel,
  language: LanguageMode,
) => getDictionary(language).analysis.metrics[metric.id].description;

export const getMetricGroupLabel = (
  group: AnalysisMetricGroup,
  language: LanguageMode,
) => getDictionary(language).analysis.metricGroups[group];

export const getMetricUnitText = (
  unit: AnalysisMetricUnit,
  language: LanguageMode,
) => {
  if (unit === "none") {
    return "";
  }

  return unit === "percent" ? "%" : getDictionary(language).charts.tonUnit;
};

export const getMetricValueSuffix = (
  metric: AnalysisMetricModel,
  language: LanguageMode,
) => {
  const unit = getMetricUnitText(metric.unit, language);

  if (!unit) {
    return "";
  }

  return metric.unit === "percent" ? "%" : ` ${unit}`;
};

const formatValueLocale: Record<LanguageMode, string> = {
  th: "th-TH",
  en: "en-US",
};

export const formatMetricValue = (
  metric: AnalysisMetricModel,
  value: number | null,
  language: LanguageMode,
) =>
  value === null
    ? "-"
    : value.toLocaleString(formatValueLocale[language], {
        maximumFractionDigits: metric.decimals,
        minimumFractionDigits: metric.decimals,
      });
