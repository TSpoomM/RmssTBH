"use client";

import { Component } from "react";
import dynamic from "next/dynamic";

export type ThemedPieChartSlice = {
  name: string;
  value: number;
  color?: string;
  drilldownId?: string;
};

export type ThemedPieChartDrilldownSeries = {
  id: string;
  slices: ThemedPieChartSlice[];
};

export type ThemedPieChartProps = {
  drilldownSeries?: ThemedPieChartDrilldownSeries[];
  height?: number;
  innerSizePercent?: number;
  legendEnabled?: boolean;
  slices: ThemedPieChartSlice[];
  title?: string;
  valueSuffix?: string;
};

const ThemedPieChartRenderer = dynamic(
  () =>
    import("@/src/components/charts/pieRenderer").then(
      (module) => module.ThemedPieChartRenderer,
    ),
  {
    ssr: false,
  },
);

export class ThemedPieChart extends Component<ThemedPieChartProps> {
  render() {
    return <ThemedPieChartRenderer {...this.props} />;
  }
}
