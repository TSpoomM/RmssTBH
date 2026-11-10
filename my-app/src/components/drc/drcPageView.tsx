"use client";

import type { DrcSummaryService } from "@/src/core/services/summary/drc.service";
import type {
  DrcDimension,
  DrcDrilldownModel,
} from "@/src/core/models/dashboard/drcDrilldown.model";
import type { LanguageMode } from "@/src/lib/navigation";

import { Component } from "react";

import { DrcExplorer } from "@/src/components/drc/drcExplorer";
import { TrendChartCard } from "@/src/components/dashboard/trendChartCard";
import { KpiRow, KpiTile } from "@/src/components/layout/kpiTile";
import { PageHeader } from "@/src/components/layout/pageHeader";
import { DrcSummary } from "@/src/core/domain/drcSummary";
import { getDictionary } from "@/src/i18n/dictionary";
import { collectMonths, pivotMonthlySeries } from "@/src/lib/chartData";
import { integerFormatter } from "@/src/lib/formatters";

type Props = {
  language: LanguageMode;
  drcByVendor: Awaited<ReturnType<DrcSummaryService["getMaterialDrcByVendor"]>>;
  drcByFactory: Awaited<
    ReturnType<DrcSummaryService["getMaterialDrcByFactory"]>
  >;
  monthlyByVendor: Awaited<
    ReturnType<DrcSummaryService["getMonthlyDrcByVendor"]>
  >;
  monthlyByFactory: Awaited<
    ReturnType<DrcSummaryService["getMonthlyDrcByFactory"]>
  >;
  monthlyByMaterial: Awaited<
    ReturnType<DrcSummaryService["getMonthlyDrcByMaterial"]>
  >;
  drcByProvince: Awaited<ReturnType<DrcSummaryService["getMaterialDrcByArea"]>>;
  drcByDistrict: Awaited<ReturnType<DrcSummaryService["getMaterialDrcByArea"]>>;
  drcBySubdistrict: Awaited<
    ReturnType<DrcSummaryService["getMaterialDrcByArea"]>
  >;
  drilldowns: Record<DrcDimension, DrcDrilldownModel>;
};

const drcFormatter = new Intl.NumberFormat("th-TH", {
  maximumFractionDigits: 2,
  minimumFractionDigits: 2,
});

export class DrcPageView extends Component<Props> {
  render() {
    const {
      language,
      drcByVendor,
      drcByFactory,
      monthlyByVendor,
      monthlyByFactory,
      monthlyByMaterial,
      drcByProvince,
      drcByDistrict,
      drcBySubdistrict,
      drilldowns,
    } = this.props;
    const dictionary = getDictionary(language);
    const t = dictionary.pages.drc;
    const drcByMaterial = drcByFactory.map((row) => ({
      ...row,
      name: row.materialDescription,
      materialDescription: row.name,
    }));
    const period = DrcSummary.summarizePeriod(drcByFactory);
    const months = collectMonths([
      ...monthlyByVendor,
      ...monthlyByFactory,
      ...monthlyByMaterial,
    ]);
    const vendorKeys = [
      ...new Set(
        drcByVendor
          .map((row) => row.vendorKey)
          .filter((key): key is string => Boolean(key)),
      ),
    ];
    const vendorOrder = new Map(vendorKeys.map((key, index) => [key, index]));
    const vendorSeries = pivotMonthlySeries(
      monthlyByVendor,
      months,
      (row) => row.vendorKey,
      (row) => row.vendorName,
      (row) => row.averageDrc,
    ).sort(
      (a, b) => (vendorOrder.get(a.id) ?? 10) - (vendorOrder.get(b.id) ?? 10),
    );
    const factorySeries = pivotMonthlySeries(
      monthlyByFactory,
      months,
      (row) => row.factoryCode,
      (row) => row.factoryLabel,
      (row) => row.averageDrc,
    );
    // Every factory's lines together give the overall %DRC per month.
    const overallMonthly = new Map<string, number>();

    months.forEach((month) => {
      const rows = monthlyByFactory.filter((row) => row.month === month);
      const volume = rows.reduce((sum, row) => sum + row.totalVolumeTon, 0);

      if (volume > 0) {
        overallMonthly.set(
          month,
          rows.reduce(
            (sum, row) => sum + row.averageDrc * row.totalVolumeTon,
            0,
          ) / volume,
        );
      }
    });
    const materialSeries = pivotMonthlySeries(
      monthlyByMaterial,
      months,
      (row) => row.materialDescription,
      (row) => row.materialDescription,
      (row) => row.averageDrc,
    );

    return (
      <>
        <PageHeader language={language} pageKey="drc" />
        <div className="flex min-w-0 flex-col gap-5">
          <KpiRow>
            <KpiTile
              hint={t.kpiPeriodHint}
              label={t.kpiPeriod}
              unit="%"
              value={
                period.averageDrc === null
                  ? "-"
                  : drcFormatter.format(period.averageDrc)
              }
            />
            <KpiTile
              hint={t.kpiVolumeHint}
              label={t.kpiVolume}
              tone="success"
              unit={dictionary.charts.tonUnit}
              value={
                period.averageDrc === null
                  ? "-"
                  : integerFormatter.format(period.totalVolumeTon)
              }
            />
            <KpiTile
              hint={period.highest?.name}
              label={t.kpiHighest}
              tone="success"
              unit="%"
              value={
                period.highest
                  ? drcFormatter.format(period.highest.averageDrc)
                  : "-"
              }
            />
            <KpiTile
              hint={period.lowest?.name}
              label={t.kpiLowest}
              tone="warning"
              unit="%"
              value={
                period.lowest
                  ? drcFormatter.format(period.lowest.averageDrc)
                  : "-"
              }
            />
          </KpiRow>
          <TrendChartCard
            description={t.trendDescription}
            language={language}
            months={months}
            title={t.trendTitle}
            views={[
              {
                id: "vendor",
                label: t.byVendorTitle,
                series: vendorSeries,
                valueSuffix: "%",
                valueDecimals: 2,
                yAxisTitle: "%DRC",
              },
              {
                id: "factory",
                label: t.byFactoryTitle,
                series: factorySeries,
                valueSuffix: "%",
                valueDecimals: 2,
                yAxisTitle: "%DRC",
              },
              {
                id: "material",
                label: t.byMaterialTitle,
                series: materialSeries,
                valueSuffix: "%",
                valueDecimals: 2,
                yAxisTitle: "%DRC",
              },
            ]}
          />
          <DrcExplorer
            drilldowns={drilldowns}
            language={language}
            months={months}
            overallDrc={period.averageDrc}
            overallMonthly={overallMonthly}
            pies={[
              {
                dimension: "vendor",
                title: t.byVendorTitle,
                description: t.byVendorPieDescription,
                data: drcByVendor,
              },
              {
                dimension: "factory",
                title: t.byFactoryTitle,
                description: t.byFactoryPieDescription,
                data: drcByFactory,
              },
              {
                dimension: "material",
                title: t.byMaterialTitle,
                description: t.byMaterialPieDescription,
                data: drcByMaterial,
              },
              {
                dimension: "province",
                title: t.byProvinceTitle,
                description: t.byProvinceDescription,
                data: drcByProvince,
              },
              {
                dimension: "district",
                title: t.byDistrictTitle,
                description: t.byDistrictDescription,
                data: drcByDistrict,
              },
              {
                dimension: "subdistrict",
                title: t.bySubdistrictTitle,
                description: t.bySubdistrictDescription,
                data: drcBySubdistrict,
              },
            ]}
            totalVolumeTon={period.totalVolumeTon}
          />
        </div>
      </>
    );
  }
}
