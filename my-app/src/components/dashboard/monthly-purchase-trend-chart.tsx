"use client";

import { Component } from "react";
import {
  highchartsChartColors,
  ThemedColumnChart,
  type ThemedColumnChartSeries,
} from "@/src/components/charts/themed-column-chart";
import {
  allFactoriesKey,
  FactoryFilterSelect,
  type FactoryFilterOption,
} from "@/src/components/dashboard/factory-filter-select";
import type { MonthlyPurchaseVolumeModel } from "@/src/core/models/dashboard/monthly-purchase-volume.model";

type MonthlyPurchaseTrendChartProps = {
  data: MonthlyPurchaseVolumeModel[];
};

type MonthlyPurchaseTrendChartState = {
  selectedFactoryCode: string;
};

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
    return Array.from(
      new Set(this.props.data.map((item) => item.month)),
    ).sort();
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
    const valueByMonthAndFactory = new Map<string, number>();

    this.props.data.forEach((item) => {
      valueByMonthAndFactory.set(
        `${item.month}:${item.factoryCode}`,
        item.totalVolumeTon,
      );
    });

    const series: ThemedColumnChartSeries[] = visibleFactories.map(
      (factory, index) => ({
        color: highchartsChartColors[index % highchartsChartColors.length],
        data: months.map(
          (month) =>
            valueByMonthAndFactory.get(`${month}:${factory.code}`) ?? 0,
        ),
        name: factory.label,
      }),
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

        <div className="min-w-0 overflow-x-auto">
          <div className="min-w-[1080px]">
            <ThemedColumnChart
              categories={months}
              height={560}
              series={series}
              showStackLabels
              stackLabelMinValue={1500}
              stacked={visibleFactories.length > 1}
              valueSuffix=" ตัน"
              xAxisTitle="เดือน"
              yAxisTitle="ตัน"
            />
          </div>
        </div>
      </div>
    );
  }
}
