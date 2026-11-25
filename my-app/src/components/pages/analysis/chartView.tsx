"use client";

import type { AnalysisMetricModel } from "@/src/core/models/analysis";
import type {
  AnalysisDataset,
  AnalysisSeriesDataset,
  AnalysisWidgetModel,
} from "@/src/core/models/analysis";
import type { TrendPlotLine } from "@/src/lib/chartData";
import type { LanguageMode } from "@/src/lib/navigation";
import type { ReportChartProps } from "@/src/components/pages/analysis/reportChartRenderer";
import type {
  FreeChartProps,
  FreeChartType,
} from "@/src/components/pages/analysis/freeChartRenderer";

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
} from "@/src/components/pages/analysis/metricPresentation";
import { AnalysisDataTable } from "@/src/components/pages/analysis/dataTable";
import { AnalysisMapView } from "@/src/components/pages/analysis/mapView";
import { AnalysisReportPart } from "@/src/components/pages/analysis/reportParts";
import { AnalysisReportTable } from "@/src/components/pages/analysis/reportTable";
import { getDictionary } from "@/src/i18n/dictionary";
import { sameProps } from "@/src/lib/sameProps";

const ReportChart = dynamic<ReportChartProps>(
  () =>
    import("@/src/components/pages/analysis/reportChartRenderer").then(
      (module) => module.ReportChartRenderer,
    ),
  { ssr: false },
);

const FreeChart = dynamic<FreeChartProps>(
  () =>
    import("@/src/components/pages/analysis/freeChartRenderer").then(
      (module) => module.FreeChartRenderer,
    ),
  { ssr: false },
);

// Chart types only the free chart draws.
const freeOnly = new Set<string>([
  "area",
  "stacked",
  "percent",
  "donut",
  "scatter",
]);

type AnalysisChartViewProps = {
  /**
   * On a card of the export canvas: legends in one tight row at the top
   * right and slimmer margins, so a small card keeps its plot.
   */
  compact?: boolean;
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
  // Same data again (a parent re-rendered, or the server sent it back):
  // drawing it again would only replay the animation.
  shouldComponentUpdate(
    nextProps: Readonly<AnalysisChartViewProps>,
    nextState: unknown,
  ) {
    return nextState !== this.state || !sameProps(this.props, nextProps);
  }

  private renderEmpty() {
    const t = getDictionary(this.props.language).analysis.chartView;

    return (
      <div className="grid min-h-[12.2222rem] place-items-center rounded-xl border border-dashed border-separator text-sm font-semibold text-muted">
        {t.noData}
      </div>
    );
  }

  private renderKpi() {
    const { dataset, language, metric, widget } = this.props;
    const t = getDictionary(language).analysis.chartView;
    const unit = getMetricUnitText(metric.unit, language);

    return (
      <div className="flex min-h-[10rem] flex-col items-center justify-center gap-2 rounded-xl border border-separator/70 bg-surface-secondary/50 px-4 py-8">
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

  // Several values together, as bars or lines. Each side (left, right) gets
  // a Y axis per unit on it, titled with its values, so a count never reads
  // off a percentage axis.
  private renderCombo(dataset: AnalysisSeriesDataset) {
    const { height, language, metric, widget } = this.props;
    const format = (unit: AnalysisMetricModel["unit"]) => (value: number) =>
      `${formatMetricValue({ ...metric, unit }, value, language)}${unit === "percent" ? "%" : ""}`;
    const axisKeys: string[] = [];
    const axisNames = new Map<string, string[]>();
    const axisOf = dataset.series.map((entry) => {
      const key = `${entry.right ? "right" : "left"}:${entry.unit ?? metric.unit}`;

      if (!axisKeys.includes(key)) axisKeys.push(key);
      axisNames.set(key, [...(axisNames.get(key) ?? []), entry.name]);

      return axisKeys.indexOf(key);
    });
    const axes = axisKeys.map((key) => {
      const [side, unit] = key.split(":") as [
        string,
        AnalysisMetricModel["unit"],
      ];

      return {
        opposite: side === "right",
        format: format(unit),
        title: axisKeys.length > 1 ? axisNames.get(key)!.join(", ") : undefined,
      };
    });

    return (
      <ReportChart
        axes={axes}
        categories={dataset.categories}
        compact={this.props.compact}
        height={height}
        leftFormat={format(metric.unit)}
        series={dataset.series.map((entry, index) => ({
          name: entry.name,
          data: entry.data,
          type: entry.kind ?? (entry.right ? "line" : "column"),
          color: `var(--chart-${index === 0 ? 1 : index + 2})`,
          axis: axisOf[index],
          dataLabels: widget.settings.dataLabels,
        }))}
      />
    );
  }

  // Whether the chart type needs the free chart for this data: the types
  // only it draws, and a line of a ranking, horizontal bars of a series or
  // a pie of a series, which the themed charts do not.
  private isFree(dataset: AnalysisDataset) {
    const { chartType } = this.props.widget;

    return (
      freeOnly.has(chartType) ||
      (dataset.kind === "ranking" && chartType === "line") ||
      (dataset.kind === "series" &&
        (chartType === "bar" || chartType === "pie"))
    );
  }

  // Any ranking or series as categories and series, for the free chart.
  private renderFree(dataset: AnalysisDataset) {
    const { height, language, metric, widget } = this.props;

    if (dataset.kind === "report") return null;
    const series =
      dataset.kind === "ranking"
        ? [
            {
              name: getMetricLabel(metric, language),
              data: dataset.items.map((item) => item.value),
            },
          ]
        : dataset.series;
    const units = series.map(
      (entry) => ("unit" in entry ? entry.unit : undefined) ?? metric.unit,
    );

    return (
      <FreeChart
        categories={
          dataset.kind === "ranking"
            ? dataset.items.map((item) => item.name)
            : dataset.categories
        }
        compact={this.props.compact}
        dataLabels={widget.settings.dataLabels}
        format={(value, index) => {
          const unit = units[index] ?? metric.unit;

          return `${formatMetricValue({ ...metric, unit }, value, language)}${unit === "percent" ? "%" : ""}`;
        }}
        height={height}
        plotLines={this.getPlotLines()}
        series={series.map((entry) => ({
          name: entry.name,
          data: entry.data,
          right: "right" in entry ? entry.right : undefined,
        }))}
        type={widget.chartType as FreeChartType}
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
          compact={this.props.compact}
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

    if (chartType === "report") {
      return (
        <AnalysisReportTable
          dataset={dataset}
          height={height}
          language={language}
          metric={metric}
          widget={widget}
        />
      );
    }

    if (this.isFree(dataset)) {
      return this.renderFree(dataset);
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
            compact={this.props.compact}
            dataLabelsEnabled={settings.dataLabels}
            height={height}
            plotLines={plotLines}
            series={dataset.series.map((entry) => ({
              data: entry.data.map((value) => value ?? 0),
              name: entry.name,
            }))}
            // Side by side (clustered); "stacked" is its own chart type.
            stacked={false}
            valueSuffix={valueSuffix}
            yAxisTitle={unit}
          />
        );
      }

      return (
        <ThemedLineChart
          categories={dataset.categories}
          chartTypes={false}
          compact={this.props.compact}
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
          compact={this.props.compact}
          dataset={dataset}
          // A country runs tall, so a map needs more room than a chart; on
          // an export card it fits the card, as big as it is made.
          height={this.props.compact ? height : Math.max(height, 460)}
          language={language}
          metric={metric}
        />
      );
    }

    if (chartType === "pie") {
      return (
        <ThemedPieChart
          chartTypes={false}
          compact={this.props.compact}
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
          compact={this.props.compact}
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
