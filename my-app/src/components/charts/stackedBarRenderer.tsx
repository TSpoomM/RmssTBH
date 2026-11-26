"use client";

import type { StackedBarData } from "@/src/lib/chartData";
import type { LanguageMode } from "@/src/lib/navigation";

import { Component, createRef } from "react";
import Highcharts from "highcharts";

import { Button } from "@/src/components/ui/button";
import {
  ChartTypeSwitch,
  type ChartVariant,
} from "@/src/components/charts/typeSwitch";
import { highchartsChartColors } from "@/src/components/charts/column";
import {
  axisLabelStyle,
  axisTitleStyle,
  bandCrosshair,
  barEnds,
  categoryLabelStyle,
  chartFont,
  chartGrid,
  chartLegend,
  chartTooltip,
  dataLabelStyle,
} from "@/src/components/charts/theme";
import { getDictionary } from "@/src/i18n/dictionary";
import { formatMaterialLabelMarkup } from "@/src/core/domain/materialLabel";
import { sameValue } from "@/src/lib/sameProps";

export type StackedBarChartProps = StackedBarData & {
  /** Offer other ways to draw the chart; on by default. */
  chartTypes?: boolean;
  labelWidth?: number;
  language?: LanguageMode;
  valueSuffix?: string;
  xAxisTitle?: string;
};

type StackedVariant = Extract<
  ChartVariant,
  "stacked" | "percent" | "stackedColumn"
>;

// Parts of each total: lying stacks (long names), each part's share of its
// row (100%), or upright stacks.
const stackedVariants: StackedVariant[] = [
  "stacked",
  "percent",
  "stackedColumn",
];

export class StackedBarChartRenderer extends Component<
  StackedBarChartProps,
  { allSeriesVisible: boolean; variant: StackedVariant }
> {
  static formatValue(value: number) {
    return value.toLocaleString("th-TH", { maximumFractionDigits: 0 });
  }
  private chart?: Highcharts.Chart;
  private containerRef = createRef<HTMLDivElement>();
  private mounted = false;
  private updatingAllSeries = false;
  state = { allSeriesVisible: true, variant: "stacked" as StackedVariant };

  componentDidMount() {
    this.mounted = true;
    this.renderChart();
  }

  componentDidUpdate(
    previousProps: StackedBarChartProps,
    previousState: { variant: StackedVariant },
  ) {
    // By value: a parent may build the same lists again on each render.
    if (
      previousState.variant !== this.state.variant ||
      !sameValue(previousProps.categories, this.props.categories) ||
      !sameValue(previousProps.series, this.props.series) ||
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
    const { variant } = this.state;
    const upright = variant === "stackedColumn";
    const percent = variant === "percent";
    const type = upright ? "column" : "bar";

    return {
      accessibility: {
        enabled: false,
      },
      chart: {
        backgroundColor: "transparent",
        height: upright ? 480 : Math.max(360, categories.length * 44 + 140),
        marginLeft: upright ? undefined : labelWidth,
        spacing: [16, 48, 16, 12],
        style: {
          fontFamily: chartFont,
        },
        type,
      },
      colors: highchartsChartColors,
      credits: {
        enabled: false,
      },
      legend: {
        ...chartLegend,
        align: "center",
        enabled: series.length > 1,
      },
      plotOptions: {
        [type]: {
          borderColor: "var(--surface)",
          borderRadius: barEnds,
          borderWidth: 1,
          groupPadding: 0.1,
          maxPointWidth: upright ? 48 : 26,
          stacking: percent ? "percent" : "normal",
        },
        series: {
          animation: {
            duration: 450,
          },
          states: {
            inactive: {
              opacity: 0.35,
            },
          },
        },
      },
      series: series.map((item, index) => ({
        color: highchartsChartColors[index % highchartsChartColors.length],
        data: item.data,
        name: formatMaterialLabelMarkup(item.name),
        type,
        events: {
          show: this.syncAllSeriesVisible,
          hide: this.syncAllSeriesVisible,
        },
      })),
      title: {
        text: "",
      },
      tooltip: {
        ...chartTooltip,
        shared: true,
        formatter: function () {
          const points = (this.points ?? []).filter((point) => point.y);
          const total = points.reduce((sum, point) => sum + (point.y ?? 0), 0);
          const lines = points.map(
            (point) =>
              `<span style="color:${point.color}">●</span> ${point.series.name}: <b>${StackedBarChartRenderer.formatValue(point.y ?? 0)}${valueSuffix}</b>` +
              (percent ? ` (${(point.percentage ?? 0).toFixed(1)}%)` : ""),
          );

          return [
            `<span style="font-size:12px;color:var(--muted);font-weight:500">${this.x}</span>`,
            ...lines,
            `${t.total} <b>${StackedBarChartRenderer.formatValue(total)}${valueSuffix}</b>`,
          ].join("<br/>");
        },
      },
      xAxis: {
        categories,
        labels: {
          style: {
            ...categoryLabelStyle,
            fontSize: upright ? "12px" : "13px",
            textOverflow: "ellipsis",
            whiteSpace: "nowrap",
          },
        },
        crosshair: bandCrosshair,
        lineColor: "var(--chart-axis)",
        tickLength: 0,
      },
      yAxis: {
        allowDecimals: false,
        ...chartGrid,
        labels: {
          format: percent ? "{value}%" : undefined,
          style: axisLabelStyle,
        },
        max: percent ? 100 : undefined,
        maxPadding: 0.12,
        min: 0,
        reversedStacks: false,
        stackLabels: {
          // Every 100% stack totals the same, so its label says nothing.
          enabled: !percent,
          formatter: function () {
            return StackedBarChartRenderer.formatValue(this.total ?? 0);
          },
          style: dataLabelStyle,
        },
        title: {
          style: axisTitleStyle,
          text: percent ? t.shareLabel : xAxisTitle,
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
        <div className="grid min-h-[13.3333rem] place-items-center rounded-xl border border-dashed border-separator text-sm font-semibold text-muted">
          {t.noData}
        </div>
      );
    }

    const t = getDictionary(this.props.language ?? "th").charts;

    return (
      <>
        {this.props.chartTypes === false ? null : (
          <ChartTypeSwitch
            language={this.props.language}
            value={this.state.variant}
            variants={stackedVariants}
            onChange={(next) =>
              this.setState({ variant: next as StackedVariant })
            }
          />
        )}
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
