"use client";

import { Component } from "react";
import dynamic from "next/dynamic";
import { highchartsChartColors } from "@/src/components/charts/columnChart";

export { highchartsChartColors };

export type ThemedRankedBarChartItem = {
  name: string;
  value: number;
  color?: string;
  drilldownId?: string;
};

export type ThemedRankedBarChartDrilldownSeries = {
  id: string;
  name?: string;
  items: ThemedRankedBarChartItem[];
};

export type ThemedRankedBarChartProps = {
  drilldownSeries?: ThemedRankedBarChartDrilldownSeries[];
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
