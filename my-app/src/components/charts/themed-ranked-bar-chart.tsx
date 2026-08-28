"use client";

import { Component } from "react";
import dynamic from "next/dynamic";
import { highchartsChartColors } from "@/src/components/charts/themed-column-chart";

export { highchartsChartColors };

export type ThemedRankedBarChartItem = {
  name: string;
  value: number;
  color?: string;
};

export type ThemedRankedBarChartProps = {
  height?: number;
  items: ThemedRankedBarChartItem[];
  labelWidth?: number;
  maxItems?: number;
  maxValue?: number;
  title?: string;
  valueSuffix?: string;
  xAxisTitle?: string;
};

const ThemedRankedBarChartRenderer = dynamic(
  () =>
    import("@/src/components/charts/themed-ranked-bar-chart-renderer").then(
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
