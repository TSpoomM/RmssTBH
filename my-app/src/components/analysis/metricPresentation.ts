import type {
  AnalysisMetricGroup,
  AnalysisMetricModel,
  AnalysisMetricUnit,
} from "@/src/core/models/analysis/analysisMetric.model";
import { getDictionary } from "@/src/i18n/dictionary";
import type { LanguageMode } from "@/src/lib/navigation";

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
        maximumFractionDigits: 2,
        minimumFractionDigits: 2,
      });
