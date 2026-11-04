"use client";

import type { TrendPlotLine } from "@/src/lib/chartData";
import type { LanguageMode } from "@/src/lib/navigation";

import { Component } from "react";
import dynamic from "next/dynamic";

export type ThemedLineChartSeries = {
  name: string;
  data: (number | null)[];
  color?: string;
  dashed?: boolean;
};

export type ThemedLineChartProps = {
  categories: string[];
  dataLabelsEnabled?: boolean;
  height?: number;
  language?: LanguageMode;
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
