"use client";

import type { ChartOptions } from "@highcharts/react";

import { Component } from "react";
import { Chart } from "@highcharts/react";

import { highchartsChartColors } from "@/src/components/charts/column";

/**
 * One series of a report chart: bars or a line, on the right axis if
 * `right`, or on its own axis by index into `axes`.
 */
export type ReportChartSeries = {
  name: string;
  data: (number | null)[];
  type: "column" | "line";
  color?: string;
  /** Drawn faded behind the others: earlier years. */
  faded?: boolean;
  dashed?: boolean;
  right?: boolean;
  axis?: number;
  dataLabels?: boolean;
};

/** A Y axis: on the right if `opposite`, its values read by `format`. */
export type ReportChartAxis = {
  opposite: boolean;
  format: (value: number) => string;
  title?: string;
};

export type ReportChartProps = {
  categories: string[];
  series: ReportChartSeries[];
  height: number;
  /** How the left and right axes and the tooltip read a value. */
  leftFormat: (value: number) => string;
  rightFormat?: (value: number) => string;
  /** Y axes of their own, one per unit, in place of left and right. */
  axes?: ReportChartAxis[];
};

const axisLabelStyle = {
  color: "var(--muted)",
  fontSize: "12px",
  fontWeight: "600",
};

// The reports' dashboards as charts, and charts of several values: bars
// and lines together, each value on the axis of its unit.
export class ReportChartRenderer extends Component<ReportChartProps> {
  // The axes: as given, or a left one and (where a series asks) a right one.
  private getAxes(): ReportChartAxis[] {
    const { axes, leftFormat, rightFormat, series } = this.props;

    if (axes?.length) return axes;

    return [
      { opposite: false, format: leftFormat },
      ...(series.some((entry) => entry.right)
        ? [{ opposite: true, format: rightFormat ?? leftFormat }]
        : []),
    ];
  }

  private axisOf(entry: ReportChartSeries) {
    return entry.axis ?? (entry.right ? 1 : 0);
  }

  render() {
    const { categories, height, series } = this.props;
    const axes = this.getAxes();
    const formatOf = (entry: ReportChartSeries | undefined) =>
      (axes[entry ? this.axisOf(entry) : 0] ?? axes[0]).format;
    const options: ChartOptions = {
      chart: {
        backgroundColor: "transparent",
        height,
        spacing: [16, 12, 12, 8],
        style: { fontFamily: "var(--font-sans)" },
      },
      credits: { enabled: false },
      // Set here, not left to the accessibility module: another chart on
      // the page may load it after this one is drawn, and a redraw then
      // reads these options.
      accessibility: { enabled: false },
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
      yAxis: axes.map((axis, index) => ({
        title: axis.title
          ? {
              text: axis.title,
              style: { color: "var(--muted)", fontWeight: "700" },
            }
          : { text: "" },
        opposite: axis.opposite,
        // Only the first axis draws gridlines, so they do not cross.
        gridLineWidth: index === 0 ? 1 : 0,
        gridLineColor: "var(--separator)",
        labels: {
          style: axisLabelStyle,
          formatter(this: { value: number | string }) {
            return axis.format(Number(this.value));
          },
        },
      })),
      tooltip: {
        shared: true,
        backgroundColor: "var(--surface)",
        borderColor: "var(--accent)",
        style: { color: "var(--foreground)" },
        formatter() {
          const points = this.points ?? [];

          return [
            `<b>${String(this.x ?? points[0]?.key ?? "")}</b>`,
            ...points.map(
              (point) =>
                `<span style="color:${String(point.color)}">●</span> ${point.series.name}: <b>${formatOf(series[point.series.index])(Number(point.y))}</b>`,
            ),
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
        yAxis: Math.min(this.axisOf(entry), axes.length - 1),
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
                  : formatOf(entry)(this.y);
              },
            }
          : { enabled: false },
      })) as ChartOptions["series"],
    };

    return <Chart options={options} />;
  }
}
