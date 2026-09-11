"use client";

import { Component } from "react";
import {
  ThemedRankedBarChart,
  type ThemedRankedBarChartDrilldownSeries,
} from "@/src/components/charts/rankedBarChart";
import type { TopVendorModel } from "@/src/core/models/dashboard/topVendor.model";
import type { VendorMaterialVolumeModel } from "@/src/core/models/dashboard/vendorMaterialVolume.model";

type TopVendorsChartProps = {
  data: TopVendorModel[];
  materialVolumeByVendor: VendorMaterialVolumeModel[];
};

const vendorDrilldownId = (vendor: string) => `vendor:${vendor}`;

export class TopVendorsChart extends Component<TopVendorsChartProps> {
  private getDrilldownSeries(): ThemedRankedBarChartDrilldownSeries[] {
    const vendors = new Set(
      this.props.materialVolumeByVendor.map((item) => item.vendor),
    );

    return Array.from(vendors, (vendor) => ({
      id: vendorDrilldownId(vendor),
      name: vendor,
      items: this.props.materialVolumeByVendor
        .filter((item) => item.vendor === vendor)
        .map((item) => ({
          name: item.materialDescription,
          value: item.totalVolumeTon,
        })),
    }));
  }

  render() {
    return (
      <div className="flex w-full min-w-0 flex-col gap-4">
        <div>
          <h2 className="text-xl font-bold leading-tight text-foreground">
            10 อันดับผู้ขายสูงสุด
          </h2>
          <p className="text-sm text-muted">
            เรียงตามปริมาณรับซื้อรวม หน่วย: ตัน (คลิกดูประเภทยาง)
          </p>
        </div>

        <ThemedRankedBarChart
          drilldownSeries={this.getDrilldownSeries()}
          height={390}
          items={this.props.data.map((item) => ({
            drilldownId: vendorDrilldownId(item.vendor),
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
