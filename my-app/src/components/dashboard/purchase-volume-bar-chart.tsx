"use client";

import { Component } from "react";
import clsx from "clsx";
import {
  allFactoriesKey,
  FactoryFilterSelect,
} from "@/src/components/dashboard/factory-filter-select";
import type { PurchaseVolumeByFactoryModel } from "@/src/core/models/dashboard/purchase-volume-by-factory.model";
import { decimalFormatter } from "@/src/lib/formatters";

type PurchaseVolumeBarChartProps = {
  data: PurchaseVolumeByFactoryModel[];
};

type PurchaseVolumeBarChartState = {
  selectedFactoryCode: string;
};

const chartTicks = 5;
const chartHeight = 320;
const barColors = [
  "bg-[#1f4b23]",
  "bg-[#6fa55d]",
  "bg-[#accd9f]",
  "bg-[#ca8328]",
  "bg-[#0a5f34]",
  "bg-[#b86b00]",
];

export class PurchaseVolumeBarChart extends Component<
  PurchaseVolumeBarChartProps,
  PurchaseVolumeBarChartState
> {
  state: PurchaseVolumeBarChartState = {
    selectedFactoryCode: allFactoriesKey,
  };

  private handleFactoryChange = (factoryCode: string) => {
    this.setState({ selectedFactoryCode: factoryCode });
    console.log("second code", this.state.selectedFactoryCode);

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
    const maxValue = Math.max(
      ...this.props.data.map((item) => item.totalVolumeTon),
      0,
    );
    const axisMax = Math.ceil(maxValue / 1000) * 1000 || 1000;
    const ticks = Array.from({ length: chartTicks + 1 }, (_, index) =>
      Math.round((axisMax / chartTicks) * (chartTicks - index)),
    );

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

        <div className="min-w-0 overflow-x-auto pb-2">
          <div className="grid min-w-[680px] grid-cols-[72px_1fr] grid-rows-[320px_auto] gap-x-4">
            <div className="relative row-start-1 flex flex-col justify-between border-r border-[#8b8f86] pr-3 text-right text-xs text-muted">
              {ticks.map((tick) => (
                <span key={tick} className="leading-none">
                  {decimalFormatter.format(tick)}
                </span>
              ))}
              <span className="absolute left-0 top-1/2 -translate-x-6 -translate-y-1/2 -rotate-90 text-xs font-semibold text-muted">
                ตัน
              </span>
            </div>

            <div className="relative row-start-1 flex items-end gap-10 border-b border-[#8b8f86] px-6">
              <div className="absolute inset-x-0 inset-y-0 flex flex-col justify-between">
                {ticks.map((tick) => (
                  <span key={tick} className="border-t border-separator/80" />
                ))}
              </div>

              {visibleData.map((item, index) => {
                const height = Math.max(
                  (item.totalVolumeTon / axisMax) * chartHeight,
                  item.totalVolumeTon > 0 ? 10 : 0,
                );

                return (
                  <div
                    key={item.factoryCode}
                    className="relative z-10 flex min-w-28 flex-1 flex-col items-center justify-end gap-3"
                  >
                    <span className="text-sm font-medium tabular-nums text-foreground">
                      {decimalFormatter.format(item.totalVolumeTon)}
                    </span>
                    <div
                      aria-label={`${item.factoryLabel}: ${decimalFormatter.format(
                        item.totalVolumeTon,
                      )} ตัน`}
                      className={clsx(
                        "w-16 rounded-t-sm transition-all",
                        barColors[index % barColors.length],
                      )}
                      role="img"
                      style={{ height }}
                    />
                  </div>
                );
              })}
            </div>

            <div className="col-start-2 row-start-2 flex gap-10 px-6 pt-3">
              {visibleData.map((item) => (
                <span
                  key={item.factoryCode}
                  className="min-w-28 flex-1 text-center text-sm font-medium text-foreground"
                >
                  {item.factoryLabel}
                </span>
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  }
}
