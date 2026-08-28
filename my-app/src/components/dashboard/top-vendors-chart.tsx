"use client";

import { Component } from "react";
import { ThemedRankedBarChart } from "@/src/components/charts/themed-ranked-bar-chart";
import type { TopVendorModel } from "@/src/core/models/dashboard/top-vendor.model";

type TopVendorsChartProps = {
  data: TopVendorModel[];
};

export class TopVendorsChart extends Component<TopVendorsChartProps> {
  render() {
    return (
      <div className="flex w-full min-w-0 flex-col gap-6">
        <div>
          <h2 className="text-2xl font-bold text-foreground">
            10 อันดับผู้ขายสูงสุด
          </h2>
          <p className="text-sm text-muted">
            เรียงตามปริมาณรับซื้อรวม หน่วย: ตัน
          </p>
        </div>

        <ThemedRankedBarChart
          height={620}
          items={this.props.data.map((item) => ({
            name: `${item.rank}. ${item.vendor}`,
            value: item.totalVolumeTon,
          }))}
          labelWidth={320}
          maxItems={10}
          valueSuffix=" ตัน"
          xAxisTitle="ตัน"
        />
      </div>
    );
  }
}
