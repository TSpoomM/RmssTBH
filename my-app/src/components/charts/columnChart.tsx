"use client";

import { Component } from "react";
import dynamic from "next/dynamic";

// A 10-colour categorical palette for chart series/slices, in earthy tones that
// sit with the site's green theme. Most charts here sort largest-first and
// color by index (see rankedBarRenderer, buildStackedBarData), so index 0 is a
// deep theme green — the biggest bar/slice/stack reads as green. Every other
// entry is a different hue family (no second green, one blue, one purple...),
// and light/dark shades alternate so neighbouring stacks never look alike.
export const highchartsChartColors = [
  "#1f6b4a", // deep green (largest value)
  "#e0a526", // mustard
  "#1e3a8a", // navy
  "#d9642b", // terracotta
  "#4fb3d9", // sky blue
  "#8b3a62", // plum
  "#a3b18a", // sage
  "#e4577a", // rose
  "#7c5a3a", // brown
  "#8b7fd6", // lavender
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
