"use client";

import type { ChartOptions } from "@highcharts/react";
import type { TrendPlotLine } from "@/src/lib/chartData";

import { Component } from "react";
import { Chart } from "@highcharts/react";

import { highchartsChartColors } from "@/src/components/charts/column";

/**
 * The chart types any data can be drawn as, the way a spreadsheet draws a
 * range: whatever runs along the X axis, and one or more values.
 */
export type FreeChartType =
  | "line"
  | "column"
  | "bar"
  | "area"
  | "stacked"
  | "percent"
  | "scatter"
  | "pie"
  | "donut";

export type FreeChartSeries = {
  name: string;
  data: (number | null)[];
  /** On the right axis. */
  right?: boolean;
};

export type FreeChartProps = {
  type: FreeChartType;
  categories: string[];
  series: FreeChartSeries[];
  height: number;
  /** How a value of the series at `index` reads. */
  format: (value: number, index: number) => string;
  dataLabels?: boolean;
  plotLines?: TrendPlotLine[];
};

const axisLabelStyle = {
  color: "var(--muted)",
  fontSize: "12px",
  fontWeight: "600",
};
const dataLabelStyle = {
  color: "var(--foreground)",
  fontSize: "11px",
  fontWeight: "700",
  textOutline: "none",
};
const tooltip = {
  backgroundColor: "var(--surface)",
  borderColor: "var(--accent)",
  style: { color: "var(--foreground)" },
};

const sum = (values: (number | null)[]) =>
  values.reduce<number>((total, value) => total + (value ?? 0), 0);

type TooltipPoint = {
  color?: unknown;
  key?: unknown;
  y?: number | null;
  percentage?: number;
  series: { name: string; index: number };
};

/**
 * Draws one dataset (categories and series) as any of `FreeChartType`:
 * - line, column, bar (horizontal) and area: a mark per series;
 * - stacked and percent: the series' bars stacked, as values or as shares
 *   of each bar's total;
 * - scatter: with two or more series, one point per category placed by
 *   the first series (X) and the second (Y), to see how two values move
 *   together; with one, a dot per category;
 * - pie and donut: one series' categories as slices, or each series'
 *   total as a slice when there are several.
 */
