import type {
  AnalysisChartType,
  AnalysisDimension,
  AnalysisMeasure,
} from "@/src/core/models/analysis/analysisMetric.model";
import type { LanguageMode } from "@/src/lib/navigation";

import {
  analysisMeasureOrder,
  findAnalysisMetric,
  getMeasureDimensions,
  getMetricChartTypes,
} from "@/src/core/domain/analysisMetrics";
import { getDictionary } from "@/src/i18n/dictionary";

export const chartMeasureOptions = (language: LanguageMode) =>
  analysisMeasureOrder.map((id) => ({
    id,
    label: getDictionary(language).analysis.measures[id],
  }));

export const chartDimensionOptions = (
  measure: AnalysisMeasure,
  language: LanguageMode,
) =>
  getMeasureDimensions(measure).map((id) => ({
    id,
    label: getDictionary(language).analysis.dimensions[id],
  }));

export const getChartMetricId = (
  measure: AnalysisMeasure,
  dimension: AnalysisDimension,
) => findAnalysisMetric(measure, dimension)?.id;

export const getChartTypes = (
  measure: AnalysisMeasure,
  dimension: AnalysisDimension,
): AnalysisChartType[] => {
  const metric = findAnalysisMetric(measure, dimension);

  return metric ? getMetricChartTypes(metric) : [];
};

export const getChartAxes = (
  measure: AnalysisMeasure,
  dimension: AnalysisDimension,
  chartType: AnalysisChartType,
  language: LanguageMode,
) => {
  const t = getDictionary(language).analysis;
  const value = t.measures[measure];
  const category = t.dimensions[dimension];

  return chartType === "bar"
    ? { horizontal: value, vertical: category }
    : { horizontal: category, vertical: value };
};
