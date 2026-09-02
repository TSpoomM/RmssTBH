"use client";

import { Component } from "react";
import dynamic from "next/dynamic";

export const highchartsChartColors = [
  "var(--accent)",
  "var(--success)",
  "var(--warning)",
  "var(--muted)",
  "#1f4b23",
  "#6fa55d",
  "#ca8328",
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
