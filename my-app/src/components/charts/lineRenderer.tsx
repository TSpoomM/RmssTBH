"use client";

import { Component } from "react";
import { Chart, Legend, Tooltip, XAxis, YAxis } from "@highcharts/react";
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
      connectNulls: false,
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
      plotLines = [],
      series,
      valueDecimals,
      valueSuffix = "",
      xAxisTitle,
      yAxisTitle,
      yMax,
      yMin,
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
          allowDecimals={valueDecimals !== undefined && valueDecimals > 0}
          gridLineColor="var(--separator)"
          gridLineDashStyle="Dash"
          labels={{
            style: {
              color: "var(--muted)",
              fontSize: "13px",
            },
          }}
          max={yMax}
          maxPadding={0.16}
          min={yMin}
          plotLines={plotLines.map((line) => ({
            color: line.color,
            dashStyle: "LongDash",
            label: {
              align: "right",
              style: {
                color: line.color,
                fontSize: "12px",
                fontWeight: "700",
              },
              text: line.label,
              x: -4,
            },
            value: line.value,
            width: 1.5,
            zIndex: 3,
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
          borderColor="var(--accent)"
          borderRadius={8}
          borderWidth={1}
          shadow={false}
          shared
          style={{
            color: "var(--overlay-foreground)",
            fontSize: "13px",
          }}
          valueDecimals={valueDecimals}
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
            options={{
              dashStyle: item.dashed ? "ShortDash" : "Solid",
              lineWidth: item.dashed ? 2.5 : 3,
            }}
          />
        ))}
      </Chart>
    );
  }
}
