"use client";

import type { TrendPlotLine } from "@/src/lib/chartData";

import { Component } from "react";
import dynamic from "next/dynamic";

// A 10-colour categorical palette for chart series/slices, in earthy tones that
// sit with the site's green theme. Most charts here sort largest-first and
// color by index (see rankedBarRenderer, buildStackedBarData), so index 0 is a
// deep theme green — the biggest bar/slice/stack reads as green. Every other
// entry is a different hue family (no second green, one blue, one purple...),
// and light/dark shades alternate so neighbouring stacks never look alike.
//
// Each entry is a CSS custom property (defined per theme in globals.css)
// rather than a literal hex value, so charts stay legible after a dark-mode
// toggle: the browser resolves the var() at paint time, same as every other
// themed color in this app (see e.g. Tooltip's `borderColor="var(--accent)"`).
// Highcharts applies these as plain SVG fill/stroke values, so this works
// everywhere except where a color is resolved in JS (Highcharts.color(...));
// avoid that with this palette — see drcBreakdown.ts's use of point `opacity`
// instead of pre-blending a color for its faded pie slices.
export const highchartsChartColors = [
  "var(--chart-1)", // deep green (largest value)
  "var(--chart-2)", // mustard
  "var(--chart-3)", // blue
  "var(--chart-4)", // terracotta
  "var(--chart-5)", // sky blue
  "var(--chart-6)", // plum
  "var(--chart-7)", // sage
  "var(--chart-8)", // rose
  "var(--chart-9)", // brown
  "var(--chart-10)", // lavender
];

export type ThemedColumnChartSeries = {
  name: string;
  data: number[];
  color?: string;
};

export type ThemedColumnChartProps = {
  categories: string[];
  dataLabelsEnabled?: boolean;
  height?: number;
  legendEnabled?: boolean;
  maxValue?: number;
  minValue?: number;
  plotLines?: TrendPlotLine[];
  series: ThemedColumnChartSeries[];
  showStackLabels?: boolean;
  stackLabelMinValue?: number;
  stacked?: boolean;
  title?: string;
  valueSuffix?: string;
  xAxisTitle?: string;
  yAxisTitle?: string;
};

const ThemedColumnChartRenderer = dynamic(
  () =>
    import("@/src/components/charts/columnRenderer").then(
      (module) => module.ThemedColumnChartRenderer,
    ),
  {
    ssr: false,
  },
);

export class ThemedColumnChart extends Component<ThemedColumnChartProps> {
  render() {
    return <ThemedColumnChartRenderer {...this.props} />;
  }
}
