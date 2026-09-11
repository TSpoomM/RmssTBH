"use client";

import { Component, createRef } from "react";
import Highcharts from "highcharts";
import "highcharts/modules/drilldown";
import {
  highchartsChartColors,
  type ThemedRankedBarChartProps,
} from "@/src/components/charts/rankedBarChart";

export class ThemedRankedBarChartRenderer extends Component<ThemedRankedBarChartProps> {
  private chart?: Highcharts.Chart;
  private containerRef = createRef<HTMLDivElement>();
  private mounted = false;

  componentDidMount() {
    this.mounted = true;
    this.renderChart();
  }

  componentDidUpdate() {
    this.renderChart();
  }

  componentWillUnmount() {
    this.mounted = false;
    this.destroyChart();
  }

  private getVisibleItems() {
    const { items, maxItems } = this.props;

    return [...items]
      .sort((first, second) => second.value - first.value)
      .slice(0, maxItems);
  }

  private getOptions(): Highcharts.Options {
    const {
      drilldownSeries,
      height,
      labelWidth = 220,
      maxValue,
      title,
      valueSuffix = "",
      xAxisTitle = "ตัน",
    } = this.props;
    const visibleItems = this.getVisibleItems();
    const chartHeight = height ?? Math.max(420, visibleItems.length * 48 + 120);

    return {
      accessibility: {
        enabled: false,
      },
      chart: {
        animation: {
          duration: 650,
        },
        backgroundColor: "transparent",
        height: chartHeight,
        marginLeft: labelWidth,
        spacing: [24, 42, 28, 20],
        style: {
          fontFamily: "var(--font-sans)",
        },
        type: "bar",
      },
      colors: highchartsChartColors,
      credits: {
        enabled: false,
      },
      drilldown: drilldownSeries?.length
        ? {
            allowPointDrilldown: false,
            animation: false,
            activeAxisLabelStyle: {
              color: "var(--accent)",
              fontWeight: "700",
              textDecoration: "none",
            },
            activeDataLabelStyle: {
              color: "var(--accent)",
              fontWeight: "700",
              textDecoration: "none",
            },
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
            series: drilldownSeries.map((series) => ({
              data: series.items.map((item, index) => ({
                color:
                  item.color ??
                  highchartsChartColors[index % highchartsChartColors.length],
                drilldown: item.drilldownId,
                name: item.name,
                y: item.value,
              })),
              dataLabels: {
                formatter: function () {
                  return `${this.y?.toLocaleString("th-TH", {
                    maximumFractionDigits: 2,
                  })}${valueSuffix}`;
                },
              },
              id: series.id,
              name: series.name ?? xAxisTitle,
              type: "bar",
            })),
          }
        : undefined,
      legend: {
        enabled: false,
      },
      plotOptions: {
        bar: {
          borderColor: "transparent",
          borderRadius: 6,
          colorByPoint: true,
          dataLabels: {
            align: "left",
            crop: false,
            enabled: true,
            inside: false,
            overflow: "allow",
            padding: 8,
            style: {
              color: "var(--foreground)",
              fontSize: "13px",
              fontWeight: "700",
              textOutline: "none",
            },
            x: 10,
          },
          groupPadding: 0.08,
          maxPointWidth: 42,
          pointPadding: 0.04,
        },
        series: {
          animation: {
            duration: 650,
          },
          states: {
            inactive: {
              opacity: 0.72,
            },
          },
        },
      },
      series: [
        {
          data: visibleItems.map((item, index) => ({
            color:
              item.color ??
              highchartsChartColors[index % highchartsChartColors.length],
            drilldown: item.drilldownId,
            name: item.name,
            y: item.value,
          })),
          dataLabels: {
            formatter: function () {
              return `${this.y?.toLocaleString("th-TH", {
                maximumFractionDigits: 2,
              })}${valueSuffix}`;
            },
          },
          name: xAxisTitle,
          type: "bar",
        },
      ],
      title: {
        align: "left",
        style: {
          color: "var(--foreground)",
          fontSize: "20px",
          fontWeight: "800",
        },
        text: title ?? "",
      },
      tooltip: {
        backgroundColor: "var(--overlay)",
        borderColor: "var(--accent)",
        borderRadius: 8,
        borderWidth: 1,
        pointFormat:
          '<span style="color:{point.color}">●</span> {point.name}: <b>{point.y}</b>',
        shadow: false,
        style: {
          color: "var(--overlay-foreground)",
          fontSize: "13px",
        },
        valueSuffix,
      },
      xAxis: {
        type: "category",
        labels: {
          reserveSpace: true,
          style: {
            color: "var(--foreground)",
            fontSize: "14px",
            fontWeight: "700",
            textOverflow: "ellipsis",
            whiteSpace: "nowrap",
          },
        },
        lineColor: "var(--separator)",
        tickLength: 0,
        title: {
          text: undefined,
        },
      },
      yAxis: {
        allowDecimals: false,
        endOnTick: true,
        gridLineColor: "var(--separator)",
        gridLineDashStyle: "Dash",
        labels: {
          style: {
            color: "var(--muted)",
            fontSize: "13px",
          },
        },
        maxPadding: 0.24,
        max: maxValue,
        min: 0,
        title: {
          style: {
            color: "var(--muted)",
            fontWeight: "700",
          },
          text: xAxisTitle,
        },
      },
    };
  }

  private renderChart() {
    const container = this.containerRef.current;

    if (!this.mounted || !container) {
      return;
    }

    this.destroyChart();
    container.replaceChildren();

    this.chart = Highcharts.chart(container, this.getOptions());
  }

  private destroyChart() {
    const chart = this.chart;
    this.chart = undefined;

    if (!chart || !chart.renderer) {
      return;
    }

    try {
      chart.destroy();
    } catch {
      // Highcharts can throw while tearing down a partially updated chart.
    }
  }

  render() {
    return <div ref={this.containerRef} />;
  }
}
