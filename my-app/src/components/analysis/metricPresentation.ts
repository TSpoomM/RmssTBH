import type {
  AnalysisMetricModel,
  AnalysisMetricUnit,
} from "@/src/core/models/analysis";
import type {
  AnalysisDataset,
  AnalysisWidgetModel,
} from "@/src/core/models/analysis";
import type { LanguageMode } from "@/src/lib/navigation";

import { getDictionary } from "@/src/i18n/dictionary";

export const getMetricLabel = (
  metric: AnalysisMetricModel,
  language: LanguageMode,
) => {
  const t = getDictionary(language).analysis;
  const { query } = metric;

  if (!query) return t.metrics[metric.id].label;
  const b = t.builder;

  // "ปริมาณ (ตัน) จังหวัด แยกตามประเภทยาง", "… และ %DRC".
  return [
    b.title(b.measures[query.measure], b.dimensions[query.by]),
    query.split ? b.splitTitle(b.dimensions[query.split]) : "",
    query.measure2 ? b.withTitle(b.measures[query.measure2]) : "",
  ].join("");
};

export const getMetricDescription = (
  metric: AnalysisMetricModel,
  language: LanguageMode,
) => {
  const t = getDictionary(language).analysis;

  // A custom chart's title already says what it shows.
  return metric.query ? "" : t.metrics[metric.id].description;
};

export const getWidgetTitle = (
  widget: AnalysisWidgetModel,
  metric: AnalysisMetricModel,
  language: LanguageMode,
) => widget.settings.title || getMetricLabel(metric, language);

/** What the headline number means, e.g. "เดือนล่าสุด · ต.ค. 69". */
export const getSummaryLabel = (
  widget: AnalysisWidgetModel,
  metric: AnalysisMetricModel,
  dataset: AnalysisDataset | null,
  language: LanguageMode,
) => {
  const t = getDictionary(language).analysis;

  if (metric.kind === "ranking") {
    return metric.additive ? t.summaries.total : t.summaries.averageAll;
  }

  const period = t.periods[widget.settings.period];
  const latest =
    dataset?.kind === "series" ? dataset.categories.at(-1) : undefined;

  switch (widget.settings.summary) {
    case "latest":
      return latest
        ? `${t.summaries.latest(period)} · ${latest}`
        : t.summaries.latest(period);
    case "total":
      return t.summaries.total;
    default:
      return metric.additive
        ? t.summaries.average(period)
        : t.summaries.averageAll;
  }
};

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
        maximumFractionDigits: metric.unit === "percent" ? 2 : 0,
        minimumFractionDigits: metric.unit === "percent" ? 2 : 0,
      });
