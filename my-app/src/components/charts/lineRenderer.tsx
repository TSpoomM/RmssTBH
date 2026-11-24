"use client";

import type { ChartOptions, HighchartsReactRefObject } from "@highcharts/react";
import type {
  ThemedLineChartRendererProps,
  ThemedLineChartVariant,
} from "@/src/components/charts/line";

import { Component, createRef } from "react";
import {
  Chart,
  Legend,
  Series,
  Tooltip,
  XAxis,
  YAxis,
} from "@highcharts/react";
import { Accessibility } from "@highcharts/react/modules/Accessibility";

import { Button } from "@/src/components/ui/button";
import { highchartsChartColors } from "@/src/components/charts/column";
import { getDictionary } from "@/src/i18n/dictionary";
import {
  axisLabelStyle,
  axisTitleStyle,
  bandCrosshair,
  barEnds,
  chartAxisLine,
  chartFont,
  chartGrid,
  chartLegend,
  chartTooltip,
  compactLegend,
  compactSpacing,
  dataLabelStyle,
  lineCrosshair,
  toPlotLine,
} from "@/src/components/charts/theme";
import { decimalsForSuffix } from "@/src/lib/formatters";
import { formatMaterialLabelMarkup } from "@/src/core/domain/materialLabel";
import { sameProps } from "@/src/lib/sameProps";

const markerSymbols = [
  "circle",
  "square",
  "diamond",
  "triangle",
  "triangle-down",
] as const;

const baseLineChartOptions: ChartOptions = {
  chart: {
    backgroundColor: "transparent",
    spacing: [34, 34, 30, 28],
    style: {
      fontFamily: chartFont,
    },
  },
  colors: highchartsChartColors,
  credits: {
    enabled: false,
  },
  title: {
    text: "",
  },
  plotOptions: {
    line: {
      connectNulls: false,
      lineWidth: 2.5,
      softThreshold: false,
      marker: {
        enabled: true,
        radius: 4.5,
        states: {
          hover: {
            radiusPlus: 2,
          },
        },
      },
    },
    series: {
      animation: {
        duration: 450,
      },
      states: {
        inactive: {
          opacity: 0.35,
        },
      },
    },
  },
};

const seriesTypes = {
  line: "line",
  spline: "spline",
  area: "area",
  stackedArea: "area",
  column: "column",
  stackedColumn: "column",
} as const satisfies Record<ThemedLineChartVariant, string>;

// The chosen variant's look: areas filled lightly (solidly when stacked, so
// the layers read as parts of the total), columns rounded and grouped.
const getChartOptions = (variant: ThemedLineChartVariant): ChartOptions => {
  const stacked = variant === "stackedArea" || variant === "stackedColumn";

  return {
    ...baseLineChartOptions,
    plotOptions: {
      ...baseLineChartOptions.plotOptions,
      spline: baseLineChartOptions.plotOptions?.line,
      area: {
        ...baseLineChartOptions.plotOptions?.line,
        fillOpacity: stacked ? 0.7 : 0.1,
        lineWidth: stacked ? 1.5 : 2.5,
        stacking: stacked ? "normal" : undefined,
        threshold: null,
      },
      column: {
        borderColor: "var(--surface)",
        borderRadius: barEnds,
        borderWidth: stacked ? 1 : 0,
        groupPadding: 0.12,
        maxPointWidth: 40,
        pointPadding: 0.04,
        stacking: stacked ? "normal" : undefined,
      },
    },
  };
};

type Extreme = "max" | "min";

// Which points get a value label: every series' own highest and lowest
// point, reference lines (drawn dashed) included. Labels that would overlap
// are hidden by Highcharts, and a hidden series hides its labels.
const findExtremes = (
  series: ThemedLineChartRendererProps["series"],
): Map<string, Extreme> => {
  const labelled = new Map<string, Extreme>();

  series.forEach((item, seriesIndex) => {
    const points = item.data.flatMap((value, pointIndex) =>
      value === null ? [] : [{ pointIndex, value }],
    );

    if (points.length === 0) return;
    const max = points.reduce((top, point) =>
      point.value > top.value ? point : top,
    );
    const min = points.reduce((low, point) =>
      point.value < low.value ? point : low,
    );

    labelled.set(`${seriesIndex}:${max.pointIndex}`, "max");
    if (min.value < max.value) {
      labelled.set(`${seriesIndex}:${min.pointIndex}`, "min");
    }
  });

  return labelled;
};

export class ThemedLineChartRenderer extends Component<ThemedLineChartRendererProps> {
  // Same data again (a parent re-rendered, or the server sent it back):
  // drawing it again would only replay the animation.
  shouldComponentUpdate(
    nextProps: Readonly<ThemedLineChartRendererProps>,
    nextState: unknown,
  ) {
    return nextState !== this.state || !sameProps(this.props, nextProps);
  }

  private chartRef = createRef<HighchartsReactRefObject>();
  private updatingAllSeries = false;
  state = { allSeriesVisible: true };

  private syncAllSeriesVisible = () => {
    if (this.updatingAllSeries) return;
    const chart = this.chartRef.current?.chart;

    if (chart) {
      this.setState({
        allSeriesVisible: chart.series.every((item) => item.visible),
      });
    }
  };

  private toggleAllSeries = () => {
    const chart = this.chartRef.current?.chart;

    if (!chart) return;

    const visible = !chart.series.every((item) => item.visible);
    const changedSeries = chart.series.filter(
      (item) => item.visible !== visible,
    );

    if (changedSeries.length === 0) return;

    this.updatingAllSeries = true;
    changedSeries.forEach((item) => item.setVisible(visible, false));
    this.updatingAllSeries = false;
    chart.redraw();
    this.setState({ allSeriesVisible: visible });
  };

