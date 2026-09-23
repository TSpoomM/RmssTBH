"use client";

import { Component } from "react";
import dynamic from "next/dynamic";

// A cool-toned, hue-alternating categorical palette for chart series/slices
// (separate from the site's green theme, which made adjacent series hard to
// tell apart). Most charts here sort largest-first and color by index (see
// rankedBarRenderer, buildStackedBarData), so index 0 is green — the biggest
// bar/slice/stack reads as green instead of blue. No other entry is green or
// teal, so that "biggest value" signal stays unambiguous. The rest alternate
// hue family (blue, violet, sky, purple, indigo, cyan, fuchsia, slate,
// periwinkle) so items next to each other in a pie or stacked bar stay
// visually distinct even as the palette repeats.
export const highchartsChartColors = [
  "#059669", // green (largest value)
  "#2563eb", // blue
  "#7c3aed", // violet
  "#0284c7", // sky
  "#9333ea", // purple
  "#4f46e5", // indigo
  "#0891b2", // cyan
  "#a21caf", // fuchsia
  "#475569", // slate
  "#6366f1", // periwinkle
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
