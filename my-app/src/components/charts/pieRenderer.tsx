"use client";

import type { ChartOptions } from "@highcharts/react";
import type { ThemedPieChartProps } from "@/src/components/charts/pieChart";

import { Component } from "react";
import { Chart, Legend, Title, Tooltip } from "@highcharts/react";
import { Accessibility } from "@highcharts/react/modules/Accessibility";
import { PieSeries } from "@highcharts/react/series/Pie";

import { highchartsChartColors } from "@/src/components/charts/columnChart";
import { getDictionary } from "@/src/i18n/dictionary";
import { decimalsForSuffix } from "@/src/lib/formatters";
import { formatMaterialLabelMarkup } from "@/src/lib/materialLabel";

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
  plotOptions: {
    pie: {
      borderColor: "var(--surface)",
      borderRadius: 4,
      borderWidth: 2,
      dataLabels: {
        distance: 16,
        enabled: true,
        format: "{point.name}: {point.percentage:.2f}%",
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
      height = 340,
      innerSizePercent = 55,
      language = "th",
      legendEnabled = true,
      onSliceClick,
      selectedIndex,
      slices,
      title,
      valueSuffix = "",
    } = this.props;
    const pointFormat = `<span style="color:{point.color}">●</span> {point.name}: <b>{point.y:,.${decimalsForSuffix(valueSuffix)}f}${valueSuffix}</b> ({point.percentage:.2f}%)`;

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
          data={slices.map((slice, index) => ({
            color:
              slice.color ??
              highchartsChartColors[index % highchartsChartColors.length],
            name: formatMaterialLabelMarkup(slice.name),
            sliced: index === selectedIndex,
            y: slice.value,
          }))}
          name={getDictionary(language).charts.shareLabel}
          options={{
            innerSize: `${innerSizePercent}%`,
            ...(onSliceClick
              ? {
                  cursor: "pointer",
                  point: {
                    events: {
                      click: function () {
                        onSliceClick(this.index);
                      },
                    },
                  },
                }
              : {}),
          }}
        />
      </Chart>
    );
  }
}
