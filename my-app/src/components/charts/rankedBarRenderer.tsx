"use client";

import { Component, createRef } from "react";
import Highcharts from "highcharts";
// Column ranges: the dot plot's stems from the average to each dot.
import "highcharts/highcharts-more";

import {
  highchartsChartColors,
  type ThemedRankedBarChartRendererProps,
} from "@/src/components/charts/rankedBar";
import {
  axisLabelStyle,
  axisTitleStyle,
  bandCrosshair,
  barEnds,
  categoryLabelStyle,
  chartFont,
  chartGrid,
  chartTooltip,
  dataLabelStyle,
  singleSeriesColor,
} from "@/src/components/charts/theme";
import { decimalsForSuffix } from "@/src/lib/formatters";
import { formatMaterialLabelMarkup } from "@/src/core/domain/materialLabel";
import { sameProps } from "@/src/lib/sameProps";

const spacingLeft = 20;
const spacingRight = 42;

export class ThemedRankedBarChartRenderer extends Component<ThemedRankedBarChartRendererProps> {
  // Same data again (a parent re-rendered, or the server sent it back):
  // drawing it again would only replay the animation.
  shouldComponentUpdate(
    nextProps: Readonly<ThemedRankedBarChartRendererProps>,
    nextState: unknown,
  ) {
    return nextState !== this.state || !sameProps(this.props, nextProps);
  }

  private chart?: Highcharts.Chart;
  private containerRef = createRef<HTMLDivElement>();
  private mounted = false;

  private resizeObserver?: ResizeObserver;
  private renderedWidth = 0;

  componentDidMount() {
    this.mounted = true;
    this.renderChart();
    // The layout depends on the card's width, so a resized card is laid out
    // again (small changes are left to Highcharts' own reflow).
    if (typeof ResizeObserver !== "undefined" && this.containerRef.current) {
      this.resizeObserver = new ResizeObserver(() => {
        const width = this.containerRef.current?.clientWidth ?? 0;

        if (Math.abs(width - this.renderedWidth) > 40) this.renderChart();
      });
      this.resizeObserver.observe(this.containerRef.current);
    }
  }

  componentDidUpdate() {
    this.renderChart();
  }

  componentWillUnmount() {
    this.mounted = false;
    this.resizeObserver?.disconnect();
    this.destroyChart();
  }

  private getVisibleItems() {
    const { items, keepOrder, maxItems } = this.props;

    return (
      keepOrder
        ? [...items]
        : [...items].sort((first, second) => second.value - first.value)
    ).slice(0, maxItems);
  }

  private formatValue(value: number) {
    const digits = decimalsForSuffix(this.props.valueSuffix);

    return `${value.toLocaleString("th-TH", {
      maximumFractionDigits: digits,
      minimumFractionDigits: digits,
    })}${this.props.valueSuffix ?? ""}`;
  }

  /** Each item's share of the whole, in percent — only for `shares` charts. */
  private shareOf(value: number) {
    const total = this.props.items.reduce((sum, item) => sum + item.value, 0);

    return total > 0 ? (value / total) * 100 : 0;
  }

  /** A bar's value label: the amount, and its share when the bars are parts of a whole. */
  private formatLabel(value: number) {
    const amount = this.formatValue(value);

    return this.props.shares
      ? `${amount} · ${this.shareOf(value).toFixed(1)}%`
      : amount;
  }

  /**
   * Fits the chart to its card: the name column takes at most 40% of the
   * width (names wrap inside it rather than spilling out on the left), and
   * the value axis leaves room after the longest bar for its value label.
   */
  private getLayout(containerWidth: number) {
    const { dataLabelsEnabled = true, labelWidth = 220 } = this.props;
    const width = containerWidth || 800;
    const nameWidth = Math.max(
      120,
      Math.min(labelWidth, Math.round(width * 0.4)),
    );
    const plotWidth = Math.max(
      120,
      width - nameWidth - spacingRight - spacingLeft,
    );
    const longestValue = Math.max(
      0,
      ...this.getVisibleItems().map(
        (item) => this.formatLabel(item.value).length,
      ),
    );
    // About 7.5px a character at 13px bold, plus the label's offset and padding.
    const valueLabelWidth = dataLabelsEnabled ? longestValue * 7.5 + 26 : 0;
    const share = Math.min(0.6, valueLabelWidth / plotWidth);

    return {
      nameWidth,
      maxPadding: Math.max(0.08, share / (1 - share) + 0.04),
    };
  }

