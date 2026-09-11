"use client";

import { Component } from "react";
import {
  ThemedRankedBarChart,
  type ThemedRankedBarChartDrilldownSeries,
} from "@/src/components/charts/rankedBarChart";
import {
  allFactoriesKey,
  FactoryFilterSelect,
  type FactoryFilterOption,
} from "@/src/components/dashboard/factorySelect";
import type { ProvinceMaterialVolumeModel } from "@/src/core/models/dashboard/provinceMaterialVolume.model";
import type { ProvinceSourceVolumeModel } from "@/src/core/models/dashboard/provinceVolume.model";

type ProvinceSourceVolumeChartProps = {
  data: ProvinceSourceVolumeModel[];
  materialVolumeByProvinceAndFactory: ProvinceMaterialVolumeModel[];
};

const provinceDrilldownId = (provinceName: string) =>
  `province:${provinceName}`;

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

  private getProvinceMaterialDrilldownSeries(): ThemedRankedBarChartDrilldownSeries[] {
    const totals = new Map<string, Map<string, number>>();

    this.props.materialVolumeByProvinceAndFactory
      .filter(
        (item) =>
          this.state.selectedFactoryCode === allFactoriesKey ||
          item.factoryCode === this.state.selectedFactoryCode,
      )
      .forEach((item) => {
        const materialTotals = totals.get(item.provinceName) ?? new Map();

        materialTotals.set(
          item.materialDescription,
          (materialTotals.get(item.materialDescription) ?? 0) +
            item.totalVolumeTon,
        );
        totals.set(item.provinceName, materialTotals);
      });

    return Array.from(totals, ([provinceName, materialTotals]) => ({
      id: provinceDrilldownId(provinceName),
      name: provinceName,
      items: Array.from(materialTotals, ([materialDescription, value]) => ({
        name: materialDescription,
        value,
      })),
    }));
  }

  render() {
    const factories = this.getFactories();
    const provinceTotals = this.getProvinceTotals();

    return (
      <div className="flex w-full min-w-0 flex-col gap-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-xl font-bold leading-tight text-foreground">
              แหล่งที่มาวัตถุดิบตามจังหวัด
            </h2>
            <p className="text-sm text-muted">
              รวมปริมาณรับซื้อจาก Province Name แยกตามโรงงาน (คลิกดูประเภทยาง)
            </p>
          </div>

          <FactoryFilterSelect
            factories={factories}
            selectedFactoryCode={this.state.selectedFactoryCode}
            onSelectionChange={this.handleFactoryChange}
          />
        </div>

        <ThemedRankedBarChart
          drilldownSeries={this.getProvinceMaterialDrilldownSeries()}
          height={390}
          items={provinceTotals.map((item) => ({
            drilldownId: provinceDrilldownId(item.provinceName),
            name: item.provinceName,
            value: item.totalVolumeTon,
          }))}
          labelWidth={180}
          maxItems={10}
          valueSuffix=" ตัน"
          xAxisTitle="ตัน"
        />
      </div>
    );
  }
}
