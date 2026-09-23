"use client";

import { Component } from "react";
import dynamic from "next/dynamic";
import type { TrendPlotLine } from "@/src/lib/chartData";

export type ThemedLineChartSeries = {
  name: string;
  data: (number | null)[];
  color?: string;
  dashed?: boolean;
};

export type ThemedLineChartProps = {
  categories: string[];
  height?: number;
  legendEnabled?: boolean;
  plotLines?: TrendPlotLine[];
  series: ThemedLineChartSeries[];
  valueDecimals?: number;
  valueSuffix?: string;
  xAxisTitle?: string;
  yAxisTitle?: string;
  yMax?: number;
  yMin?: number;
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
