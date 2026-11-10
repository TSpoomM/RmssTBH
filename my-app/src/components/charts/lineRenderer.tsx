"use client";

import type { ChartOptions, HighchartsReactRefObject } from "@highcharts/react";
import type { ThemedLineChartProps } from "@/src/components/charts/lineChart";

import { Component, createRef } from "react";
import { Chart, Legend, Tooltip, XAxis, YAxis } from "@highcharts/react";
import { Accessibility } from "@highcharts/react/modules/Accessibility";
import { LineSeries } from "@highcharts/react/series/Line";

import { Button } from "@/src/components/ui/button";
import { highchartsChartColors } from "@/src/components/charts/columnChart";
import { getDictionary } from "@/src/i18n/dictionary";
import { decimalsForSuffix } from "@/src/lib/formatters";
import { formatMaterialLabelMarkup } from "@/src/lib/materialLabel";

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
      softThreshold: false,
      marker: {
        enabled: true,
        radius: 4,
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
      dataLabelsEnabled = false,
      height = 420,
      language = "th",
      legendEnabled,
      plotLines = [],
      series,
      valueDecimals: valueDecimalsProp,
      valueSuffix = "",
      xAxisTitle,
      yAxisTitle,
      yMax,
      yMin,
    } = this.props;
    const valueDecimals = valueDecimalsProp ?? decimalsForSuffix(valueSuffix);
    const shouldShowLegend = legendEnabled ?? series.length > 1;

    const chart = (
      <Chart ref={this.chartRef} height={height} options={baseLineChartOptions}>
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
          allowDecimals={valueDecimals > 0}
          endOnTick={false}
          gridLineColor="var(--separator)"
          gridLineDashStyle="Dash"
          labels={{
            style: {
              color: "var(--muted)",
              fontSize: "13px",
            },
          }}
          max={yMax}
          maxPadding={0.08}
          min={yMin}
          minPadding={0.08}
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
          startOnTick={false}
          tickPixelInterval={45}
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
          shared={false}
          style={{
            color: "var(--overlay-foreground)",
            fontSize: "13px",
          }}
          valueDecimals={valueDecimals}
          valueSuffix={valueSuffix}
        />
        {series.map((item, index) => {
          const color =
            item.color ??
            highchartsChartColors[index % highchartsChartColors.length];
          const isOutlined = Math.floor(index / markerSymbols.length) % 2 === 1;

          return (
            <LineSeries
              key={item.name}
              color={color}
              data={item.data}
              name={formatMaterialLabelMarkup(item.name)}
              options={{
                dashStyle: item.dashed ? "ShortDash" : "Solid",
                dataLabels: {
                  enabled: dataLabelsEnabled,
                  format: `{point.y:,.${valueDecimals}f}`,
                  style: {
                    color: "var(--foreground)",
                    fontSize: "11px",
                    fontWeight: "700",
                    textOutline: "none",
                  },
                },
                lineWidth: item.dashed ? 2.5 : 3,
                events: {
                  show: this.syncAllSeriesVisible,
                  hide: this.syncAllSeriesVisible,
                },
                marker: {
                  symbol: markerSymbols[index % markerSymbols.length],
                  radius: isOutlined ? 5 : 4,
                  fillColor: isOutlined ? "var(--surface)" : color,
                  lineColor: color,
                  lineWidth: isOutlined ? 2 : 0,
                },
              }}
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
