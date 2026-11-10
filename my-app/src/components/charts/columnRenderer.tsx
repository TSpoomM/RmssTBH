"use client";

import type { ChartOptions } from "@highcharts/react";

import { Component } from "react";
import { Chart, Legend, Title, Tooltip, XAxis, YAxis } from "@highcharts/react";
import { Accessibility } from "@highcharts/react/modules/Accessibility";
import { ColumnSeries } from "@highcharts/react/series/Column";

import {
  highchartsChartColors,
  type ThemedColumnChartProps,
} from "@/src/components/charts/columnChart";
import { decimalsForSuffix } from "@/src/lib/formatters";
import { formatMaterialLabelMarkup } from "@/src/lib/materialLabel";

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

const getChartOptions = (
  dataLabelsEnabled: boolean,
  stacked: boolean,
  showStackLabels: boolean,
  stackLabelMinValue: number,
  valueDecimals: number,
): ChartOptions => ({
  ...baseColumnChartOptions,
  plotOptions: {
    ...baseColumnChartOptions.plotOptions,
    column: {
      ...baseColumnChartOptions.plotOptions?.column,
      colorByPoint: !stacked,
      dataLabels: {
        ...baseColumnChartOptions.plotOptions?.column?.dataLabels,
        align: "center",
        enabled: stacked ? showStackLabels : dataLabelsEnabled,
        filter: stacked
          ? {
              operator: ">",
              property: "y",
              value: stackLabelMinValue,
            }
          : undefined,
        format: stacked ? "{series.name}" : `{point.y:,.${valueDecimals}f}`,
        inside: stacked,
        overflow: "justify",
        padding: stacked ? 4 : 6,
        style: {
          color: stacked ? "rgba(255, 255, 255, 0.8)" : "var(--foreground)",
          fontSize: stacked ? "12px" : "13px",
          fontWeight: stacked ? "600" : "700",
          textOutline: "none",
        },
        verticalAlign: "middle",
        y: stacked ? 1 : -6,
      },
      stacking: stacked ? "normal" : undefined,
    },
  },
});

export class ThemedColumnChartRenderer extends Component<ThemedColumnChartProps> {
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
      stacked = false,
      title,
      valueSuffix = "",
      xAxisTitle,
      yAxisTitle,
    } = this.props;
    const valueDecimals = decimalsForSuffix(valueSuffix);
    const shouldShowLegend = legendEnabled ?? series.length > 1;

    return (
      <Chart
        height={height}
        options={getChartOptions(
          dataLabelsEnabled,
          stacked,
          showStackLabels,
          stackLabelMinValue,
          valueDecimals,
        )}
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
            style: {
              color: "var(--muted)",
              fontSize: "13px",
            },
          }}
          max={maxValue}
          maxPadding={stacked ? 0.1 : 0.16}
          min={stacked ? 0 : minValue}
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
          borderColor={stacked ? "var(--separator)" : "var(--accent)"}
          borderRadius={8}
          borderWidth={1}
          shadow={false}
          shared={stacked}
          style={{
            color: "var(--overlay-foreground)",
            fontSize: "13px",
          }}
          valueDecimals={valueDecimals}
          valueSuffix={valueSuffix}
        />
        {series.map((item, index) => (
          <ColumnSeries
            key={item.name}
            color={
              stacked
                ? (item.color ??
                  highchartsChartColors[index % highchartsChartColors.length])
                : item.color
            }
            data={item.data}
            name={formatMaterialLabelMarkup(item.name)}
          />
        ))}
      </Chart>
    );
  }
}
