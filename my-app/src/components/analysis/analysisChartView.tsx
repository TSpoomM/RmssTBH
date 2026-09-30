"use client";

import { Component } from "react";
import { ThemedColumnChart } from "@/src/components/charts/columnChart";
import { ThemedLineChart } from "@/src/components/charts/lineChart";
import { ThemedPieChart } from "@/src/components/charts/pieChart";
import { ThemedRankedBarChart } from "@/src/components/charts/rankedBarChart";
import {
  analysisAggregateLabels,
  formatMetricValue,
  getMetricValueSuffix,
  type AnalysisChartType,
  type AnalysisMetricModel,
} from "@/src/core/models/analysis/analysisMetric.model";
import type { AnalysisDataset } from "@/src/core/models/analysis/analysisWidget.model";
import { AnalysisDataTable } from "@/src/components/analysis/analysisDataTable";

type AnalysisChartViewProps = {
  chartType: AnalysisChartType;
  dataset: AnalysisDataset;
  height: number;
  metric: AnalysisMetricModel;
};

const hasAnalysisData = (dataset: AnalysisDataset) =>
  dataset.kind === "ranking"
    ? dataset.items.length > 0
    : dataset.categories.length > 0 &&
      dataset.series.some((entry) =>
        entry.data.some((value) => value !== null),
      );

export class AnalysisChartView extends Component<AnalysisChartViewProps> {
  private renderEmpty() {
    return (
      <div className="grid min-h-[220px] place-items-center rounded-xl border border-dashed border-separator text-sm font-semibold text-muted">
        ไม่มีข้อมูลตามตัวกรองนี้
      </div>
    );
  }

  private renderKpi() {
    const { dataset, metric } = this.props;
    const latestCategory =
      dataset.kind === "series" ? dataset.categories.at(-1) : undefined;
    const hint =
      metric.aggregate === "latest" && latestCategory
        ? `${analysisAggregateLabels[metric.aggregate]} · ${latestCategory}`
        : analysisAggregateLabels[metric.aggregate];

    return (
      <div className="flex min-h-[180px] flex-col items-center justify-center gap-2 rounded-xl border border-separator/70 bg-surface-secondary/50 px-4 py-8">
        <p className="text-xs font-bold uppercase tracking-[0.14em] text-muted">
          {hint}
        </p>
        <p className="flex items-baseline gap-2">
          <span className="text-4xl font-extrabold tabular-nums leading-none text-accent sm:text-5xl">
            {formatMetricValue(metric, dataset.summary)}
          </span>
          {metric.unit ? (
            <span className="text-base font-bold text-muted">{metric.unit}</span>
          ) : null}
        </p>
        <p className="text-xs text-muted">
          จาก {dataset.entityCount.toLocaleString("th-TH")}{" "}
          {dataset.kind === "ranking" ? "รายการ" : "ชุดข้อมูล"}
        </p>
      </div>
    );
  }

  render() {
    const { chartType, dataset, height, metric } = this.props;

    if (!hasAnalysisData(dataset)) {
      return this.renderEmpty();
    }

    if (chartType === "kpi") {
      return this.renderKpi();
    }

    if (chartType === "table") {
      return <AnalysisDataTable dataset={dataset} metric={metric} />;
    }

    const valueSuffix = getMetricValueSuffix(metric);

    if (dataset.kind === "series") {
      if (chartType === "column") {
        return (
          <ThemedColumnChart
            categories={dataset.categories}
            dataLabelsEnabled={dataset.series.length === 1}
            height={height}
            series={dataset.series.map((entry) => ({
              data: entry.data.map((value) => value ?? 0),
              name: entry.name,
            }))}
            stacked={dataset.series.length > 1}
            valueSuffix={valueSuffix}
            yAxisTitle={metric.unit}
          />
        );
      }

      return (
        <ThemedLineChart
          categories={dataset.categories}
          height={height}
          series={dataset.series}
          valueDecimals={metric.decimals}
          valueSuffix={valueSuffix}
          yAxisTitle={metric.unit}
        />
      );
    }

    if (chartType === "pie") {
      return (
        <ThemedPieChart
          height={height}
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
          height={height}
          legendEnabled={false}
          series={[
            {
              data: dataset.items.map((item) => item.value),
              name: metric.label,
            },
          ]}
          valueSuffix={valueSuffix}
          yAxisTitle={metric.unit}
        />
      );
    }

    return (
      <ThemedRankedBarChart
        items={dataset.items}
        labelWidth={200}
        valueSuffix={valueSuffix}
        xAxisTitle={metric.unit}
      />
    );
  }
}
