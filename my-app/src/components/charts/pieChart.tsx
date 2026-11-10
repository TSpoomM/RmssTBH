"use client";

import type { LanguageMode } from "@/src/lib/navigation";

import { Component } from "react";
import dynamic from "next/dynamic";

export type ThemedPieChartSlice = {
  name: string;
  value: number;
  color?: string;
};

export type ThemedPieChartProps = {
  height?: number;
  innerSizePercent?: number;
  language?: LanguageMode;
  legendEnabled?: boolean;
  /** Fires with the clicked slice's index; makes the slices clickable. */
  onSliceClick?: (index: number) => void;
  /** Pulls this slice out of the ring. */
  selectedIndex?: number;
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
