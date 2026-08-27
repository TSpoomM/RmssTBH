"use client";

import { Component } from "react";
import clsx from "clsx";
import {
  allFactoriesKey,
  FactoryFilterSelect,
  type FactoryFilterOption,
} from "@/src/components/dashboard/factory-filter-select";
import type { MonthlyPurchaseVolumeModel } from "@/src/core/models/dashboard/monthly-purchase-volume.model";
import { decimalFormatter } from "@/src/lib/formatters";

type MonthlyPurchaseTrendChartProps = {
  data: MonthlyPurchaseVolumeModel[];
};

type MonthlyPurchaseTrendChartState = {
  selectedFactoryCode: string;
};

const chartTicks = 6;
const chartHeight = 380;
const barColors = [
  "bg-[#1f4b23]",
  "bg-[#6fa55d]",
  "bg-[#accd9f]",
  "bg-[#ca8328]",
  "bg-[#0a5f34]",
  "bg-[#b86b00]",
];

export class MonthlyPurchaseTrendChart extends Component<
  MonthlyPurchaseTrendChartProps,
  MonthlyPurchaseTrendChartState
> {
  state: MonthlyPurchaseTrendChartState = {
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

  private getMonths() {
    return Array.from(new Set(this.props.data.map((item) => item.month))).sort();
  }

  private getVisibleFactories() {
    const factories = this.getFactories();

    if (this.state.selectedFactoryCode === allFactoriesKey) {
      return factories;
    }

    return factories.filter(
      (factory) => factory.code === this.state.selectedFactoryCode,
    );
  }

  render() {
    const months = this.getMonths();
    const factories = this.getFactories();
    const visibleFactories = this.getVisibleFactories();
    const visibleFactoryCodes = new Set(
      visibleFactories.map((factory) => factory.code),
    );
    const valueByMonthAndFactory = new Map<string, number>();

    this.props.data.forEach((item) => {
      valueByMonthAndFactory.set(
        `${item.month}:${item.factoryCode}`,
        item.totalVolumeTon,
      );
    });

    const monthlyTotals = months.map((month) =>
      visibleFactories.reduce(
        (sum, factory) =>
          sum + (valueByMonthAndFactory.get(`${month}:${factory.code}`) ?? 0),
        0,
      ),
    );
    const maxValue = Math.max(...monthlyTotals, 0);
    const axisMax = Math.ceil(maxValue / 1000) * 1000 || 1000;
    const ticks = Array.from({ length: chartTicks + 1 }, (_, index) =>
      Math.round((axisMax / chartTicks) * (chartTicks - index)),
    );

    return (
      <div className="flex w-full min-w-0 flex-col gap-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-2xl font-bold text-foreground">
              แนวโน้มการรับซื้อ
            </h2>
            <p className="text-sm text-muted">ยอดสะสมรายเดือน แยกตามโรงงาน</p>
          </div>

          <FactoryFilterSelect
            factories={factories}
            selectedFactoryCode={this.state.selectedFactoryCode}
            onSelectionChange={this.handleFactoryChange}
          />
        </div>

        <div className="min-w-0 overflow-x-auto pb-2">
          <div className="grid min-w-[760px] grid-cols-[72px_1fr] grid-rows-[380px_auto] gap-x-4">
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

            <div className="relative row-start-1 flex items-end gap-8 border-b border-[#8b8f86] px-6">
              <div className="absolute inset-x-0 inset-y-0 flex flex-col justify-between">
                {ticks.map((tick) => (
                  <span key={tick} className="border-t border-separator/80" />
                ))}
              </div>

              {months.map((month) => {
                const total = visibleFactories.reduce(
                  (sum, factory) =>
                    sum +
                    (valueByMonthAndFactory.get(`${month}:${factory.code}`) ??
                      0),
                  0,
                );
                const barHeight = Math.max(
                  (total / axisMax) * chartHeight,
                  total ? 10 : 0,
                );

                return (
                  <div
                    key={month}
                    className="relative z-10 flex min-w-24 flex-1 flex-col items-center justify-end gap-2"
                  >
                    <span className="text-sm font-medium tabular-nums text-foreground">
                      {total ? decimalFormatter.format(total) : ""}
                    </span>
                    <div
                      className="flex w-16 flex-col-reverse overflow-hidden"
                      style={{ height: barHeight }}
                    >
                      {visibleFactories.map((factory, index) => {
                        const value =
                          valueByMonthAndFactory.get(`${month}:${factory.code}`) ??
                          0;
                        const height = total ? (value / total) * 100 : 0;

                        return (
                          <span
                            key={factory.code}
                            aria-label={`${month} ${factory.label}: ${decimalFormatter.format(
                              value,
                            )} ตัน`}
                            className={clsx(
                              "w-full transition-all",
                              barColors[index % barColors.length],
                            )}
                            role="img"
                            style={{ height: `${height}%` }}
                            title={`${month} ${factory.label}: ${decimalFormatter.format(
                              value,
                            )} ตัน`}
                          />
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="col-start-2 row-start-2 flex gap-8 px-6 pt-3">
              {months.map((month) => (
                <span
                  key={month}
                  className="min-w-24 flex-1 text-center text-sm font-medium text-foreground"
                >
                  {month}
                </span>
              ))}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2">
          {factories
            .filter((factory) => visibleFactoryCodes.has(factory.code))
            .map((factory, index) => (
              <span
                key={factory.code}
                className="inline-flex items-center gap-2 text-sm text-foreground"
              >
                <span
                  className={clsx(
                    "size-3",
                    barColors[index % barColors.length],
                  )}
                />
                {factory.label}
              </span>
            ))}
        </div>
      </div>
    );
  }
}
