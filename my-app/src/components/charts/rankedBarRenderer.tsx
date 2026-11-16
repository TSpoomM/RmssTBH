"use client";

import { Component, createRef } from "react";
import Highcharts from "highcharts";

import {
  highchartsChartColors,
  type ThemedRankedBarChartRendererProps,
} from "@/src/components/charts/rankedBar";
import { decimalsForSuffix } from "@/src/lib/formatters";
import { formatMaterialLabelMarkup } from "@/src/core/domain/materialLabel";

const spacingLeft = 20;
const spacingRight = 42;

export class ThemedRankedBarChartRenderer extends Component<ThemedRankedBarChartRendererProps> {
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
        (item) => this.formatValue(item.value).length,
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
    const type = upright ? "column" : "bar";
    const chartHeight = upright
      ? Math.min(Math.max(height ?? 420, 360), 520)
      : (height ?? Math.max(420, visibleItems.length * 48 + 120));
    const layout = this.getLayout(containerWidth);
    const nameWidth = upright ? undefined : layout.nameWidth;
    const maxPadding = upright ? 0.12 : layout.maxPadding;
    const formatValue = (value: number) => this.formatValue(value);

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
          fontFamily: "var(--font-sans)",
        },
        type,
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
          borderRadius: 6,
          colorByPoint: true,
          dataLabels: {
            align: upright ? "center" : "left",
            crop: false,
            enabled: dataLabelsEnabled,
            inside: false,
            overflow: "allow",
            padding: upright ? 4 : 8,
            style: {
              color: "var(--foreground)",
              fontSize: upright ? "12px" : "13px",
              fontWeight: "700",
              textOutline: "none",
            },
            x: upright ? 0 : 10,
          },
          groupPadding: 0.08,
          maxPointWidth: upright ? 64 : 42,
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
            name: formatMaterialLabelMarkup(item.name),
            y: item.value,
          })),
          dataLabels: {
            formatter: function () {
              return formatValue(this.y ?? 0);
            },
          },
          name: xAxisTitle,
          type,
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
        pointFormat: `<span style="color:{point.color}">●</span> {point.name}: <b>{point.y:,.${decimalsForSuffix(valueSuffix)}f}</b>`,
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
          style: upright
            ? {
                color: "var(--foreground)",
                fontSize: "12px",
                fontWeight: "700",
                textOverflow: "ellipsis",
              }
            : {
                color: "var(--foreground)",
                fontSize: "14px",
                fontWeight: "700",
                lineHeight: "16px",
                textOverflow: "ellipsis",
                // Wrapped within the name column, so a long name (with its
                // TNR / FSC marker) is never cut off at the card's edge.
                whiteSpace: "normal",
                width: layout.nameWidth - 16,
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
        maxPadding,
        max: maxValue,
        min: 0,
        plotLines: plotLines.map((line) => ({
          color: line.color,
          dashStyle: "LongDash",
          label: {
            align: "right",
            rotation: 0,
            style: { color: line.color, fontSize: "12px", fontWeight: "700" },
            text: line.label,
            y: -6,
          },
          value: line.value,
          width: 1.5,
          zIndex: 3,
        })),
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
