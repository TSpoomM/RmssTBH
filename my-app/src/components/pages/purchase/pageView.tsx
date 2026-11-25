"use client";

import type { PurchasingSummaryService } from "@/src/core/services/dashboard/purchasing";
import type { AreaNameTable } from "@/src/core/domain/areas/names";
import type { LanguageMode } from "@/src/lib/navigation";

import { Component } from "react";

import { ThemedRankedBarChart } from "@/src/components/charts/rankedBar";
import { rankedBarRowHeight } from "@/src/components/charts/theme";
import { PurchasingStats } from "@/src/components/pages/purchase/stats";
import { SourceMapPanel } from "@/src/components/pages/purchase/sourceMap/panel";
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
  // Thai area names, shown on Thai pages; see `AreaNamer`.
  areaNames: AreaNameTable;
  language: LanguageMode;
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
  sourceAreaVolumes: Awaited<
    ReturnType<PurchasingSummaryService["getSourceAreaVolumes"]>
  >;
};

export class PurchasingPageView extends Component<Props> {
  render() {
    const {
      language,
      summaryStats,
      monthlyVolume,
      monthlyVolumeByMaterial,
      volumeByFactory,
      volumeByMaterial,
      sourceAreaVolumes,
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

    const shareRowHeight = rankedBarRowHeight([
      volumeByFactory.length,
      volumeByMaterial.length,
    ]);
    const shareLabelWidth = 260;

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
                additive: true,
                series: factorySeries,
                valueSuffix: dictionary.charts.tonSuffix,
                valueDecimals: 0,
                yAxisTitle: t.tonAxis,
              },
              {
                id: "material",
                label: t.trendByMaterial,
                additive: true,
                series: materialSeries,
                valueSuffix: dictionary.charts.tonSuffix,
                valueDecimals: 0,
                yAxisTitle: t.tonAxis,
              },
              {
                id: "total",
                label: t.trendTotal,
                series: [totalSeries, excludingThungsongSeries],
                valueSuffix: dictionary.charts.tonSuffix,
                valueDecimals: 0,
                yAxisTitle: t.tonAxis,
              },
            ]}
          />
          {/* Both cards rank parts of the same whole (tons bought), so they
              share one form — ranked bars with each part's share — one
              height and one name column, and read as a pair. The donut is
              still one click away in each card's chart switch. */}
          <div className="grid min-w-0 grid-cols-1 gap-5 xl:grid-cols-2">
            <Panel>
              <PanelHeader
                description={t.shareByFactoryDescription}
                title={t.shareByFactoryTitle}
              />
              <ThemedRankedBarChart
                shares
                height={shareRowHeight}
                items={volumeByFactory.map((item) => ({
                  name: item.factoryLabel,
                  value: item.totalVolumeTon,
                }))}
                labelWidth={shareLabelWidth}
                language={language}
                valueSuffix={dictionary.charts.tonSuffix}
                xAxisTitle={dictionary.charts.tonUnit}
              />
            </Panel>
            <Panel>
              <PanelHeader
                description={t.byMaterialDescription}
                title={t.byMaterialTitle}
              />
              <ThemedRankedBarChart
                shares
                height={shareRowHeight}
                items={volumeByMaterial.map((item) => ({
                  name: item.materialDescription,
                  value: item.totalVolumeTon,
                }))}
                labelWidth={shareLabelWidth}
                language={language}
                valueSuffix={dictionary.charts.tonSuffix}
                xAxisTitle={dictionary.charts.tonUnit}
              />
            </Panel>
          </div>
          <SourceMapPanel
            areaNames={this.props.areaNames}
            language={language}
            rows={sourceAreaVolumes}
          />
        </div>
      </>
    );
  }
}
