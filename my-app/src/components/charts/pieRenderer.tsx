"use client";

import type { ChartOptions } from "@highcharts/react";
import type { ThemedPieChartProps } from "@/src/components/charts/pie";

import { Component } from "react";
import { Chart, Legend, Title, Tooltip } from "@highcharts/react";
import { Accessibility } from "@highcharts/react/modules/Accessibility";
import { PieSeries } from "@highcharts/react/series/Pie";

import { highchartsChartColors } from "@/src/components/charts/column";
import { getDictionary } from "@/src/i18n/dictionary";
import {
  chartFont,
  chartLegend,
  chartTooltip,
  compactLegend,
  compactSpacing,
} from "@/src/components/charts/theme";
import { decimalsForSuffix } from "@/src/lib/formatters";
import { formatMaterialLabelMarkup } from "@/src/core/domain/materialLabel";
import { sameProps } from "@/src/lib/sameProps";

const basePieChartOptions: ChartOptions = {
  chart: {
    backgroundColor: "transparent",
    spacing: [24, 20, 24, 20],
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
    pie: {
      borderColor: "var(--surface)",
      borderRadius: 6,
      borderWidth: 3,
      dataLabels: {
        connectorColor: "var(--chart-axis)",
        connectorWidth: 1,
        distance: 18,
        enabled: true,
        // The name quiet, its share the figure that stands out.
        format:
          '<span style="color:var(--muted);font-weight:500">{point.name}</span> <b>{point.percentage:.2f}%</b>',
        style: {
          color: "var(--foreground)",
          fontSize: "12px",
          fontWeight: "600",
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
          opacity: 0.4,
        },
      },
    },
  },
};

export class ThemedPieChartRenderer extends Component<ThemedPieChartProps> {
  // Same data again (a parent re-rendered, or the server sent it back):
  // drawing it again would only replay the animation.
  shouldComponentUpdate(
    nextProps: Readonly<ThemedPieChartProps>,
    nextState: unknown,
  ) {
    return nextState !== this.state || !sameProps(this.props, nextProps);
  }

  render() {
    const {
      compact = false,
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
      <Chart
        height={height}
        options={
          compact
            ? {
                ...basePieChartOptions,
                chart: {
                  ...basePieChartOptions.chart,
                  spacing: compactSpacing,
                },
              }
            : basePieChartOptions
        }
      >
        {title ? (
          <Title
            align="center"
            style={{
              color: "var(--foreground)",
              fontSize: "17px",
              fontWeight: "700",
            }}
          >
            {title}
          </Title>
        ) : null}
        <Accessibility />
        <Legend
          {...(compact
            ? compactLegend
            : {
                ...chartLegend,
                align: "center" as const,
                layout: "horizontal" as const,
                verticalAlign: "bottom" as const,
              })}
          enabled={legendEnabled}
        />
        <Tooltip {...chartTooltip} headerFormat="" pointFormat={pointFormat} />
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