  render() {
    const {
      categories,
      compact = false,
      dataLabelsEnabled = false,
      height = 420,
      language = "th",
      legendEnabled,
      plotLines = [],
      series,
      valueDecimals: valueDecimalsProp,
      valueSuffix = "",
      variant,
      xAxisTitle,
      yAxisTitle,
      yMax,
      yMin: yMinProp,
    } = this.props;
    const type = seriesTypes[variant];
    const stacked = variant === "stackedArea" || variant === "stackedColumn";
    // Stacks and columns start from zero, so their heights compare.
    const yMin = stacked || type === "column" ? 0 : yMinProp;
    const valueDecimals = valueDecimalsProp ?? decimalsForSuffix(valueSuffix);
    const shouldShowLegend = legendEnabled ?? series.length > 1;
    // With every value labelled there is nothing to pick out; stacked parts
    // are read as a total, so their own extremes say little.
    const extremes =
      dataLabelsEnabled || stacked
        ? new Map<string, Extreme>()
        : findExtremes(series);
    const extremeLabel = (extreme: Extreme, color: string) => ({
      enabled: true,
      backgroundColor: "var(--surface)",
      borderColor: color,
      borderRadius: 6,
      borderWidth: 1.5,
      crop: false,
      overflow: "allow" as const,
      padding: 4,
      verticalAlign: extreme === "max" ? ("bottom" as const) : ("top" as const),
      y: extreme === "max" ? -8 : 8,
      format: `{point.y:,.${valueDecimals}f}${valueSuffix}`,
      style: {
        color: "var(--foreground)",
        fontSize: "11px",
        fontWeight: "600",
        textOutline: "none",
      },
    });

    const chart = (
      <Chart
        ref={this.chartRef}
        height={height}
        options={
          compact
            ? {
                ...getChartOptions(variant),
                chart: {
                  ...baseLineChartOptions.chart,
                  spacing: compactSpacing,
                },
              }
            : getChartOptions(variant)
        }
      >
        <Accessibility />
        <Legend
          {...(compact ? compactLegend : { ...chartLegend, align: "center" })}
          enabled={shouldShowLegend}
          symbolWidth={type === "column" ? 10 : 18}
        />
        <XAxis
          {...chartAxisLine}
          categories={categories}
          crosshair={type === "column" ? bandCrosshair : lineCrosshair}
          gridLineWidth={0}
          labels={{
            style: { ...axisLabelStyle, fontSize: "12.5px" },
          }}
          tickLength={0}
          title={{
            style: axisTitleStyle,
            text: xAxisTitle,
          }}
        />
        <YAxis
          allowDecimals={valueDecimals > 0}
          endOnTick={false}
          {...chartGrid}
          labels={{
            style: axisLabelStyle,
          }}
          max={yMax}
          maxPadding={0.08}
          min={yMin}
          minPadding={0.08}
          plotLines={plotLines.map((line) => toPlotLine(line, 3))}
          startOnTick={false}
          tickPixelInterval={45}
          title={{
            style: axisTitleStyle,
            text: yAxisTitle,
          }}
        />
        <Tooltip
          {...chartTooltip}
          shared={stacked}
          valueDecimals={valueDecimals}
          valueSuffix={valueSuffix}
        />
        {series.map((item, index) => {
          const color =
            item.color ??
            highchartsChartColors[index % highchartsChartColors.length];
          const isOutlined = Math.floor(index / markerSymbols.length) % 2 === 1;

          return (
            <Series
              key={item.name}
              color={color}
              data={item.data.map((value, pointIndex) => {
                const extreme = extremes.get(`${index}:${pointIndex}`);

                return extreme && value !== null
                  ? { y: value, dataLabels: extremeLabel(extreme, color) }
                  : value;
              })}
              name={formatMaterialLabelMarkup(item.name)}
              options={{
                dashStyle: item.dashed ? "ShortDash" : "Solid",
                dataLabels: {
                  enabled: dataLabelsEnabled,
                  format: `{point.y:,.${valueDecimals}f}`,
                  style: { ...dataLabelStyle, fontSize: "11px" },
                },
                ...(type === "column"
                  ? {}
                  : { lineWidth: stacked ? 1.5 : item.dashed ? 2 : 2.5 }),
                events: {
                  show: this.syncAllSeriesVisible,
                  hide: this.syncAllSeriesVisible,
                },
                // A filled marker wears a ring in the surface color so it
                // stays distinct where lines cross; an outlined one is the
                // series color around a surface-colored centre.
                marker: {
                  symbol: markerSymbols[index % markerSymbols.length],
                  radius: 4.5,
                  fillColor: isOutlined ? "var(--surface)" : color,
                  lineColor: isOutlined ? color : "var(--surface)",
                  lineWidth: 2,
                },
              }}
              type={type}
            />
          );
        })}
      </Chart>
    );

    return (
      <>
        {chart}
        {shouldShowLegend && series.length > 1 ? (
          <div className="flex flex-wrap justify-center gap-2 pt-2">
            <Button.Native
              className="rounded-md border border-separator bg-surface px-3 py-1.5 text-xs font-semibold text-accent hover:border-accent hover:bg-accent-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
              type="button"
              onClick={this.toggleAllSeries}
            >
              {this.state.allSeriesVisible
                ? getDictionary(language).charts.deselectAllSeries
                : getDictionary(language).charts.selectAllSeries}
            </Button.Native>
          </div>
        ) : null}
      </>
    );
  }
}
