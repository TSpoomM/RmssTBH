"use client";

import { Component } from "react";
import { ThemedRankedBarChart } from "@/src/components/charts/rankedBarChart";
import type { TopVendorModel } from "@/src/core/models/dashboard/topVendor.model";

type TopVendorsChartProps = {
  data: TopVendorModel[];
};

export class TopVendorsChart extends Component<TopVendorsChartProps> {
  render() {
    return (
      <div className="flex w-full min-w-0 flex-col gap-4">
        <div>
          <h2 className="text-xl font-bold leading-tight text-foreground">
            10 อันดับผู้ขายสูงสุด
          </h2>
          <p className="text-sm text-muted">
            เรียงตามปริมาณรับซื้อรวม หน่วย: ตัน
          </p>
        </div>

        <ThemedRankedBarChart
          height={390}
          items={this.props.data.map((item) => ({
            name: `${item.rank}. ${item.vendor}`,
            value: item.totalVolumeTon,
          }))}
          labelWidth={240}
          maxItems={10}
          valueSuffix=" ตัน"
          xAxisTitle="ตัน"
        />
      </div>
    );
  }
}