export class FreeChartRenderer extends Component<FreeChartProps> {
  private base(): ChartOptions {
    return {
      chart: {
        backgroundColor: "transparent",
        height: this.props.height,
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
      colors: [...highchartsChartColors],
      plotOptions: { series: { animation: { duration: 400 } } },
    };
  }

  private pieOptions(): ChartOptions {
    const { categories, dataLabels, format, series, type } = this.props;
    const single = series.length === 1;
    const slices = single
      ? categories.map((name, index) => ({
          name,
          y: series[0].data[index] ?? 0,
        }))
      : series.map((entry) => ({ name: entry.name, y: sum(entry.data) }));

    return {
      ...this.base(),
      tooltip: {
        ...tooltip,
        formatter() {
          const point = this as unknown as TooltipPoint;

          return `<b>${String(point.key ?? "")}</b><br/>${format(Number(point.y), single ? 0 : point.series.index)} (${(point.percentage ?? 0).toFixed(1)}%)`;
        },
      },
      plotOptions: {
        pie: {
          innerSize: type === "donut" ? "58%" : undefined,
          borderWidth: 2,
          borderColor: "var(--surface)",
          showInLegend: true,
          dataLabels: {
            enabled: dataLabels ?? true,
            style: dataLabelStyle,
            format: "{point.name}: {point.percentage:.1f}%",
          },
        },
      },
      series: [
        {
          type: "pie",
          name: single ? series[0].name : "",
          data: slices.filter((slice) => slice.y > 0),
        },
      ] as ChartOptions["series"],
    };
  }

  // Each category a point: the first series across, the second up.
  private scatterOptions(): ChartOptions {
    const { categories, dataLabels, format, series } = this.props;
    const [across, up] = series;

    return {
      ...this.base(),
      legend: { enabled: false },
      xAxis: {
        title: {
          text: across.name,
          style: { color: "var(--muted)", fontWeight: "700" },
        },
        labels: {
          style: axisLabelStyle,
          formatter(this: { value: number | string }) {
            return format(Number(this.value), 0);
          },
        },
        gridLineWidth: 1,
        gridLineColor: "var(--separator)",
        lineColor: "var(--separator)",
      },
      yAxis: {
        title: {
          text: up.name,
          style: { color: "var(--muted)", fontWeight: "700" },
        },
        gridLineColor: "var(--separator)",
        labels: {
          style: axisLabelStyle,
          formatter(this: { value: number | string }) {
            return format(Number(this.value), 1);
          },
        },
      },
      tooltip: {
        ...tooltip,
        formatter() {
          const point = this as unknown as {
            key?: unknown;
            x: number;
            y: number;
          };

          return `<b>${String(point.key ?? "")}</b><br/>${across.name}: <b>${format(point.x, 0)}</b><br/>${up.name}: <b>${format(point.y, 1)}</b>`;
        },
      },
      series: [
        {
          type: "scatter",
          name: `${across.name} × ${up.name}`,
          color: highchartsChartColors[0],
          marker: { radius: 6, symbol: "circle" },
          dataLabels: {
            enabled: dataLabels ?? false,
            style: dataLabelStyle,
            format: "{point.name}",
          },
          data: categories.flatMap((name, index) => {
            const x = across.data[index];
            const y = up.data[index];

            return x === null ||
              y === null ||
              x === undefined ||
              y === undefined
              ? []
              : [{ name, x, y }];
          }),
        },
      ] as ChartOptions["series"],
    };
  }

  private axisOptions(): ChartOptions {
    const { categories, dataLabels, format, plotLines, series, type } =
      this.props;
    const hasRight = series.some((entry) => entry.right);
    const stacking =
      type === "stacked"
        ? "normal"
        : type === "percent"
          ? "percent"
          : undefined;
    const markType =
      type === "stacked" || type === "percent"
        ? "column"
        : type === "scatter"
          ? "scatter"
          : type;
    const axis = (index: number, opposite: boolean) => ({
      title: { text: "" },
      opposite,
      gridLineWidth: index === 0 ? 1 : 0,
      gridLineColor: "var(--separator)",
      reversedStacks: false,
      max: stacking === "percent" ? 100 : undefined,
      labels: {
        style: axisLabelStyle,
        formatter(this: { value: number | string }) {
          return stacking === "percent"
            ? `${this.value}%`
            : format(
                Number(this.value),
                Math.max(
                  series.findIndex(
                    (entry) => Boolean(entry.right) === opposite,
                  ),
                  0,
                ),
              );
        },
      },
      plotLines:
        index === 0
          ? (plotLines ?? []).map((line) => ({
              value: line.value,
              color: line.color,
              width: 2,
              dashStyle: "Dash" as const,
              zIndex: 5,
              label: {
                text: line.label,
                style: { color: line.color, fontWeight: "700" },
              },
            }))
          : undefined,
    });

    return {
      ...this.base(),
      xAxis: {
        categories,
        labels: { style: axisLabelStyle },
        lineColor: "var(--separator)",
        tickColor: "var(--separator)",
      },
      yAxis: [axis(0, false), ...(hasRight ? [axis(1, true)] : [])],
      tooltip: {
        ...tooltip,
        shared: markType !== "scatter",
        formatter() {
          const context = this as unknown as {
            x?: unknown;
            key?: unknown;
            points?: TooltipPoint[];
          } & TooltipPoint;
          const points = context.points ?? [context];

          return [
            `<b>${String(context.x ?? points[0]?.key ?? "")}</b>`,
            ...points.map(
              (point) =>
                `<span style="color:${String(point.color)}">●</span> ${point.series.name}: <b>${format(Number(point.y), point.series.index)}</b>${stacking === "percent" ? ` (${(point.percentage ?? 0).toFixed(1)}%)` : ""}`,
            ),
          ].join("<br/>");
        },
      },
      plotOptions: {
        series: { animation: { duration: 400 }, stacking },
        column: {
          borderRadius: 3,
          borderWidth: 0,
          groupPadding: 0.12,
          pointPadding: 0.04,
        },
        bar: { borderRadius: 3, borderWidth: 0 },
        area: { fillOpacity: 0.35, marker: { enabled: false } },
        line: { lineWidth: 3, marker: { radius: 4 } },
        scatter: { marker: { radius: 6, symbol: "circle" } },
      },
      series: series.map((entry, index) => ({
        type: markType,
        name: entry.name,
        data: entry.data,
        color: highchartsChartColors[index % highchartsChartColors.length],
        yAxis: hasRight && entry.right ? 1 : 0,
        dataLabels: dataLabels
          ? {
              enabled: true,
              style: dataLabelStyle,
              formatter(this: { y?: number | null; percentage?: number }) {
                if (this.y === null || this.y === undefined) return "";

                return stacking === "percent"
                  ? `${(this.percentage ?? 0).toFixed(0)}%`
                  : format(this.y, index);
              },
            }
          : { enabled: false },
      })) as ChartOptions["series"],
    };
  }

  render() {
    const { series, type } = this.props;

    if (!series.length) return null;
    const options =
      type === "pie" || type === "donut"
        ? this.pieOptions()
        : type === "scatter" && series.length > 1
          ? this.scatterOptions()
          : this.axisOptions();

    return <Chart options={options} />;
  }
}
