"use client";

import type {
  AnalysisDataset,
  AnalysisMetricModel,
  AnalysisWidgetModel,
} from "@/src/core/models/analysis";
import type {
  AnalysisQuery,
  BuildValue,
} from "@/src/core/domain/analysis/builder";
import type { LanguageMode } from "@/src/lib/navigation";

import { Component } from "react";
import clsx from "clsx";

import { AnalysisChartView } from "@/src/components/pages/analysis/chartView";
import { getWidgetTitle } from "@/src/components/pages/analysis/metricPresentation";
import { getDictionary } from "@/src/i18n/dictionary";
import { serializeAnalysisWidget } from "@/src/lib/analysisQuery";

/** The data of the chart being set up, as the editor last loaded it. */
export type WidgetPreviewData =
  | { status: "loading"; dataset: AnalysisDataset | null }
  | { status: "ready"; dataset: AnalysisDataset | null }
  | { status: "error"; dataset: null };

type QuerySummaryProps = { language: LanguageMode; query: AnalysisQuery };

/** What each axis of a built chart shows, in words, over the preview. */
class QuerySummary extends Component<QuerySummaryProps> {
  render() {
    const { language, query } = this.props;
    const b = getDictionary(language).analysis.builder;
    const isMany = query.values.length > 1;
    const axisLine = (axis: BuildValue["axis"]) => {
      const values = query.values.filter((value) => value.axis === axis);

      return values.length
        ? values
            .map(
              (value) =>
                `${b.measures[value.measure]}${isMany ? ` · ${b.kinds[value.kind]}` : ""}`,
            )
            .join(", ")
        : null;
    };
    const rows: [string, string | null][] = [
      [b.summaryX, b.dimensions[query.by]],
      [b.summaryY.left, axisLine("left")],
      [b.summaryY.right, axisLine("right")],
      [b.summarySplit, query.split ? b.dimensions[query.split] : null],
    ];

    return (
      <div className="flex flex-wrap gap-1.5">
        {rows
          .filter(([, text]) => text)
          .map(([label, text]) => (
            <span
              key={label}
              className="inline-flex items-center gap-1.5 rounded-full border border-separator/80 bg-surface px-2.5 py-1 text-xs"
            >
              <span className="font-semibold text-muted">{label}</span>
              <span className="font-bold text-foreground">{text}</span>
            </span>
          ))}
      </div>
    );
  }
}

type WidgetPreviewProps = {
  language: LanguageMode;
  widget: AnalysisWidgetModel;
  metric: AnalysisMetricModel;
  preview: WidgetPreviewData;
  /** A built chart's query, summed up over the chart; none for a ready-made one. */
  query: AnalysisQuery | null;
};

/** The chart as it will look, beside the editor's steps. */
export class WidgetPreview extends Component<WidgetPreviewProps> {
  render() {
    const { language, widget, metric, preview, query } = this.props;
    const b = getDictionary(language).analysis.builder;

    return (
      <div className="flex min-w-0 flex-col gap-3 rounded-2xl border border-separator/70 bg-surface p-4 shadow-[0_1px_2px_rgba(15,36,23,0.04)]">
        <div className="flex items-baseline justify-between gap-2">
          <p className="text-xs font-bold tracking-wider text-muted uppercase">
            {b.preview}
          </p>
          <p className="text-xs text-muted">
            {preview.status === "loading" ? b.previewLoading : b.previewHint}
          </p>
        </div>
        <p className="text-base font-bold text-foreground">
          {getWidgetTitle(widget, metric, language)}
        </p>
        {query ? <QuerySummary language={language} query={query} /> : null}
        <div
          className={clsx(
            "min-w-0 rounded-xl border border-separator/50 p-2 transition-opacity",
            preview.status === "loading" && "opacity-60",
          )}
        >
          {preview.status === "error" ? (
            <p className="grid min-h-[14.4444rem] place-items-center text-sm font-semibold text-danger">
              {b.previewError}
            </p>
          ) : preview.dataset ? (
            // Remount per chart setup so Highcharts never diffs in place.
            <div key={serializeAnalysisWidget(widget)}>
              <AnalysisChartView
                dataset={preview.dataset}
                height={400}
                language={language}
                metric={metric}
                widget={widget}
              />
            </div>
          ) : (
            <p className="grid min-h-[14.4444rem] place-items-center text-sm text-muted">
              {b.previewLoading}
            </p>
          )}
        </div>
      </div>
    );
  }
}
