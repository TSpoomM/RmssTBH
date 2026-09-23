"use client";

import { Component, createRef } from "react";
import Highcharts from "highcharts";
import { highchartsChartColors } from "@/src/components/charts/columnChart";
import type { StackedBarData } from "@/src/lib/chartData";

type StackedBarChartProps = StackedBarData & {
  labelWidth?: number;
  valueSuffix?: string;
  xAxisTitle?: string;
};

const formatValue = (value: number) =>
  value.toLocaleString("th-TH", { maximumFractionDigits: 0 });

export class StackedBarChart extends Component<StackedBarChartProps> {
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

  private getOptions(): Highcharts.Options {
    const {
      categories,
      labelWidth = 220,
      series,
      valueSuffix = "",
      xAxisTitle = "ตัน",
    } = this.props;

    return {
      accessibility: {
        enabled: false,
      },
      chart: {
        backgroundColor: "transparent",
        height: Math.max(360, categories.length * 44 + 140),
        marginLeft: labelWidth,
        spacing: [16, 48, 16, 12],
        style: {
          fontFamily: "var(--font-sans)",
        },
        type: "bar",
      },
      colors: highchartsChartColors,
      credits: {
        enabled: false,
      },
      legend: {
        align: "center",
        enabled: series.length > 1,
        itemHoverStyle: {
          color: "var(--accent)",
        },
        itemStyle: {
          color: "var(--foreground)",
          fontSize: "12px",
          fontWeight: "700",
        },
        symbolRadius: 3,
      },
      plotOptions: {
        bar: {
          borderColor: "var(--surface)",
          borderRadius: 3,
          borderWidth: 1,
          groupPadding: 0.1,
          maxPointWidth: 30,
          stacking: "normal",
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
      series: series.map((item, index) => ({
        color: highchartsChartColors[index % highchartsChartColors.length],
        data: item.data,
        name: item.name,
        type: "bar",
      })),
      title: {
        text: "",
      },
      tooltip: {
        backgroundColor: "var(--overlay)",
        borderColor: "var(--accent)",
        borderRadius: 8,
        borderWidth: 1,
        shadow: false,
        shared: true,
        style: {
          color: "var(--overlay-foreground)",
          fontSize: "13px",
        },
        formatter: function () {
          const points = (this.points ?? []).filter((point) => point.y);
          const total = points.reduce((sum, point) => sum + (point.y ?? 0), 0);
          const lines = points.map(
            (point) =>
              `<span style="color:${point.color}">●</span> ${point.series.name}: <b>${formatValue(point.y ?? 0)}${valueSuffix}</b>`,
          );

          return [
            `<b>${this.x}</b>`,
            ...lines,
            `รวม: <b>${formatValue(total)}${valueSuffix}</b>`,
          ].join("<br/>");
        },
      },
      xAxis: {
        categories,
        labels: {
          style: {
            color: "var(--foreground)",
            fontSize: "13px",
            fontWeight: "700",
            textOverflow: "ellipsis",
            whiteSpace: "nowrap",
          },
        },
        lineColor: "var(--separator)",
        tickLength: 0,
      },
      yAxis: {
        allowDecimals: false,
        gridLineColor: "var(--separator)",
        gridLineDashStyle: "Dash",
        labels: {
          style: {
            color: "var(--muted)",
            fontSize: "12px",
          },
        },
        maxPadding: 0.12,
        min: 0,
        reversedStacks: false,
        stackLabels: {
          enabled: true,
          formatter: function () {
            return formatValue(this.total ?? 0);
          },
          style: {
            color: "var(--foreground)",
            fontSize: "12px",
            fontWeight: "700",
            textOutline: "none",
          },
        },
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

    if (!this.mounted || !container || this.props.categories.length === 0) {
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
    if (this.props.categories.length === 0) {
      return (
        <div className="grid min-h-[240px] place-items-center rounded-xl border border-dashed border-separator text-sm font-semibold text-muted">
          ไม่มีข้อมูล
        </div>
      );
    }

    return <div className="min-w-0" ref={this.containerRef} />;
  }
}
