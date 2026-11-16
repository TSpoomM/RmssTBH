"use client";

import type { AnalysisMetricModel } from "@/src/core/models/analysis/analysisMetric.model";
import type {
  AnalysisDataset,
  AnalysisWidgetModel,
} from "@/src/core/models/analysis/analysisWidget.model";
import type { TrendPlotLine } from "@/src/lib/chartData";
import type { LanguageMode } from "@/src/lib/navigation";

import { Component } from "react";

import { ThemedColumnChart } from "@/src/components/charts/columnChart";
import { ThemedLineChart } from "@/src/components/charts/lineChart";
import { ThemedPieChart } from "@/src/components/charts/pieChart";
import { ThemedRankedBarChart } from "@/src/components/charts/rankedBarChart";
import {
  formatMetricValue,
  getMetricLabel,
  getMetricUnitText,
  getMetricValueSuffix,
  getSummaryLabel,
} from "@/src/components/analysis/metricPresentation";
import { AnalysisDataTable } from "@/src/components/analysis/analysisDataTable";
import { getDictionary } from "@/src/i18n/dictionary";

type AnalysisChartViewProps = {
  dataset: AnalysisDataset;
  height: number;
  language: LanguageMode;
  metric: AnalysisMetricModel;
  widget: AnalysisWidgetModel;
};

const hasAnalysisData = (dataset: AnalysisDataset) =>
  dataset.kind === "ranking"
    ? dataset.items.length > 0
    : dataset.categories.length > 0 &&
      dataset.series.some((entry) =>
        entry.data.some((value) => value !== null),
      );

const plottedValues = (dataset: AnalysisDataset) =>
  dataset.kind === "ranking"
    ? dataset.items.map((item) => item.value)
    : dataset.series.flatMap((entry) =>
        entry.data.filter((value): value is number => value !== null),
      );

export class AnalysisChartView extends Component<AnalysisChartViewProps> {
  private renderEmpty() {
    const t = getDictionary(this.props.language).analysis.chartView;

    return (
      <div className="grid min-h-[220px] place-items-center rounded-xl border border-dashed border-separator text-sm font-semibold text-muted">
        {t.noData}
      </div>
    );
  }

  private renderKpi() {
    const { dataset, language, metric, widget } = this.props;
    const t = getDictionary(language).analysis.chartView;
    const unit = getMetricUnitText(metric.unit, language);

    return (
      <div className="flex min-h-[180px] flex-col items-center justify-center gap-2 rounded-xl border border-separator/70 bg-surface-secondary/50 px-4 py-8">
        <p className="text-xs font-bold uppercase tracking-[0.14em] text-muted">
          {getSummaryLabel(widget, metric, dataset, language)}
        </p>
        <p className="flex items-baseline gap-2">
          <span className="text-4xl font-extrabold tabular-nums leading-none text-accent sm:text-5xl">
            {formatMetricValue(metric, dataset.summary, language)}
          </span>
          {unit ? (
            <span className="text-base font-bold text-muted">{unit}</span>
          ) : null}
        </p>
        <p className="text-xs text-muted">
          {t.fromEntities(dataset.entityCount)}{" "}
          {dataset.kind === "ranking" ? t.entitiesRanking : t.entitiesSeries}
        </p>
      </div>
    );
  }

  // The average of what is drawn, and the widget's target, as reference lines.
  private getPlotLines(): TrendPlotLine[] {
    const { dataset, language, metric, widget } = this.props;
    const t = getDictionary(language).analysis.widgetCard;
    const suffix = getMetricValueSuffix(metric, language);
    const lines: TrendPlotLine[] = [];
    const values = plottedValues(dataset);

    if (widget.settings.averageLine && values.length) {
      const average =
        values.reduce((total, value) => total + value, 0) / values.length;

      lines.push({
        value: average,
        label: `${t.average} ${formatMetricValue(metric, average, language)}${suffix}`,
        color: "var(--muted)",
      });
    }

    if (widget.settings.target !== undefined) {
      lines.push({
        value: widget.settings.target,
        label: `${t.target} ${formatMetricValue(metric, widget.settings.target, language)}${suffix}`,
        color: "var(--danger)",
      });
    }

    return lines;
  }

  render() {
    const { dataset, height, language, metric, widget } = this.props;
    const { chartType, settings } = widget;

    if (!hasAnalysisData(dataset)) {
      return this.renderEmpty();
    }

    if (chartType === "kpi") {
      return this.renderKpi();
    }

    if (chartType === "table") {
      return (
        <AnalysisDataTable
          dataset={dataset}
          language={language}
          metric={metric}
        />
      );
    }

    const valueSuffix = getMetricValueSuffix(metric, language);
    const unit = getMetricUnitText(metric.unit, language);
    const plotLines = this.getPlotLines();

    if (dataset.kind === "series") {
      if (chartType === "column") {
        return (
          <ThemedColumnChart
            chartTypes={false}
            categories={dataset.categories}
            dataLabelsEnabled={settings.dataLabels}
            height={height}
            plotLines={plotLines}
            series={dataset.series.map((entry) => ({
              data: entry.data.map((value) => value ?? 0),
              name: entry.name,
            }))}
            // Years side by side: stacking them would add up different years.
            stacked={dataset.series.length > 1 && settings.split !== "year"}
            valueSuffix={valueSuffix}
            yAxisTitle={unit}
          />
        );
      }

      return (
        <ThemedLineChart
          chartTypes={false}
          categories={dataset.categories}
          dataLabelsEnabled={settings.dataLabels}
          height={height}
          language={language}
          plotLines={plotLines}
          series={dataset.series}
          valueSuffix={valueSuffix}
          yAxisTitle={unit}
        />
      );
    }

    if (chartType === "pie") {
      return (
        <ThemedPieChart
          chartTypes={false}
          height={height}
          language={language}
          slices={dataset.items.map((item) => ({
            name: item.name,
            value: item.value,
          }))}
          valueSuffix={valueSuffix}
        />
      );
    }

    if (chartType === "column") {
      return (
        <ThemedColumnChart
          chartTypes={false}
          categories={dataset.items.map((item) => item.name)}
          dataLabelsEnabled={settings.dataLabels}
          height={height}
          legendEnabled={false}
          plotLines={plotLines}
          series={[
            {
              data: dataset.items.map((item) => item.value),
              name: getMetricLabel(metric, language),
            },
          ]}
          valueSuffix={valueSuffix}
          yAxisTitle={unit}
        />
      );
    }

    return (
      <ThemedRankedBarChart
        chartTypes={false}
        keepOrder
        dataLabelsEnabled={settings.dataLabels}
        height={Math.max(height, dataset.items.length * 34 + 90)}
        items={dataset.items}
        labelWidth={200}
        plotLines={plotLines}
        valueSuffix={valueSuffix}
        xAxisTitle={unit}
      />
    );
  }
}
