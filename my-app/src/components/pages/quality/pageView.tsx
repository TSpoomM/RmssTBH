"use client";

import type { QualityRiskService } from "@/src/core/services/dashboard/qualityRisk";
import type { QualityTrendService } from "@/src/core/services/dashboard/qualityTrend";
import type { TestingOverviewService } from "@/src/core/services/dashboard/testingOverview";
import type { LanguageMode } from "@/src/lib/navigation";

import { Component } from "react";

import { MaterialQualityRiskTable } from "@/src/components/pages/quality/riskTable";
import { MaterialTestingOverview } from "@/src/components/pages/quality/testingOverview";
import { QualityTrendCharts } from "@/src/components/pages/quality/trendCharts";
import { KpiRow, KpiTile } from "@/src/components/layout/kpiTile";
import { PageHeader } from "@/src/components/layout/pageHeader";
import { AreaNamer, type AreaNameTable } from "@/src/core/domain/areas/names";
import { thaiRegionLabel } from "@/src/core/domain/areas/regions";
import { getDictionary } from "@/src/i18n/dictionary";
import { collectMonths } from "@/src/lib/chartData";
import { integerFormatter } from "@/src/lib/formatters";

type Props = {
  // Thai area names, shown on Thai pages; see `AreaNamer`.
  areaNames: AreaNameTable;
  language: LanguageMode;
  overviewData: Awaited<
    ReturnType<TestingOverviewService["getMaterialQualityOverview"]>
  >;
  factoryData: Awaited<
    ReturnType<TestingOverviewService["getMaterialTestingOverviewByFactory"]>
  >;
  vendorData: Awaited<
    ReturnType<TestingOverviewService["getMaterialTestingOverviewByVendor"]>
  >;
  materialQualityRisk: Awaited<
    ReturnType<QualityRiskService["getMaterialQualityRisk"]>
  >;
  monthlyQuality: Awaited<
    ReturnType<QualityTrendService["getMonthlyMaterialQuality"]>
  >;
  monthlyQualityByMaterial: Awaited<
    ReturnType<QualityTrendService["getMonthlyQualityByMaterial"]>
  >;
};

const percentFormatter = new Intl.NumberFormat("th-TH", {
  maximumFractionDigits: 2,
  minimumFractionDigits: 2,
});

export class QualityPageView extends Component<Props> {
  // The service names areas in English and regions by id; name them in the
  // page language.
  private nameRiskAreas() {
    const { areaNames, language, materialQualityRisk: risk } = this.props;
    const names = new AreaNamer(areaNames, language);

    return {
      ...risk,
      province: names.rows(risk.province),
      district: names.rows(risk.district),
      subdistrict: names.rows(risk.subdistrict),
      region: risk.region.map((row) => ({
        ...row,
        regionName: thaiRegionLabel(row.regionName ?? "", language),
      })),
    };
  }

  render() {
    const {
      language,
      overviewData,
      factoryData,
      vendorData,
      monthlyQuality,
      monthlyQualityByMaterial,
    } = this.props;
    const risk = this.nameRiskAreas();
    const dictionary = getDictionary(language);
    const t = dictionary.pages.quality;
    const months = collectMonths(monthlyQuality);
    const totalDocuments = factoryData.reduce(
      (sum, item) => sum + item.totalCount,
      0,
    );
    const testedDocuments = factoryData.reduce(
      (sum, item) => sum + item.testedDocumentCount,
      0,
    );
    const drcCoverage = overviewData.find((item) => item.testName === "DRC");
    const lowestCoverage = [...overviewData].sort(
      (first, second) => first.coveragePercent - second.coveragePercent,
    )[0];

    return (
      <>
        <PageHeader language={language} pageKey="quality" />
        <div className="flex min-w-0 flex-col gap-5">
          <KpiRow>
            <KpiTile
              label={t.kpiTotalDocuments}
              unit={dictionary.testingOverview.documentsUnit}
              value={integerFormatter.format(totalDocuments)}
            />
            <KpiTile
              hint={t.kpiTestedHint}
              label={t.kpiTested}
              tone="success"
              unit="%"
              value={
                totalDocuments > 0
                  ? percentFormatter.format(
                      (testedDocuments / totalDocuments) * 100,
                    )
                  : "-"
              }
            />
            <KpiTile
              hint={t.kpiDrcCoverageHint}
              label={t.kpiDrcCoverage}
              tone="warning"
              unit="%"
              value={
                totalDocuments > 0 && drcCoverage
                  ? percentFormatter.format(drcCoverage.coveragePercent)
                  : "-"
              }
            />
            <KpiTile
              hint={lowestCoverage?.testName}
              label={t.kpiLowestCoverage}
              tone="danger"
              unit="%"
              value={
                lowestCoverage
                  ? percentFormatter.format(lowestCoverage.coveragePercent)
                  : "-"
              }
            />
          </KpiRow>
          <QualityTrendCharts
            byMaterial={monthlyQualityByMaterial}
            language={language}
            months={months}
            overall={monthlyQuality}
          />
          <MaterialTestingOverview
            description={t.testingDescription}
            factoryData={factoryData}
            language={language}
            overviewData={overviewData}
            title={t.testingTitle}
            vendorData={vendorData}
          />
          <MaterialQualityRiskTable
            description={t.riskDescription}
            districtData={risk.district}
            language={language}
            provinceData={risk.province}
            regionData={risk.region}
            subdistrictData={risk.subdistrict}
            title={t.riskTitle}
            vendorData={risk.vendor}
          />
        </div>
      </>
    );
  }
}
