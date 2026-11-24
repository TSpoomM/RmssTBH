"use client";

import type { ChartOptions } from "@highcharts/react";

import { Component } from "react";
import {
  Chart,
  Legend,
  Series,
  Title,
  Tooltip,
  XAxis,
  YAxis,
} from "@highcharts/react";
import { Accessibility } from "@highcharts/react/modules/Accessibility";

import {
  highchartsChartColors,
  type ThemedColumnChartRendererProps,
  type ThemedColumnChartVariant,
} from "@/src/components/charts/column";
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
  insideLabelStyle,
  lineCrosshair,
  singleSeriesColor,
  toPlotLine,
} from "@/src/components/charts/theme";
import { decimalsForSuffix } from "@/src/lib/formatters";
import { formatMaterialLabelMarkup } from "@/src/core/domain/materialLabel";
import { sameProps } from "@/src/lib/sameProps";

const baseColumnChartOptions: ChartOptions = {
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
    column: {
      borderColor: "var(--surface)",
      borderRadius: barEnds,
      borderWidth: 0,
      dataLabels: {
        crop: false,
        enabled: true,
        inside: false,
        overflow: "allow",
        padding: 4,
        style: dataLabelStyle,
      },
      groupPadding: 0.12,
      maxPointWidth: 64,
      pointPadding: 0.06,
    },
    series: {
      animation: {
        duration: 450,
      },
      states: {
        inactive: {
          opacity: 0.45,
        },
      },
    },
  },
};

const seriesTypes = {
  column: "column",
  bar: "bar",
  line: "line",
  area: "area",
  stackedColumn: "column",
  percent: "column",
  grouped: "column",
} as const satisfies Record<ThemedColumnChartVariant, string>;

type OptionsInput = {
  dataLabelsEnabled: boolean;
  showStackLabels: boolean;
  stackLabelMinValue: number;
  valueDecimals: number;
  variant: ThemedColumnChartVariant;
};

const getChartOptions = ({
  dataLabelsEnabled,
  showStackLabels,
  stackLabelMinValue,
  valueDecimals,
  variant,
}: OptionsInput): ChartOptions => {
  const stacking: "normal" | "percent" | undefined =
    variant === "stackedColumn"
      ? "normal"
      : variant === "percent"
        ? "percent"
        : undefined;
  const stacked = stacking !== undefined;
  const lying = variant === "bar";
  const baseColumn = baseColumnChartOptions.plotOptions?.column;
  // Upright and lying bars share their look; a lying bar's value sits after
  // its end rather than on top.
  const bars = {
    ...baseColumn,
    // Stacked parts are split by a hairline in the surface color.
    borderWidth: stacked ? 1 : 0,
    dataLabels: {
      ...baseColumn?.dataLabels,
      align: lying && !stacked ? ("left" as const) : ("center" as const),
      enabled: stacked ? showStackLabels : dataLabelsEnabled,
      filter: stacked
        ? {
            operator: ">" as const,
            property: variant === "percent" ? "percentage" : "y",
            value: variant === "percent" ? 8 : stackLabelMinValue,
          }
        : undefined,
      format: stacked ? "{series.name}" : `{point.y:,.${valueDecimals}f}`,
      inside: stacked,
      overflow: "justify" as const,
      padding: stacked ? 4 : 6,
      style: stacked ? insideLabelStyle : dataLabelStyle,
      verticalAlign: "middle" as const,
      x: lying && !stacked ? 4 : 0,
      y: stacked || lying ? 1 : -6,
    },
    stacking,
  };
  const lines = {
    dataLabels: {
      enabled: dataLabelsEnabled,
      format: `{point.y:,.${valueDecimals}f}`,
      style: dataLabelStyle,
    },
    lineWidth: 2.5,
    marker: {
      enabled: true,
      lineColor: "var(--surface)",
      lineWidth: 2,
      radius: 4.5,
    },
  };

  return {
    ...baseColumnChartOptions,
    plotOptions: {
      ...baseColumnChartOptions.plotOptions,
      column: bars,
      bar: bars,
      line: lines,
      area: { ...lines, fillOpacity: 0.12, threshold: null },
    },
  };
};

// A compact chart's slimmer margins (its legend sits at the top right).
const withSpacing = (options: ChartOptions, compact: boolean): ChartOptions =>
  compact
    ? { ...options, chart: { ...options.chart, spacing: compactSpacing } }
    : options;

export class ThemedColumnChartRenderer extends Component<ThemedColumnChartRendererProps> {
  // Same data again (a parent re-rendered, or the server sent it back):
  // drawing it again would only replay the animation.
  shouldComponentUpdate(
    nextProps: Readonly<ThemedColumnChartRendererProps>,
    nextState: unknown,
  ) {
    return nextState !== this.state || !sameProps(this.props, nextProps);
  }

  render() {
    const {
      categories,
      compact = false,
      dataLabelsEnabled = true,
      height = 480,
      legendEnabled,
      maxValue,
      minValue,
      plotLines = [],
      series,
      showStackLabels = false,
      stackLabelMinValue = 1200,
      title,
      valueSuffix = "",
      variant,
      xAxisTitle,
      yAxisTitle,
    } = this.props;
    const type = seriesTypes[variant];
    // Several series stacked, or side by side when grouped.
    const multiSeries = this.props.stacked ?? false;
    const stacked = variant === "stackedColumn" || variant === "percent";
    const percent = variant === "percent";
    const valueDecimals = decimalsForSuffix(valueSuffix);
    const shouldShowLegend = legendEnabled ?? series.length > 1;

    return (
      <Chart
        height={height}
        options={withSpacing(
          getChartOptions({
            dataLabelsEnabled,
            showStackLabels,
            stackLabelMinValue,
            valueDecimals,
            variant,
          }),
          compact,
        )}
      >
        {title ? (
          <Title
            align="left"
            style={{
              color: "var(--foreground)",
              fontSize: "18px",
              fontWeight: "700",
            }}
          >
            {title}
          </Title>
        ) : null}
        <Accessibility />
        <Legend
          {...(compact ? compactLegend : { ...chartLegend, align: "center" })}
          enabled={shouldShowLegend}
        />
        <XAxis
          {...chartAxisLine}
          categories={categories.map(formatMaterialLabelMarkup)}
          crosshair={
            type === "line" || type === "area" ? lineCrosshair : bandCrosshair
          }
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
          allowDecimals
          endOnTick
          {...chartGrid}
          labels={{
            format: percent ? "{value}%" : undefined,
            style: axisLabelStyle,
          }}
          max={percent ? 100 : maxValue}
          maxPadding={stacked ? 0.1 : 0.16}
          min={stacked || type === "column" || type === "bar" ? 0 : minValue}
          plotLines={plotLines.map((line) => toPlotLine(line, 5))}
          title={{
            style: axisTitleStyle,
            text: yAxisTitle,
          }}
        />
        <Tooltip
          {...chartTooltip}
          pointFormat={
            percent
              ? `<span style="color:{point.color}">●</span> {series.name}: <b>{point.y:,.${valueDecimals}f}${valueSuffix}</b> ({point.percentage:.1f}%)<br/>`
              : undefined
          }
          shared={multiSeries}
          valueDecimals={valueDecimals}
          valueSuffix={valueSuffix}
        />
        {series.map((item, index) => (
          <Series
            key={item.name}
            color={
              item.color ??
              (series.length === 1
                ? singleSeriesColor
                : highchartsChartColors[index % highchartsChartColors.length])
            }
            data={item.data}
            name={formatMaterialLabelMarkup(item.name)}
            type={type}
          />
        ))}
      </Chart>
    );
  }
}