  /**
   * The value axis of a dot plot: the values and the reference line, with
   * room either side for the value labels, on whole numbers, never past 0
   * or the chart's own maximum.
   */
  private getDotScale(values: number[], reference?: number, ceiling?: number) {
    const all = reference === undefined ? values : [...values, reference];
    const low = Math.min(...all);
    const high = Math.max(...all);
    const pad = Math.max((high - low) * 0.35, 1);

    return {
      min: Math.max(0, Math.floor(low - pad)),
      max: Math.min(ceiling ?? Infinity, Math.ceil(high + pad)),
    };
  }

  private getOptions(containerWidth: number): Highcharts.Options {
    const {
      dataLabelsEnabled = true,
      height,
      plotLines = [],
      maxValue,
      title,
      valueSuffix = "",
      variant,
      xAxisTitle = "tons",
    } = this.props;
    const visibleItems = this.getVisibleItems();
    // Upright columns put the names under the bars, so their height does not
    // grow with the number of items.
    const upright = variant === "column";
    const dots = variant === "dot";
    const type = upright ? "column" : "bar";
    // A dot plot needs no zero baseline (position, not length, carries the
    // value), so its axis zooms to the values and the reference line, and
    // each dot hangs on a stem from that reference: right of it is above.
    const reference = plotLines[0]?.value;
    const dotScale = dots
      ? this.getDotScale(
          visibleItems.map((item) => item.value),
          reference,
          maxValue,
        )
      : undefined;
    const chartHeight = upright
      ? Math.min(Math.max(height ?? 420, 360), 520)
      : (height ?? Math.max(420, visibleItems.length * 48 + 120));
    const layout = this.getLayout(containerWidth);
    const nameWidth = upright ? undefined : layout.nameWidth;
    const maxPadding = upright ? 0.12 : layout.maxPadding;
    const formatLabel = (value: number) => this.formatLabel(value);
    const shares = this.props.shares ?? false;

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
        marginLeft: nameWidth,
        spacing: [24, upright ? 20 : spacingRight, 28, spacingLeft],
        style: {
          fontFamily: chartFont,
        },
        inverted: dots,
        type: dots ? "scatter" : type,
      },
      colors: highchartsChartColors,
      credits: {
        enabled: false,
      },
      legend: {
        enabled: false,
      },
      plotOptions: {
        [type]: {
          borderColor: "transparent",
          borderRadius: barEnds,
          // One hue for every bar: the ranking is read from length, and a
          // rainbow would suggest the bars are different kinds of thing.
          color: singleSeriesColor,
          colorByPoint: false,
          dataLabels: {
            align: upright ? "center" : "left",
            crop: false,
            enabled: dataLabelsEnabled,
            inside: false,
            overflow: "allow",
            padding: upright ? 4 : 8,
            style: {
              ...dataLabelStyle,
              fontSize: upright ? "12px" : "13px",
            },
            x: upright ? 0 : 6,
          },
          groupPadding: 0.08,
          maxPointWidth: upright ? 48 : 28,
          pointPadding: 0.04,
        },
        scatter: {
          color: singleSeriesColor,
          dataLabels: {
            crop: false,
            enabled: dataLabelsEnabled,
            overflow: "allow",
            style: { ...dataLabelStyle, fontSize: "13px" },
            verticalAlign: "middle",
          },
          findNearestPointBy: "x",
          marker: {
            lineColor: "var(--surface)",
            lineWidth: 2,
            radius: 7,
            symbol: "circle",
            states: { hover: { radiusPlus: 2 } },
          },
        },
        series: {
          animation: {
            duration: 650,
          },
          states: {
            inactive: {
              opacity: 0.45,
            },
          },
        },
      },
      series: [
        ...(dots && reference !== undefined
          ? [
              {
                type: "columnrange" as const,
                name: "",
                color: "var(--chart-axis)",
                borderWidth: 0,
                borderRadius: 0,
                pointWidth: 2,
                enableMouseTracking: false,
                dataLabels: { enabled: false },
                data: visibleItems.map((item, index) => ({
                  x: index,
                  low: Math.min(item.value, reference),
                  high: Math.max(item.value, reference),
                })),
              },
            ]
          : []),
        {
          data: visibleItems.map((item, index) => ({
            ...(item.color ? { color: item.color } : {}),
            name: formatMaterialLabelMarkup(item.name),
            x: index,
            y: item.value,
            custom: { share: this.shareOf(item.value) },
            // A dot's value sits on the side away from the reference, so it
            // never lands on the dot's own stem.
            ...(dots
              ? {
                  dataLabels: {
                    align:
                      reference !== undefined && item.value < reference
                        ? ("right" as const)
                        : ("left" as const),
                    x:
                      reference !== undefined && item.value < reference
                        ? -14
                        : 14,
                  },
                }
              : {}),
          })),
          dataLabels: {
            formatter: function (this: Highcharts.Point) {
              return formatLabel(this.y ?? 0);
            },
          },
          name: xAxisTitle,
          type: dots ? ("scatter" as const) : type,
        },
      ] as Highcharts.SeriesOptionsType[],
      title: {
        align: "left",
        style: {
          color: "var(--foreground)",
          fontSize: "18px",
          fontWeight: "700",
        },
        text: title ?? "",
      },
      tooltip: {
        ...chartTooltip,
        pointFormat:
          `<span style="color:{point.color}">●</span> {point.name}: <b>{point.y:,.${decimalsForSuffix(valueSuffix)}f}</b>` +
          (shares ? " ({point.custom.share:.1f}%)" : ""),
        valueSuffix,
      },
      xAxis: {
        type: "category",
        categories: visibleItems.map((item) =>
          formatMaterialLabelMarkup(item.name),
        ),
        labels: {
          reserveSpace: true,
          style: upright
            ? {
                ...categoryLabelStyle,
                fontSize: "12px",
                textOverflow: "ellipsis",
              }
            : {
                ...categoryLabelStyle,
                lineHeight: "17px",
                textOverflow: "ellipsis",
                // Wrapped within the name column, so a long name (with its
                // TNR / FSC marker) is never cut off at the card's edge.
                whiteSpace: "normal",
                width: layout.nameWidth - 16,
              },
        },
        crosshair: bandCrosshair,
        lineColor: "var(--chart-axis)",
        tickLength: 0,
        title: {
          text: undefined,
        },
      },
      yAxis: {
        allowDecimals: dots,
        endOnTick: !dots,
        startOnTick: !dots,
        ...chartGrid,
        labels: {
          style: axisLabelStyle,
        },
        maxPadding: dots ? 0 : maxPadding,
        minPadding: 0,
        max: dotScale ? dotScale.max : maxValue,
        min: dotScale ? dotScale.min : 0,
        plotLines: plotLines.map((line) => ({
          color: line.color,
          dashStyle: "ShortDash",
          label: {
            align: "right",
            rotation: 0,
            style: { color: line.color, fontSize: "12px", fontWeight: "600" },
            text: line.label,
            y: -6,
          },
          value: line.value,
          width: 1.5,
          zIndex: 3,
        })),
        title: {
          style: axisTitleStyle,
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

    this.renderedWidth = container.clientWidth;
    this.chart = Highcharts.chart(
      container,
      this.getOptions(container.clientWidth),
    );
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
