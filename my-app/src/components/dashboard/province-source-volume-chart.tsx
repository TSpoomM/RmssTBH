"use client";

import { Component } from "react";
import {
  allFactoriesKey,
  FactoryFilterSelect,
  type FactoryFilterOption,
} from "@/src/components/dashboard/factory-filter-select";
import type { ProvinceSourceVolumeModel } from "@/src/core/models/dashboard/province-source-volume.model";
import { decimalFormatter } from "@/src/lib/formatters";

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
    const maxValue = Math.max(
      ...provinceTotals.map((item) => item.totalVolumeTon),
      0,
    );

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

        <div className="flex max-h-[560px] min-w-0 flex-col gap-3 overflow-y-auto pr-1">
          {provinceTotals.map((item) => {
            const width = maxValue
              ? Math.max((item.totalVolumeTon / maxValue) * 100, 3)
              : 0;

            return (
              <div
                key={item.provinceName}
                className="grid min-w-0 grid-cols-[minmax(6rem,12rem)_1fr] items-center gap-3 sm:grid-cols-[minmax(8rem,14rem)_1fr]"
              >
                <span className="min-w-0 truncate text-sm font-semibold text-foreground sm:text-base">
                  {item.provinceName}
                </span>
                <div className="flex min-w-0 items-center gap-3">
                  <div className="h-8 min-w-0 flex-1 rounded-sm bg-surface-tertiary">
                    <div
                      aria-label={`${item.provinceName}: ${decimalFormatter.format(
                        item.totalVolumeTon,
                      )} ตัน`}
                      className="h-full rounded-sm bg-[#6fa55d]"
                      role="img"
                      style={{ width: `${width}%` }}
                    />
                  </div>
                  <span className="w-24 shrink-0 text-right text-sm font-semibold tabular-nums text-foreground">
                    {decimalFormatter.format(item.totalVolumeTon)}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  }
}
