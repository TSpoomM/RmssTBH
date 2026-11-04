"use client";

import type { TrendPlotLine } from "@/src/lib/chartData";

import { Component } from "react";
import dynamic from "next/dynamic";

import { highchartsChartColors } from "@/src/components/charts/columnChart";

export { highchartsChartColors };

export type ThemedRankedBarChartItem = {
  name: string;
  value: number;
  color?: string;
};

export type ThemedRankedBarChartProps = {
  dataLabelsEnabled?: boolean;
  height?: number;
  items: ThemedRankedBarChartItem[];
  labelWidth?: number;
  maxItems?: number;
  maxValue?: number;
  plotLines?: TrendPlotLine[];
  /** Draw items in the given order instead of largest first. */
  keepOrder?: boolean;
  title?: string;
  valueSuffix?: string;
  xAxisTitle?: string;
};

const ThemedRankedBarChartRenderer = dynamic(
  () =>
    import("@/src/components/charts/rankedBarRenderer").then(
      (module) => module.ThemedRankedBarChartRenderer,
    ),
  {
    ssr: false,
  },
);

export class ThemedRankedBarChart extends Component<ThemedRankedBarChartProps> {
  render() {
    return <ThemedRankedBarChartRenderer {...this.props} />;
  }
}
