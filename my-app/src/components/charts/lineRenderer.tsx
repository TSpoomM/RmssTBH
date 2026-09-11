"use client";

import { Component } from "react";
import { Chart, Legend, Title, Tooltip, XAxis, YAxis } from "@highcharts/react";
import { Accessibility } from "@highcharts/react/modules/Accessibility";
import type { ChartOptions } from "@highcharts/react";
import { LineSeries } from "@highcharts/react/series/Line";
import { highchartsChartColors } from "@/src/components/charts/columnChart";
import type { ThemedLineChartProps } from "@/src/components/charts/lineChart";

const baseLineChartOptions: ChartOptions = {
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
    line: {
      lineWidth: 3,
      marker: {
        enabled: true,
        radius: 4,
        symbol: "circle",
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
          opacity: 0.5,
        },
      },
    },
  },
};

export class ThemedLineChartRenderer extends Component<ThemedLineChartProps> {
  render() {
    const {
      categories,
      height = 420,
      legendEnabled,
      series,
      valueSuffix = "",
      xAxisTitle,
      yAxisTitle,
    } = this.props;
    const shouldShowLegend = legendEnabled ?? series.length > 1;

    return (
      <Chart height={height} options={baseLineChartOptions}>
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
          categories={categories}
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
          allowDecimals={false}
          gridLineColor="var(--separator)"
          gridLineDashStyle="Dash"
          labels={{
            style: {
              color: "var(--muted)",
              fontSize: "13px",
            },
          }}
          maxPadding={0.16}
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
          borderColor="var(--accent)"
          borderRadius={8}
          borderWidth={1}
          shadow={false}
          shared
          style={{
            color: "var(--overlay-foreground)",
            fontSize: "13px",
          }}
          valueSuffix={valueSuffix}
        />
        {series.map((item, index) => (
          <LineSeries
            key={item.name}
            color={
              item.color ??
              highchartsChartColors[index % highchartsChartColors.length]
            }
            name={item.name}
            data={item.data}
          />
        ))}
      </Chart>
    );
  }
}
