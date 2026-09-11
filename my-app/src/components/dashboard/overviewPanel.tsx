"use client";

import { Component } from "react";
import { highchartsChartColors } from "@/src/components/charts/columnChart";
import {
  ThemedLineChart,
  type ThemedLineChartSeries,
} from "@/src/components/charts/lineChart";
import {
  ThemedPieChart,
  type ThemedPieChartDrilldownSeries,
  type ThemedPieChartSlice,
} from "@/src/components/charts/pieChart";
import {
  allFactoriesKey,
  FactoryFilterSelect,
  type FactoryFilterOption,
} from "@/src/components/dashboard/factorySelect";
import {
  allPeriodKey,
  PeriodFilterSelect,
  type PeriodFilterKey,
} from "@/src/components/dashboard/periodSelect";
import type { PurchaseVolumeByFactoryModel } from "@/src/core/models/dashboard/factoryVolume.model";
import type { MonthlyPurchaseVolumeModel } from "@/src/core/models/dashboard/monthlyVolume.model";
import type { TopVendorModel } from "@/src/core/models/dashboard/topVendor.model";
import type { TopVendorByFactoryModel } from "@/src/core/models/dashboard/topVendorByFactory.model";
import type { VendorMaterialVolumeModel } from "@/src/core/models/dashboard/vendorMaterialVolume.model";
import type { VendorMaterialVolumeByFactoryModel } from "@/src/core/models/dashboard/vendorMaterialVolumeByFactory.model";

type DashboardOverviewPanelProps = {
  materialVolumeByVendor: VendorMaterialVolumeModel[];
  materialVolumeByVendorAndFactory: VendorMaterialVolumeByFactoryModel[];
  monthlyVolume: MonthlyPurchaseVolumeModel[];
  topVendors: TopVendorModel[];
  topVendorsByFactory: TopVendorByFactoryModel[];
  volumeByFactory: PurchaseVolumeByFactoryModel[];
};

type DashboardOverviewPanelState = {
  selectedFactoryCode: string;
  selectedPeriod: PeriodFilterKey;
};

const periodMonthCount: Record<PeriodFilterKey, number | undefined> = {
  "3m": 3,
  "6m": 6,
  "12m": 12,
  all: undefined,
};

const topVendorPieLimit = 5;

const factoryDrilldownId = (factoryCode: string) => `factory:${factoryCode}`;
const vendorDrilldownId = (vendor: string) => `vendor:${vendor}`;
const vendorInFactoryDrilldownId = (factoryCode: string, vendor: string) =>
  `vendor-in-factory:${factoryCode}:${vendor}`;

export class DashboardOverviewPanel extends Component<
  DashboardOverviewPanelProps,
  DashboardOverviewPanelState
