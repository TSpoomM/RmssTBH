"use client";

import { Component } from "react";
import { ThemedRankedBarChart } from "@/src/components/charts/themed-ranked-bar-chart";
import {
  allFactoriesKey,
  FactoryFilterSelect,
  type FactoryFilterOption,
} from "@/src/components/dashboard/factory-filter-select";
import type { ProvinceSourceVolumeModel } from "@/src/core/models/dashboard/province-source-volume.model";

type ProvinceSourceVolumeChartProps = {
  data: ProvinceSourceVolumeModel[];
};

type ProvinceSourceVolumeChartState = {
  selectedFactoryCode: string;
};

type ProvinceTotal = {
  provinceName: string;
  totalVolumeTon: number;
};

export class ProvinceSourceVolumeChart extends Component<
  ProvinceSourceVolumeChartProps,
  ProvinceSourceVolumeChartState
> {
  state: ProvinceSourceVolumeChartState = {
    selectedFactoryCode: allFactoriesKey,
  };

  private handleFactoryChange = (factoryCode: string) => {
    this.setState({ selectedFactoryCode: factoryCode });
  };

  private getFactories(): FactoryFilterOption[] {
    const factories = new Map<string, string>();

    this.props.data.forEach((item) => {
      factories.set(item.factoryCode, item.factoryLabel);
    });

    return Array.from(factories, ([code, label]) => ({ code, label }));
  }

  private getProvinceTotals(): ProvinceTotal[] {
    const totals = new Map<string, number>();

    this.props.data
      .filter(
        (item) =>
          this.state.selectedFactoryCode === allFactoriesKey ||
          item.factoryCode === this.state.selectedFactoryCode,
      )
      .forEach((item) => {
        totals.set(
          item.provinceName,
          (totals.get(item.provinceName) ?? 0) + item.totalVolumeTon,
        );
      });

    return Array.from(totals, ([provinceName, totalVolumeTon]) => ({
      provinceName,
      totalVolumeTon,
    })).sort((a, b) => b.totalVolumeTon - a.totalVolumeTon);
  }

  render() {
    const factories = this.getFactories();
    const provinceTotals = this.getProvinceTotals();

    return (
      <div className="flex w-full min-w-0 flex-col gap-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-2xl font-bold text-foreground">
              แหล่งที่มาวัตถุดิบตามจังหวัด
            </h2>
            <p className="text-sm text-muted">
              รวมปริมาณรับซื้อจาก Province Name แยกตามโรงงาน
            </p>
          </div>

          <FactoryFilterSelect
            factories={factories}
            selectedFactoryCode={this.state.selectedFactoryCode}
            onSelectionChange={this.handleFactoryChange}
          />
        </div>

        <ThemedRankedBarChart
          height={680}
          items={provinceTotals.map((item) => ({
            name: item.provinceName,
            value: item.totalVolumeTon,
          }))}
          labelWidth={220}
          maxItems={14}
          valueSuffix=" ตัน"
          xAxisTitle="ตัน"
        />
      </div>
    );
  }
}
