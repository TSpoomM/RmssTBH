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
  const [first, ...others] = query.values;

  return [
    b.title(b.measures[first.measure], b.dimensions[query.by]),
    query.split ? b.splitTitle(b.splitNames[query.split]) : "",
    ...others.map((value) => b.withTitle(b.measures[value.measure])),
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

const dateLocale = { th: "th-TH", en: "en-GB" } as const;

/**
 * A chart's own filter in short, as its title ends: "H8 · ปี 2568", or
 * null when it follows the page. A whole calendar year reads as the year.
 */
export const describeWidgetFilter = (
  filter: AnalysisWidgetModel["settings"]["filter"],
  language: LanguageMode,
) => {
  const t = getDictionary(language).analysis.widgetCard;
  const parts: string[] = [];
  const { factoryCodes, materialDescriptions, fromDate, toDate } = filter;
  const day = (value: string) =>
    new Date(`${value}T00:00:00`).toLocaleDateString(dateLocale[language], {
      day: "numeric",
      month: "short",
      year: "2-digit",
    });

  if (factoryCodes?.length) parts.push(factoryCodes.join(", "));
  if (materialDescriptions?.length) parts.push(materialDescriptions.join(", "));
  if (
    fromDate &&
    toDate &&
    fromDate.slice(0, 4) === toDate.slice(0, 4) &&
    fromDate.endsWith("-01-01") &&
    toDate.endsWith("-12-31")
  ) {
    parts.push(
      t.year(Number(fromDate.slice(0, 4)) + (language === "th" ? 543 : 0)),
    );
  } else if (fromDate && !toDate && fromDate.endsWith("-01")) {
    // From a month on: "ตั้งแต่ มิ.ย. 69".
    parts.push(
      getDictionary(language).analysis.builder.since(
        new Date(`${fromDate}T00:00:00`).toLocaleDateString(
          dateLocale[language],
          { month: "short", year: "2-digit" },
        ),
      ),
    );
  } else if (fromDate || toDate) {
    parts.push(
      `${fromDate ? day(fromDate) : "…"} – ${toDate ? day(toDate) : "…"}`,
    );
  }

  const period = describeWidgetPeriod(filter, language);

  if (period) parts.push(period);

  return parts.length ? parts.join(" · ") : null;
};

/** A chart's own period relative to the data: "ปีปัจจุบัน", "6 เดือนล่าสุด". */
export const describeWidgetPeriod = (
  filter: AnalysisWidgetModel["settings"]["filter"],
  language: LanguageMode,
) => {
  const b = getDictionary(language).analysis.builder;

  return filter.lastMonths
    ? b.lastMonths(filter.lastMonths)
    : filter.currentYear
      ? b.currentYear
      : null;
};

/**
 * A widget's title: its own, or its metric's. A ready-made series names
 * how it is split and over what period when that differs from its usual
 * one, so two monthly charts of the same metric read apart.
 */
export const getWidgetTitle = (
  widget: AnalysisWidgetModel,
  metric: AnalysisMetricModel,
  language: LanguageMode,
) => {
  if (widget.settings.title) return widget.settings.title;
  // Charts with their own filter say so, so they read apart.
  const filterNote = describeWidgetFilter(widget.settings.filter, language);
  const label = [getMetricLabel(metric, language), filterNote]
    .filter(Boolean)
    .join(" · ");

  if (metric.query || metric.kind !== "series") return label;
  const t = getDictionary(language).analysis;
  const { period, split } = widget.settings;
  const usualSplit = metric.splits?.[0];
  const notes = [
    period !== "month" ? t.periods[period] : null,
    split !== usualSplit && (metric.splits?.length ?? 0) > 1
      ? t.splits[split]
      : null,
  ].filter(Boolean);

  return notes.length ? `${label} · ${notes.join(" · ")}` : label;
};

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
