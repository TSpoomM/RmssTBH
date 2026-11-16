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
import { decimalsForSuffix } from "@/src/lib/formatters";
import { formatMaterialLabelMarkup } from "@/src/core/domain/materialLabel";

const baseColumnChartOptions: ChartOptions = {
  chart: {
    backgroundColor: "transparent",
    spacing: [34, 34, 30, 28],
    style: {
      fontFamily: "var(--font-sans)",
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
      borderColor: "transparent",
      borderRadius: 6,
      colorByPoint: true,
      dataLabels: {
        crop: false,
        enabled: true,
        inside: false,
        overflow: "allow",
        padding: 4,
        style: {
          color: "var(--foreground)",
          fontSize: "13px",
          fontWeight: "700",
          textOutline: "none",
        },
      },
      groupPadding: 0.06,
      maxPointWidth: 150,
      pointPadding: 0.02,
    },
    series: {
      animation: {
        duration: 450,
      },
      states: {
        inactive: {
          opacity: 0.72,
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
  /** One series: each bar takes its own color. */
  single: boolean;
  showStackLabels: boolean;
  stackLabelMinValue: number;
  valueDecimals: number;
  variant: ThemedColumnChartVariant;
};

const getChartOptions = ({
  dataLabelsEnabled,
  single,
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
    colorByPoint: single && (variant === "column" || variant === "bar"),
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
      style: {
        color: stacked ? "rgba(255, 255, 255, 0.8)" : "var(--foreground)",
        fontSize: stacked ? "12px" : "13px",
        fontWeight: stacked ? "600" : "700",
        textOutline: "none",
      },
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
      style: {
        color: "var(--foreground)",
        fontSize: "12px",
        fontWeight: "700",
        textOutline: "none",
      },
    },
    lineWidth: 3,
    marker: { enabled: true, radius: 4 },
  };

  return {
    ...baseColumnChartOptions,
    plotOptions: {
      ...baseColumnChartOptions.plotOptions,
      column: bars,
      bar: bars,
      line: lines,
      area: { ...lines, fillOpacity: 0.14, threshold: null },
    },
  };
};

export class ThemedColumnChartRenderer extends Component<ThemedColumnChartRendererProps> {
  render() {
    const {
      categories,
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
        options={getChartOptions({
          dataLabelsEnabled,
          single: series.length === 1,
          showStackLabels,
          stackLabelMinValue,
          valueDecimals,
          variant,
        })}
      >
        {title ? (
          <Title
            align="left"
            style={{
              color: "var(--foreground)",
              fontSize: "20px",
              fontWeight: "800",
            }}
          >
            {title}
          </Title>
        ) : null}
        <Accessibility />
        <Legend
          align="center"
          enabled={shouldShowLegend}
          itemHoverStyle={{
            color: "var(--accent)",
          }}
          itemStyle={{
            color: "var(--foreground)",
            fontSize: "13px",
            fontWeight: "700",
          }}
          margin={18}
          symbolRadius={3}
        />
        <XAxis
          categories={categories.map(formatMaterialLabelMarkup)}
          gridLineWidth={0}
          labels={{
            style: {
              color: "var(--muted)",
              fontSize: "13px",
              fontWeight: "600",
            },
          }}
          lineColor="var(--separator)"
          tickColor="var(--separator)"
          title={{
            style: {
              color: "var(--muted)",
              fontWeight: "700",
            },
            text: xAxisTitle,
          }}
        />
        <YAxis
          allowDecimals
          endOnTick
          gridLineColor="var(--separator)"
          gridLineDashStyle="Dash"
          labels={{
            format: percent ? "{value}%" : undefined,
            style: {
              color: "var(--muted)",
              fontSize: "13px",
            },
          }}
          max={percent ? 100 : maxValue}
          maxPadding={stacked ? 0.1 : 0.16}
          min={stacked || type === "column" || type === "bar" ? 0 : minValue}
          plotLines={plotLines.map((line) => ({
            color: line.color,
            dashStyle: "LongDash",
            label: {
              align: "right",
              style: { color: line.color, fontSize: "12px", fontWeight: "700" },
              text: line.label,
              x: -4,
            },
            value: line.value,
            width: 1.5,
            zIndex: 5,
          }))}
          title={{
            style: {
              color: "var(--muted)",
              fontWeight: "700",
            },
            text: yAxisTitle,
          }}
        />
        <Tooltip
          backgroundColor="var(--overlay)"
          borderColor={multiSeries ? "var(--separator)" : "var(--accent)"}
          borderRadius={8}
          borderWidth={1}
          pointFormat={
            percent
              ? `<span style="color:{point.color}">●</span> {series.name}: <b>{point.y:,.${valueDecimals}f}${valueSuffix}</b> ({point.percentage:.1f}%)<br/>`
              : undefined
          }
          shadow={false}
          shared={multiSeries}
          style={{
            color: "var(--overlay-foreground)",
            fontSize: "13px",
          }}
          valueDecimals={valueDecimals}
          valueSuffix={valueSuffix}
        />
        {series.map((item, index) => (
          <Series
            key={item.name}
            color={
              !(series.length === 1 && (type === "column" || type === "bar"))
                ? (item.color ??
                  highchartsChartColors[index % highchartsChartColors.length])
                : item.color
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
