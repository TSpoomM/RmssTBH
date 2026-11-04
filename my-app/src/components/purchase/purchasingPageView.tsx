"use client";

import type { PurchasingSummaryService } from "@/src/core/services/summary/purchasing.service";
import type { AreaMode } from "@/src/lib/dashboardMode";
import type { LanguageMode } from "@/src/lib/navigation";

import { Component } from "react";

import { ThemedPieChart } from "@/src/components/charts/pieChart";
import { ThemedRankedBarChart } from "@/src/components/charts/rankedBarChart";
import { MaterialSourceVolumeChart } from "@/src/components/purchase/provinceVolumeChart";
import { PurchasingStats } from "@/src/components/purchase/purchasingStats";
import { TrendChartCard } from "@/src/components/dashboard/trendChartCard";
import { KpiRow, KpiTile } from "@/src/components/layout/kpiTile";
import { PageHeader } from "@/src/components/layout/pageHeader";
import { Panel, PanelHeader } from "@/src/components/layout/panel";
import { getDictionary } from "@/src/i18n/dictionary";
import {
  collectMonths,
  overallSeriesId,
  pivotMonthlySeries,
} from "@/src/lib/chartData";

type Props = {
  language: LanguageMode;
  mode: AreaMode;
  params: Record<string, string | string[] | undefined>;
  summaryStats: Awaited<
    ReturnType<PurchasingSummaryService["getSummaryStats"]>
  >;
  monthlyVolume: Awaited<
    ReturnType<PurchasingSummaryService["getMonthlyPurchaseVolume"]>
  >;
  monthlyVolumeByMaterial: Awaited<
    ReturnType<PurchasingSummaryService["getMonthlyPurchaseVolumeByMaterial"]>
  >;
  volumeByFactory: Awaited<
    ReturnType<PurchasingSummaryService["getPurchaseVolumeByFactory"]>
  >;
  volumeByMaterial: Awaited<
    ReturnType<PurchasingSummaryService["getVolumeByMaterial"]>
  >;
  materialVolumeByProvince: Awaited<
    ReturnType<
      PurchasingSummaryService["getMaterialVolumeByProvinceAndFactory"]
    >
  >;
  materialVolumeByDistrict: Awaited<
    ReturnType<PurchasingSummaryService["getMaterialVolumeByAreaAndFactory"]>
  >;
  materialVolumeBySubdistrict: Awaited<
    ReturnType<PurchasingSummaryService["getMaterialVolumeByAreaAndFactory"]>
  >;
};

export class PurchasingPageView extends Component<Props> {
  render() {
    const {
      language,
      mode,
      params,
      summaryStats,
      monthlyVolume,
      monthlyVolumeByMaterial,
      volumeByFactory,
      volumeByMaterial,
      materialVolumeByProvince,
      materialVolumeByDistrict,
      materialVolumeBySubdistrict,
    } = this.props;
    const dictionary = getDictionary(language);
    const t = dictionary.pages.purchasing;
    const months = collectMonths(monthlyVolume);
    const factorySeries = pivotMonthlySeries(
      monthlyVolume,
      months,
      (row) => row.factoryCode,
      (row) => row.factoryLabel,
      (row) => row.totalVolumeTon,
    );
    const materialSeries = pivotMonthlySeries(
      monthlyVolumeByMaterial,
      months,
      (row) => row.materialDescription,
      (row) => row.materialDescription,
      (row) => row.totalVolumeTon,
    );
    const totalSeries = {
      id: overallSeriesId,
      name: t.trendTotalSeriesName,
      data: months.map((month) =>
        monthlyVolume
          .filter((row) => row.month === month)
          .reduce((sum, row) => sum + row.totalVolumeTon, 0),
      ),
    };
    const excludingThungsong = monthlyVolume.filter(
      (row) => row.factoryCode !== "H1",
    );
    const excludingThungsongSeries = {
      id: "__excluding_thungsong__",
      name: t.trendExcludingThungsong,
      data: months.map((month) => {
        const rows = excludingThungsong.filter((row) => row.month === month);

        return rows.length
          ? rows.reduce((sum, row) => sum + row.totalVolumeTon, 0)
          : null;
      }),
    };

    return (
      <>
        <PageHeader language={language} pageKey="purchasing" />
        <div className="flex min-w-0 flex-col gap-5">
          <KpiRow>
            {PurchasingStats.present(summaryStats, language).map((stat) => (
              <KpiTile
                key={stat.id}
                hint={stat.description}
                label={stat.label}
                tone={stat.tone}
                unit={stat.unit}
                value={stat.value}
              />
            ))}
          </KpiRow>
          <TrendChartCard
            description={t.trendDescription}
            language={language}
            months={months}
            title={t.trendTitle}
            views={[
              {
                id: "factory",
                label: t.trendByFactory,
                series: factorySeries,
                valueSuffix: dictionary.charts.tonSuffix,
                valueDecimals: 2,
                yAxisTitle: t.tonAxis,
              },
              {
                id: "material",
                label: t.trendByMaterial,
                series: materialSeries,
                valueSuffix: dictionary.charts.tonSuffix,
                valueDecimals: 2,
                yAxisTitle: t.tonAxis,
              },
              {
                id: "total",
                label: t.trendTotal,
                series: [totalSeries, excludingThungsongSeries],
                valueSuffix: dictionary.charts.tonSuffix,
                valueDecimals: 2,
                yAxisTitle: t.tonAxis,
              },
            ]}
          />
          <div className="grid min-w-0 grid-cols-1 gap-5 xl:grid-cols-2">
            <Panel>
              <PanelHeader
                description={t.shareByFactoryDescription}
                title={t.shareByFactoryTitle}
              />
              <ThemedPieChart
                height={400}
                language={language}
                slices={volumeByFactory.map((item) => ({
                  name: item.factoryLabel,
                  value: item.totalVolumeTon,
                }))}
                valueSuffix={dictionary.charts.tonSuffix}
              />
            </Panel>
            <Panel>
              <PanelHeader
                description={t.byMaterialDescription}
                title={t.byMaterialTitle}
              />
              <ThemedRankedBarChart
                items={volumeByMaterial.map((item) => ({
                  name: item.materialDescription,
                  value: item.totalVolumeTon,
                }))}
                labelWidth={310}
                valueSuffix={dictionary.charts.tonSuffix}
                xAxisTitle={dictionary.charts.tonUnit}
              />
            </Panel>
          </div>
          <MaterialSourceVolumeChart
            language={language}
            materialVolumeByDistrict={materialVolumeByDistrict}
            materialVolumeByProvince={materialVolumeByProvince}
            materialVolumeBySubdistrict={materialVolumeBySubdistrict}
            mode={mode}
            searchParams={params}
          />
        </div>
      </>
    );
  }
}
