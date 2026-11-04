"use client";

import { Component } from "react";

import { timeline } from "./fixtures";

import { ThemedColumnChart } from "@/src/components/charts/columnChart";
import { ThemedRankedBarChart } from "@/src/components/charts/rankedBarChart";
import { Card } from "@/src/components/ui/card";

export class ChartSections extends Component<{ raceIndex: number }> {
  render() {
    const { raceIndex } = this.props;

    const current = timeline[raceIndex];

    return (
      <>
        <Card
          bordered
          borderColor="accent"
          className="lg:col-span-2"
          contentAlign="stretch"
          description="Highcharts preview with app theme colors and vertical columns."
          title="Highcharts"
          variant="secondary"
        >
          <ThemedColumnChart
            categories={["Apples", "Oranges", "Pears", "Bananas", "Grapes"]}
            legendEnabled={false}
            series={[{ name: "Sales", data: [5, 3, 4, 7, 2] }]}
            title="Sales by Product"
            valueSuffix=" units"
            xAxisTitle="Product"
            yAxisTitle="Units sold"
          />
        </Card>
        <Card
          bordered
          borderColor="separator"
          className="lg:col-span-2"
          contentAlign="stretch"
          description="Stacked column preview using the same chart theme treatment."
          title="Stacked Column"
          variant="secondary"
        >
          <ThemedColumnChart
            showStackLabels
            stacked
            categories={["Q1", "Q2", "Q3", "Q4"]}
            height={500}
            series={[
              {
                name: "Product A",
                data: [3, 2, 1, 3],
                color: "var(--accent)",
              },
              {
                name: "Product B",
                data: [2, 3, 5, 1],
                color: "var(--success)",
              },
              {
                name: "Product C",
                data: [1, 1, 2, 2],
                color: "var(--warning)",
              },
            ]}
            title="Quarterly Sales Mix"
            valueSuffix=" units"
            xAxisTitle="Quarter"
            yAxisTitle="Units sold"
          />
        </Card>
        <Card
          bordered
          borderColor="accent"
          className="lg:col-span-2"
          contentAlign="stretch"
          description="Ranked bar preview with animated data changes."
          title={`Bar Race ${current.year}`}
          variant="secondary"
        >
          <ThemedRankedBarChart
            height={440}
            items={current.data.map(([name, value]) => ({
              name: String(name),
              value: Number(value),
            }))}
            valueSuffix=" units"
          />
        </Card>
      </>
    );
  }
}
