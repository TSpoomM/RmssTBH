"use client";

import type { StackedBarData } from "@/src/lib/chartData";
import type { LanguageMode } from "@/src/lib/navigation";

import { Component, createRef } from "react";
import Highcharts from "highcharts";

import { Button } from "@/src/components/ui/button";
import { highchartsChartColors } from "@/src/components/charts/columnChart";
import { getDictionary } from "@/src/i18n/dictionary";
import { formatMaterialLabelMarkup } from "@/src/lib/materialLabel";

type StackedBarChartProps = StackedBarData & {
  labelWidth?: number;
  language?: LanguageMode;
  valueSuffix?: string;
  xAxisTitle?: string;
};

export class StackedBarChart extends Component<
  StackedBarChartProps,
  { allSeriesVisible: boolean }
> {
  static formatValue(value: number) {
    return value.toLocaleString("th-TH", {
      maximumFractionDigits: 2,
      minimumFractionDigits: 2,
    });
  }
  private chart?: Highcharts.Chart;
  private containerRef = createRef<HTMLDivElement>();
  private mounted = false;
  private updatingAllSeries = false;
  state = { allSeriesVisible: true };

  componentDidMount() {
    this.mounted = true;
    this.renderChart();
  }

  componentDidUpdate(previousProps: StackedBarChartProps) {
    if (
      previousProps.categories !== this.props.categories ||
      previousProps.series !== this.props.series ||
      previousProps.labelWidth !== this.props.labelWidth ||
      previousProps.language !== this.props.language ||
      previousProps.valueSuffix !== this.props.valueSuffix ||
      previousProps.xAxisTitle !== this.props.xAxisTitle
    ) {
      this.renderChart();
    }
  }

  componentWillUnmount() {
    this.mounted = false;
    this.destroyChart();
  }

  private syncAllSeriesVisible = () => {
    if (this.updatingAllSeries || !this.chart) return;
    this.setState({
      allSeriesVisible: this.chart.series.every((item) => item.visible),
    });
  };

  private toggleAllSeries = () => {
    const chart = this.chart;

    if (!chart) return;

    const visible = !chart.series.every((item) => item.visible);

    this.updatingAllSeries = true;
    chart.series.forEach((item) => {
      if (item.visible !== visible) item.setVisible(visible, false);
    });
    this.updatingAllSeries = false;
    chart.redraw();
    this.setState({ allSeriesVisible: visible });
  };

  private getOptions(): Highcharts.Options {
    const {
      categories,
      labelWidth = 220,
      language = "th",
      series,
      valueSuffix = "",
    } = this.props;
    const t = getDictionary(language).charts;
    const xAxisTitle = this.props.xAxisTitle ?? t.tonUnit;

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
        name: formatMaterialLabelMarkup(item.name),
        type: "bar",
        events: {
          show: this.syncAllSeriesVisible,
          hide: this.syncAllSeriesVisible,
        },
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
              `<span style="color:${point.color}">●</span> ${point.series.name}: <b>${StackedBarChart.formatValue(point.y ?? 0)}${valueSuffix}</b>`,
          );

          return [
            `<b>${this.x}</b>`,
            ...lines,
            `${t.total} <b>${StackedBarChart.formatValue(total)}${valueSuffix}</b>`,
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
            return StackedBarChart.formatValue(this.total ?? 0);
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
    if (!this.state.allSeriesVisible) {
      this.setState({ allSeriesVisible: true });
    }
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
      const t = getDictionary(this.props.language ?? "th").charts;

      return (
        <div className="grid min-h-[240px] place-items-center rounded-xl border border-dashed border-separator text-sm font-semibold text-muted">
          {t.noData}
        </div>
      );
    }

    const t = getDictionary(this.props.language ?? "th").charts;

    return (
      <>
        <div ref={this.containerRef} className="min-w-0" />
        {this.props.series.length > 1 ? (
          <div className="flex justify-center pt-2">
            <Button.Native
              className="rounded-md border border-separator bg-surface px-3 py-1.5 text-xs font-semibold text-accent hover:border-accent hover:bg-accent-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
              type="button"
              onClick={this.toggleAllSeries}
            >
              {this.state.allSeriesVisible
                ? t.deselectAllStacks
                : t.selectAllStacks}
            </Button.Native>
          </div>
        ) : null}
      </>
    );
  }
}
