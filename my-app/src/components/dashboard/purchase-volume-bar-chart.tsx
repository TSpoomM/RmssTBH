"use client";

import { Component } from "react";
import { ThemedColumnChart } from "@/src/components/charts/themed-column-chart";
import {
  allFactoriesKey,
  FactoryFilterSelect,
} from "@/src/components/dashboard/factory-filter-select";
import type { PurchaseVolumeByFactoryModel } from "@/src/core/models/dashboard/purchase-volume-by-factory.model";

type PurchaseVolumeBarChartProps = {
  data: PurchaseVolumeByFactoryModel[];
};

type PurchaseVolumeBarChartState = {
  selectedFactoryCode: string;
};

export class PurchaseVolumeBarChart extends Component<
  PurchaseVolumeBarChartProps,
  PurchaseVolumeBarChartState
> {
  state: PurchaseVolumeBarChartState = {
    selectedFactoryCode: allFactoriesKey,
  };

  private handleFactoryChange = (factoryCode: string) => {
    this.setState({ selectedFactoryCode: factoryCode });
  };

  private getVisibleData() {
    const { selectedFactoryCode } = this.state;

    if (selectedFactoryCode === allFactoriesKey) {
      return this.props.data;
    }

    return this.props.data.filter(
      (item) => item.factoryCode === selectedFactoryCode,
    );
  }

  render() {
    const visibleData = this.getVisibleData();

    return (
      <div className="flex w-full min-w-0 flex-col gap-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-2xl font-bold text-foreground">
              ปริมาณรับซื้อ
            </h2>
            <p className="text-sm text-muted">หน่วย: ตัน</p>
          </div>

          <FactoryFilterSelect
            factories={this.props.data.map((item) => ({
              code: item.factoryCode,
              label: item.factoryLabel,
            }))}
            selectedFactoryCode={this.state.selectedFactoryCode}
            onSelectionChange={this.handleFactoryChange}
          />
        </div>

        <div className="min-w-0 overflow-x-auto">
          <div className="min-w-[860px]">
            <ThemedColumnChart
              categories={visibleData.map((item) => item.factoryLabel)}
              height={500}
              legendEnabled={false}
              series={[
                {
                  data: visibleData.map((item) => item.totalVolumeTon),
                  name: "ปริมาณรับซื้อ",
                },
              ]}
              valueSuffix=" ตัน"
              xAxisTitle="โรงงาน"
              yAxisTitle="ตัน"
            />
          </div>
        </div>
      </div>
    );
  }
}
