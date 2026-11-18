"use client";

import type { ChartOptions } from "@highcharts/react";

import { Component } from "react";
import { Chart } from "@highcharts/react";

import { highchartsChartColors } from "@/src/components/charts/column";

/** One series of a report chart: bars, or a line (on the right axis if `right`). */
export type ReportChartSeries = {
  name: string;
  data: (number | null)[];
  type: "column" | "line";
  color?: string;
  /** Drawn faded behind the others: earlier years. */
  faded?: boolean;
  dashed?: boolean;
  right?: boolean;
  dataLabels?: boolean;
};

export type ReportChartProps = {
  categories: string[];
  series: ReportChartSeries[];
  height: number;
  /** How the left and right axes and the tooltip read a value. */
  leftFormat: (value: number) => string;
  rightFormat?: (value: number) => string;
};

const axisLabelStyle = {
  color: "var(--muted)",
  fontSize: "12px",
  fontWeight: "600",
};

// The reports' dashboards as charts: a year's months as columns side by
// side with an average line over them, or regions as columns with their
// %DRC as a line on a second axis.
export class ReportChartRenderer extends Component<ReportChartProps> {
  render() {
    const { categories, height, leftFormat, rightFormat, series } = this.props;
    const hasRight = series.some((entry) => entry.right);
    const options: ChartOptions = {
      chart: {
        backgroundColor: "transparent",
        height,
        spacing: [16, 12, 12, 8],
        style: { fontFamily: "var(--font-sans)" },
      },
      credits: { enabled: false },
      title: { text: "" },
      legend: {
        itemStyle: {
          color: "var(--foreground)",
          fontSize: "12px",
          fontWeight: "700",
        },
        symbolRadius: 2,
      },
      xAxis: {
        categories,
        labels: { style: axisLabelStyle },
        lineColor: "var(--separator)",
        tickColor: "var(--separator)",
      },
      yAxis: [
        {
          title: { text: "" },
          gridLineColor: "var(--separator)",
          labels: {
            style: axisLabelStyle,
            formatter() {
              return leftFormat(Number(this.value));
            },
          },
        },
        ...(hasRight
          ? [
              {
                title: { text: "" },
                opposite: true,
                gridLineWidth: 0,
                labels: {
                  style: axisLabelStyle,
                  formatter(this: { value: number | string }) {
                    return (rightFormat ?? leftFormat)(Number(this.value));
                  },
                },
              },
            ]
          : []),
      ],
      tooltip: {
        shared: true,
        backgroundColor: "var(--surface)",
        borderColor: "var(--accent)",
        style: { color: "var(--foreground)" },
        formatter() {
          const points = this.points ?? [];

          return [
            `<b>${String(this.x ?? points[0]?.key ?? "")}</b>`,
            ...points.map((point) => {
              const entry = series[point.series.index];
              const format = entry?.right
                ? (rightFormat ?? leftFormat)
                : leftFormat;

              return `<span style="color:${String(point.color)}">●</span> ${point.series.name}: <b>${format(Number(point.y))}</b>`;
            }),
          ].join("<br/>");
        },
      },
      plotOptions: {
        column: {
          borderRadius: 3,
          borderWidth: 0,
          groupPadding: 0.12,
          pointPadding: 0.04,
        },
        series: { animation: { duration: 400 } },
      },
      series: series.map((entry, index) => ({
        type: entry.type,
        name: entry.name,
        data: entry.data,
        color: entry.color ?? highchartsChartColors[index % 10],
        opacity: entry.faded ? 0.45 : 1,
        yAxis: entry.right ? 1 : 0,
        zIndex: entry.type === "line" ? 2 : 1,
        dashStyle: entry.dashed ? "ShortDot" : "Solid",
        lineWidth: entry.type === "line" ? 3 : undefined,
        marker:
          entry.type === "line"
            ? { enabled: !entry.dashed, radius: 4 }
            : undefined,
        dataLabels: entry.dataLabels
          ? {
              enabled: true,
              style: {
                color: "var(--foreground)",
                fontSize: "11px",
                fontWeight: "700",
                textOutline: "none",
              },
              formatter(this: { y?: number | null }) {
                return this.y === null || this.y === undefined
                  ? ""
                  : (entry.right ? (rightFormat ?? leftFormat) : leftFormat)(
                      this.y,
                    );
              },
            }
          : { enabled: false },
      })) as ChartOptions["series"],
    };

    return <Chart options={options} />;
  }
}
