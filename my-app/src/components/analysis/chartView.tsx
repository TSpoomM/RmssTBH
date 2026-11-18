"use client";

import type { AnalysisMetricModel } from "@/src/core/models/analysis";
import type {
  AnalysisDataset,
  AnalysisSeriesDataset,
  AnalysisWidgetModel,
} from "@/src/core/models/analysis";
import type { TrendPlotLine } from "@/src/lib/chartData";
import type { LanguageMode } from "@/src/lib/navigation";
import type { ReportChartProps } from "@/src/components/analysis/reportChartRenderer";

import { Component } from "react";
import dynamic from "next/dynamic";

import { ThemedColumnChart } from "@/src/components/charts/column";
import { ThemedLineChart } from "@/src/components/charts/line";
import { ThemedPieChart } from "@/src/components/charts/pie";
import { ThemedRankedBarChart } from "@/src/components/charts/rankedBar";
import {
  formatMetricValue,
  getMetricLabel,
  getMetricUnitText,
  getMetricValueSuffix,
  getSummaryLabel,
} from "@/src/components/analysis/metricPresentation";
import { AnalysisDataTable } from "@/src/components/analysis/dataTable";
import { AnalysisMapView } from "@/src/components/analysis/mapView";
import { AnalysisReportPart } from "@/src/components/analysis/reportParts";
import { isStacked } from "@/src/core/domain/analysis/widgets";
import { getDictionary } from "@/src/i18n/dictionary";

const ReportChart = dynamic<ReportChartProps>(
  () =>
    import("@/src/components/analysis/reportChartRenderer").then(
      (module) => module.ReportChartRenderer,
    ),
  { ssr: false },
);

type AnalysisChartViewProps = {
  dataset: AnalysisDataset;
  height: number;
  language: LanguageMode;
  metric: AnalysisMetricModel;
  widget: AnalysisWidgetModel;
};

const hasAnalysisData = (dataset: AnalysisDataset) =>
  dataset.kind === "report"
    ? dataset.entityCount > 0
    : dataset.kind === "ranking"
      ? dataset.items.length > 0
      : dataset.categories.length > 0 &&
        dataset.series.some((entry) =>
          entry.data.some((value) => value !== null),
        );

const plottedValues = (dataset: AnalysisDataset) =>
  dataset.kind === "report"
    ? []
    : dataset.kind === "ranking"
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

  // Bars of the first value, the second as a line on its own axis.
  private renderCombo(dataset: AnalysisSeriesDataset) {
    const { height, language, metric, widget } = this.props;
    const format = (unit: AnalysisMetricModel["unit"]) => (value: number) =>
      `${formatMetricValue({ ...metric, unit }, value, language)}${unit === "percent" ? "%" : ""}`;
    const rightUnit =
      dataset.series.find((entry) => entry.right)?.unit ?? metric.unit;

    return (
      <ReportChart
        categories={dataset.categories}
        height={height}
        leftFormat={format(metric.unit)}
        rightFormat={format(rightUnit)}
        series={dataset.series.map((entry, index) => ({
          name: entry.name,
          data: entry.data,
          type: entry.right ? "line" : "column",
          color: entry.right ? "var(--chart-3)" : `var(--chart-${index + 1})`,
          right: entry.right,
          dataLabels: widget.settings.dataLabels,
        }))}
      />
    );
  }

  render() {
    const { dataset, height, language, metric, widget } = this.props;
    const { chartType, settings } = widget;

    if (!hasAnalysisData(dataset)) {
      return this.renderEmpty();
    }

    if (dataset.kind === "report") {
      return (
        <AnalysisReportPart
          dataset={dataset}
          height={height}
          language={language}
          metric={metric}
        />
      );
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
      if (chartType === "combo") {
        return this.renderCombo(dataset);
      }

      if (chartType === "column") {
        return (
          <ThemedColumnChart
            categories={dataset.categories}
            chartTypes={false}
            dataLabelsEnabled={settings.dataLabels}
            height={height}
            plotLines={plotLines}
            series={dataset.series.map((entry) => ({
              data: entry.data.map((value) => value ?? 0),
              name: entry.name,
            }))}
            // Years side by side: stacking them would add up different years.
            stacked={isStacked(widget, metric, dataset)}
            valueSuffix={valueSuffix}
            yAxisTitle={unit}
          />
        );
      }

      return (
        <ThemedLineChart
          categories={dataset.categories}
          chartTypes={false}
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

    if (chartType === "map") {
      return (
        <AnalysisMapView
          dataset={dataset}
          // A country runs tall, so a map needs more room than a chart.
          height={Math.max(height, 460)}
          language={language}
          metric={metric}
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
          categories={dataset.items.map((item) => item.name)}
          chartTypes={false}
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
        keepOrder
        chartTypes={false}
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
