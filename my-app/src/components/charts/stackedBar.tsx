"use client";

import type { StackedBarChartProps } from "@/src/components/charts/stackedBarRenderer";

import { Component } from "react";
import dynamic from "next/dynamic";

// Highcharts loads with the first stacked chart on a page, not with every
// page, as the other charts do (see column.tsx).
const StackedBarChartRenderer = dynamic<StackedBarChartProps>(
  () =>
    import("@/src/components/charts/stackedBarRenderer").then(
      (module) => module.StackedBarChartRenderer,
    ),
  { ssr: false },
);

/** Bars stacked by part, as totals, shares or side by side. */
export class StackedBarChart extends Component<StackedBarChartProps> {
  render() {
    return <StackedBarChartRenderer {...this.props} />;
  }
}
