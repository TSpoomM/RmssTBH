"use client";

import { Component } from "react";
import { Chart, Legend, Title, Tooltip } from "@highcharts/react";
import { Accessibility } from "@highcharts/react/modules/Accessibility";
import { Drilldown } from "@highcharts/react/modules/Drilldown";
import type { ChartOptions } from "@highcharts/react";
import { PieSeries } from "@highcharts/react/series/Pie";
import { highchartsChartColors } from "@/src/components/charts/columnChart";
import type { ThemedPieChartProps } from "@/src/components/charts/pieChart";

const basePieChartOptions: ChartOptions = {
  chart: {
    backgroundColor: "transparent",
    spacing: [24, 20, 24, 20],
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
  drilldown: {
    breadcrumbs: {
      buttonTheme: {
        fill: "var(--surface-secondary)",
        r: 6,
        states: {
          hover: {
            fill: "var(--accent-soft)",
          },
          select: {
            fill: "var(--accent-soft)",
          },
        },
        stroke: "var(--separator)",
        style: {
          color: "var(--foreground)",
          fontSize: "12px",
          fontWeight: "700",
        },
      },
      floating: false,
      showFullPath: false,
      position: {
        align: "left",
        verticalAlign: "top",
      },
      separator: {
        style: {
          color: "var(--muted)",
        },
      },
    },
  },
  plotOptions: {
    pie: {
      borderColor: "var(--surface)",
      borderRadius: 4,
      borderWidth: 2,
      dataLabels: {
        distance: 16,
        enabled: true,
        format: "{point.name}: {point.percentage:.0f}%",
        style: {
          color: "var(--foreground)",
          fontSize: "12px",
          fontWeight: "700",
          textOutline: "none",
        },
      },
    },
    series: {
      animation: {
        duration: 450,
      },
      states: {
        inactive: {
          opacity: 0.65,
        },
      },
    },
  },
};

export class ThemedPieChartRenderer extends Component<ThemedPieChartProps> {
  render() {
    const {
      drilldownSeries,
      height = 340,
      innerSizePercent = 55,
      legendEnabled = true,
      slices,
      title,
      valueSuffix = "",
    } = this.props;
    const pointFormat = `<span style="color:{point.color}">●</span> {point.name}: <b>{point.y:.1f}${valueSuffix}</b> ({point.percentage:.1f}%)`;

    return (
      <Chart height={height} options={basePieChartOptions}>
        {title ? (
          <Title
            align="center"
            style={{
              color: "var(--foreground)",
              fontSize: "18px",
              fontWeight: "800",
            }}
          >
            {title}
          </Title>
        ) : null}
        <Accessibility />
        {drilldownSeries?.length ? (
          <Drilldown
            activeDataLabelStyle={{
              color: "var(--accent)",
              textDecoration: "none",
            }}
            series={drilldownSeries.map((series) => ({
              id: series.id,
              type: "pie",
              data: series.slices.map((slice, index) => ({
                color:
                  slice.color ??
                  highchartsChartColors[index % highchartsChartColors.length],
                drilldown: slice.drilldownId,
                name: slice.name,
                y: slice.value,
              })),
            }))}
          />
        ) : null}
        <Legend
          align="center"
          enabled={legendEnabled}
          itemHoverStyle={{
            color: "var(--accent)",
          }}
          itemStyle={{
            color: "var(--foreground)",
            fontSize: "12px",
            fontWeight: "700",
          }}
          layout="horizontal"
          margin={14}
          symbolRadius={3}
          verticalAlign="bottom"
        />
        <Tooltip
          backgroundColor="var(--overlay)"
          borderColor="var(--accent)"
          borderRadius={8}
          borderWidth={1}
          pointFormat={pointFormat}
          shadow={false}
          style={{
            color: "var(--overlay-foreground)",
            fontSize: "13px",
          }}
        />
        <PieSeries
          name="สัดส่วน"
          data={slices.map((slice, index) => ({
            color:
              slice.color ??
              highchartsChartColors[index % highchartsChartColors.length],
            drilldown: slice.drilldownId,
            name: slice.name,
            y: slice.value,
          }))}
          options={{
            innerSize: `${innerSizePercent}%`,
          }}
        />
      </Chart>
    );
  }
}