> {
  state: DashboardOverviewPanelState = {
    selectedFactoryCode: allFactoriesKey,
    selectedPeriod: allPeriodKey,
  };

  private handleFactoryChange = (factoryCode: string) => {
    this.setState({ selectedFactoryCode: factoryCode });
  };

  private handlePeriodChange = (period: PeriodFilterKey) => {
    this.setState({ selectedPeriod: period });
  };

  private getFactories(): FactoryFilterOption[] {
    const factories = new Map<string, string>();

    this.props.monthlyVolume.forEach((item) => {
      factories.set(item.factoryCode, item.factoryLabel);
    });

    return Array.from(factories, ([code, label]) => ({ code, label }));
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

  private getVisibleMonths() {
    const months = Array.from(
      new Set(this.props.monthlyVolume.map((item) => item.month)),
    ).sort();
    const monthCount = periodMonthCount[this.state.selectedPeriod];

    if (!monthCount) {
      return months;
    }

    return months.slice(-monthCount);
  }

  private getLineSeries(): ThemedLineChartSeries[] {
    const visibleFactories = this.getVisibleFactories();
    const months = this.getVisibleMonths();
    const valueByMonthAndFactory = new Map<string, number>();

    this.props.monthlyVolume.forEach((item) => {
      valueByMonthAndFactory.set(
        `${item.month}:${item.factoryCode}`,
        item.totalVolumeTon,
      );
    });

    return visibleFactories.map((factory, index) => ({
      color: highchartsChartColors[index % highchartsChartColors.length],
      data: months.map(
        (month) => valueByMonthAndFactory.get(`${month}:${factory.code}`) ?? 0,
      ),
      name: factory.label,
    }));
  }

  private getFactoryShareSlices(): ThemedPieChartSlice[] {
    return this.props.volumeByFactory.map((item) => ({
      drilldownId: factoryDrilldownId(item.factoryCode),
      name: item.factoryLabel,
      value: item.totalVolumeTon,
    }));
  }

  private getTopVendorShareSlices(): ThemedPieChartSlice[] {
    const sorted = [...this.props.topVendors].sort(
      (first, second) => second.totalVolumeTon - first.totalVolumeTon,
    );
    const top = sorted.slice(0, topVendorPieLimit);
    const rest = sorted.slice(topVendorPieLimit);
    const restTotal = rest.reduce((sum, item) => sum + item.totalVolumeTon, 0);
    const slices: ThemedPieChartSlice[] = top.map((item) => ({
      drilldownId: vendorDrilldownId(item.vendor),
      name: item.vendor,
      value: item.totalVolumeTon,
    }));

    if (restTotal > 0) {
      slices.push({ name: "ผู้ขายรายอื่น", value: restTotal });
    }

    return slices;
  }

  private getFactoryVendorDrilldownSeries(): ThemedPieChartDrilldownSeries[] {
    return this.props.volumeByFactory.map((factory) => ({
      id: factoryDrilldownId(factory.factoryCode),
      slices: this.props.topVendorsByFactory
        .filter((item) => item.factoryCode === factory.factoryCode)
        .map((item) => ({
          drilldownId: vendorInFactoryDrilldownId(
            factory.factoryCode,
            item.vendor,
          ),
          name: item.vendor,
          value: item.totalVolumeTon,
        })),
    }));
  }

  private getVendorMaterialByFactoryDrilldownSeries(): ThemedPieChartDrilldownSeries[] {
    const groups = new Map<string, VendorMaterialVolumeByFactoryModel[]>();

    this.props.materialVolumeByVendorAndFactory.forEach((item) => {
      const key = vendorInFactoryDrilldownId(item.factoryCode, item.vendor);
      const group = groups.get(key) ?? [];

      group.push(item);
      groups.set(key, group);
    });

    return Array.from(groups, ([id, items]) => ({
      id,
      slices: items.map((item) => ({
        name: item.materialDescription,
        value: item.totalVolumeTon,
      })),
    }));
  }

  private getVendorMaterialDrilldownSeries(): ThemedPieChartDrilldownSeries[] {
    const vendors = new Set(
      this.props.materialVolumeByVendor.map((item) => item.vendor),
    );

    return Array.from(vendors, (vendor) => ({
      id: vendorDrilldownId(vendor),
      slices: this.props.materialVolumeByVendor
        .filter((item) => item.vendor === vendor)
        .map((item) => ({
          name: item.materialDescription,
          value: item.totalVolumeTon,
        })),
    }));
  }

  render() {
    const factories = this.getFactories();
    const months = this.getVisibleMonths();
    const lineSeries = this.getLineSeries();

    return (
      <div className="flex w-full min-w-0 flex-col gap-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-xl font-bold leading-tight text-foreground">
              ภาพรวมการรับซื้อ
            </h2>
            <p className="text-sm text-muted">
              สรุปแนวโน้มและสัดส่วนข้อมูลรับซื้อทั้งหมด
            </p>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <PeriodFilterSelect
              selectedPeriod={this.state.selectedPeriod}
              onSelectionChange={this.handlePeriodChange}
            />
            <FactoryFilterSelect
              factories={factories}
              selectedFactoryCode={this.state.selectedFactoryCode}
              onSelectionChange={this.handleFactoryChange}
            />
          </div>
        </div>

        <div className="min-w-0">
          <ThemedLineChart
            categories={months}
            height={380}
            series={lineSeries}
            valueSuffix=" ตัน"
            xAxisTitle="เดือน"
            yAxisTitle="ตัน"
          />
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <ThemedPieChart
            drilldownSeries={[
              ...this.getFactoryVendorDrilldownSeries(),
              ...this.getVendorMaterialByFactoryDrilldownSeries(),
            ]}
            height={340}
            slices={this.getFactoryShareSlices()}
            title="สัดส่วนปริมาณตามโรงงาน (คลิกดู Top 5 ผู้ขาย > ประเภทยาง)"
            valueSuffix=" ตัน"
          />
          <ThemedPieChart
            drilldownSeries={this.getVendorMaterialDrilldownSeries()}
            height={340}
            slices={this.getTopVendorShareSlices()}
            title="ส่วนแบ่ง Top ผู้ขาย (คลิกดูประเภทยาง)"
            valueSuffix=" ตัน"
          />
        </div>
      </div>
    );
  }
}
