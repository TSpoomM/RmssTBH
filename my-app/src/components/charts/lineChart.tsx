"use client";

import { Component } from "react";
import dynamic from "next/dynamic";

export type ThemedLineChartSeries = {
  name: string;
  data: number[];
  color?: string;
};

export type ThemedLineChartProps = {
  categories: string[];
  height?: number;
  legendEnabled?: boolean;
  series: ThemedLineChartSeries[];
  valueSuffix?: string;
  xAxisTitle?: string;
  yAxisTitle?: string;
};

const ThemedLineChartRenderer = dynamic(
  () =>
    import("@/src/components/charts/lineRenderer").then(
      (module) => module.ThemedLineChartRenderer,
    ),
  {
    ssr: false,
  },
);

export class ThemedLineChart extends Component<ThemedLineChartProps> {
  render() {
    return <ThemedLineChartRenderer {...this.props} />;
  }
}
