"use client";

import type { DrcSummaryService } from "@/src/core/services/dashboard/drc";
import type { DrcDimension, DrcDrilldownModel } from "@/src/core/models/drc";
import type { LanguageMode } from "@/src/lib/navigation";

import { Component } from "react";

import { DrcExplorer } from "@/src/components/pages/drc/explorer";
import { TrendChartCard } from "@/src/components/dashboard/trendChartCard";
import { KpiRow, KpiTile } from "@/src/components/layout/kpiTile";
import { PageHeader } from "@/src/components/layout/pageHeader";
import { AreaNamer, type AreaNameTable } from "@/src/core/domain/areas/names";
import { DrcSummary } from "@/src/core/domain/drc";
import { labelRegionRows } from "@/src/core/domain/areas/regions";
import { getDictionary } from "@/src/i18n/dictionary";
import { collectMonths, pivotMonthlySeries } from "@/src/lib/chartData";
import { integerFormatter } from "@/src/lib/formatters";

type AreaRows = Awaited<ReturnType<DrcSummaryService["getMaterialDrcByArea"]>>;

type Props = {
  // Thai area names, shown on Thai pages; see `AreaNamer`.
  areaNames: AreaNameTable;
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
  // Areas named in English, and regions by id; see `nameAreas`.
  drcByRegion: AreaRows;
  drcByProvince: AreaRows;
  drcByDistrict: AreaRows;
  drcBySubdistrict: AreaRows;
  drilldowns: Record<DrcDimension, DrcDrilldownModel>;
};

const drcFormatter = new Intl.NumberFormat("th-TH", {
  maximumFractionDigits: 2,
  minimumFractionDigits: 2,
});

export class DrcPageView extends Component<Props> {
  // The services name areas in English ("Subdistrict / District /
  // Province") and regions by id; every place a name appears gets the page
  // language's, so the pies and their drilldowns still match by name.
  private nameAreas() {
    const { areaNames, drilldowns, language } = this.props;
    const names = new AreaNamer(areaNames, language);
    const nameRows = <T extends { name: string }>(rows: T[]) =>
      rows.map((row) => ({ ...row, name: names.path(row.name) }));
    const nameDrilldown = (model: DrcDrilldownModel): DrcDrilldownModel => ({
      monthly: nameRows(model.monthly),
      partners: nameRows(model.partners),
      trips: nameRows(model.trips),
    });
    const region = drilldowns.region;

    return {
      drcByRegion: labelRegionRows(this.props.drcByRegion, language),
      drcByProvince: nameRows(this.props.drcByProvince),
      drcByDistrict: nameRows(this.props.drcByDistrict),
      drcBySubdistrict: nameRows(this.props.drcBySubdistrict),
      drilldowns: {
        ...drilldowns,
        // A vendor's partners are the provinces it delivers from.
        vendor: {
          ...drilldowns.vendor,
          partners: drilldowns.vendor.partners.map((row) => ({
            ...row,
            partnerName: names.province(row.partnerName),
          })),
        },
        region: {
          monthly: labelRegionRows(region.monthly, language),
          partners: labelRegionRows(region.partners, language),
          trips: labelRegionRows(region.trips, language),
        },
        province: nameDrilldown(drilldowns.province),
        district: nameDrilldown(drilldowns.district),
        subdistrict: nameDrilldown(drilldowns.subdistrict),
      } satisfies Record<DrcDimension, DrcDrilldownModel>,
    };
  }

  render() {
    const {
      language,
      drcByVendor,
      drcByFactory,
      monthlyByVendor,
      monthlyByFactory,
      monthlyByMaterial,
    } = this.props;
    const {
      drcByRegion,
      drcByProvince,
      drcByDistrict,
      drcBySubdistrict,
      drilldowns,
    } = this.nameAreas();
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
                dimension: "region",
                title: t.byRegionTitle,
                description: t.byRegionDescription,
                data: drcByRegion,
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
