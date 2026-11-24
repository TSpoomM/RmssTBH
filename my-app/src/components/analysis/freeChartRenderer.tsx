"use client";

import type { ChartOptions } from "@highcharts/react";
import type { TrendPlotLine } from "@/src/lib/chartData";

import { Component } from "react";
import { Chart } from "@highcharts/react";

import { highchartsChartColors } from "@/src/components/charts/column";
import {
  axisLabelStyle,
  axisTitleStyle,
  bandCrosshair,
  barEnds,
  chartAxisLine,
  chartFont,
  chartGrid,
  chartLegend,
  compactLegend,
  compactSpacing,
  chartTooltip,
  dataLabelStyle,
  lineCrosshair,
} from "@/src/components/charts/theme";
import { sameProps } from "@/src/lib/sameProps";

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
  /**
   * Drawn on a card of the custom page's export canvas: the legend in one
   * tight row at the top right and slimmer margins, so a small card keeps
   * its plot.
   */
  compact?: boolean;
  type: FreeChartType;
  categories: string[];
  series: FreeChartSeries[];
  height: number;
  /** How a value of the series at `index` reads. */
  format: (value: number, index: number) => string;
  dataLabels?: boolean;
  plotLines?: TrendPlotLine[];
};

const tooltip = chartTooltip;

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
  // Same data again (a parent re-rendered, or the server sent it back):
  // drawing it again would only replay the animation.
  shouldComponentUpdate(
    nextProps: Readonly<FreeChartProps>,
    nextState: unknown,
  ) {
    return nextState !== this.state || !sameProps(this.props, nextProps);
  }

  private base(): ChartOptions {
    return {
      chart: {
        backgroundColor: "transparent",
        height: this.props.height,
        spacing: this.props.compact ? compactSpacing : [16, 12, 12, 8],
        style: { fontFamily: chartFont },
      },
      credits: { enabled: false },
      // Set here, not left to the accessibility module: another chart on
      // the page may load it after this one is drawn, and a redraw then
      // reads these options.
      accessibility: { enabled: false },
      title: { text: "" },
      legend: this.props.compact ? compactLegend : chartLegend,
      colors: [...highchartsChartColors],
      plotOptions: {
        series: {
          animation: { duration: 400 },
          states: { inactive: { opacity: 0.4 } },
        },
      },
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
          borderWidth: 3,
          borderRadius: 6,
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
          style: axisTitleStyle,
        },
        labels: {
          style: axisLabelStyle,
          formatter(this: { value: number | string }) {
            return format(Number(this.value), 0);
          },
        },
        ...chartGrid,
        lineColor: "var(--chart-axis)",
      },
      yAxis: {
        title: {
          text: up.name,
          style: axisTitleStyle,
        },
        ...chartGrid,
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
          marker: {
            radius: 6,
            symbol: "circle",
            lineColor: "var(--surface)",
            lineWidth: 2,
          },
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
      ...chartGrid,
      gridLineWidth: index === 0 ? 1 : 0,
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
              width: 1.5,
              dashStyle: "ShortDash" as const,
              zIndex: 5,
              label: {
                text: line.label,
                style: { color: line.color, fontWeight: "600" },
              },
            }))
          : undefined,
    });

    return {
      ...this.base(),
      xAxis: {
        categories,
        labels: { style: axisLabelStyle },
        ...chartAxisLine,
        tickLength: 0,
        crosshair:
          markType === "line" || markType === "area"
            ? lineCrosshair
            : bandCrosshair,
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
            `<span style="font-size:12px;color:var(--muted);font-weight:500">${String(context.x ?? points[0]?.key ?? "")}</span>`,
            ...points.map(
              (point) =>
                `<span style="color:${String(point.color)}">●</span> ${point.series.name}: <b>${format(Number(point.y), point.series.index)}</b>${stacking === "percent" ? ` (${(point.percentage ?? 0).toFixed(1)}%)` : ""}`,
            ),
          ].join("<br/>");
        },
      },
      plotOptions: {
        series: {
          animation: { duration: 400 },
          stacking,
          states: { inactive: { opacity: 0.4 } },
        },
        column: {
          borderRadius: barEnds,
          borderColor: "var(--surface)",
          borderWidth: stacking ? 1 : 0,
          groupPadding: 0.12,
          maxPointWidth: 56,
          pointPadding: 0.06,
        },
        bar: {
          borderRadius: barEnds,
          borderColor: "var(--surface)",
          borderWidth: stacking ? 1 : 0,
          maxPointWidth: 32,
        },
        area: {
          fillOpacity: stacking ? 0.7 : 0.12,
          lineWidth: 2,
          marker: { enabled: false },
        },
        line: {
          lineWidth: 2.5,
          marker: {
            radius: 4.5,
            lineColor: "var(--surface)",
            lineWidth: 2,
          },
        },
        scatter: {
          marker: {
            radius: 6,
            symbol: "circle",
            lineColor: "var(--surface)",
            lineWidth: 2,
          },
        },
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
