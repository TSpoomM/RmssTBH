"use client";

import type { VendorDependencyRiskLevel } from "@/src/core/models/dashboard/vendorRisk.model";
import type { VendorSummaryService } from "@/src/core/services/summary/vendor.service";
import type { LanguageMode } from "@/src/lib/navigation";

import { Component } from "react";

import { TrendChartCard } from "@/src/components/dashboard/trendChartCard";
import { VendorDependencyRiskTable } from "@/src/components/risk/vendorRiskTable";
import { KpiRow, KpiTile } from "@/src/components/layout/kpiTile";
import { PageHeader } from "@/src/components/layout/pageHeader";
import { getDictionary } from "@/src/i18n/dictionary";
import { collectMonths, pivotMonthlySeries } from "@/src/lib/chartData";

type Props = {
  language: LanguageMode;
  monthlyShare: Awaited<
    ReturnType<VendorSummaryService["getMonthlyVendorDependency"]>
  >;
  vendorDependencyRisk: Awaited<
    ReturnType<VendorSummaryService["getVendorDependencyRisk"]>
  >;
};

const percentFormatter = new Intl.NumberFormat("th-TH", {
  maximumFractionDigits: 2,
  minimumFractionDigits: 2,
});

export class RiskPageView extends Component<Props> {
  render() {
    const { language, monthlyShare, vendorDependencyRisk } = this.props;
    const t = getDictionary(language).pages.risk;
    const months = collectMonths(monthlyShare);
    const countByLevel = (level: VendorDependencyRiskLevel) =>
      vendorDependencyRisk.filter((item) => item.riskLevel === level).length;
    const mostDependent = [...vendorDependencyRisk].sort(
      (first, second) => second.topVendorShare - first.topVendorShare,
    )[0];

    return (
      <>
        <PageHeader language={language} pageKey="risk" />
        <div className="flex min-w-0 flex-col gap-5">
          <KpiRow>
            <KpiTile
              label={t.kpiHigh}
              tone="danger"
              unit={t.factoryUnit}
              value={String(countByLevel("high"))}
            />
            <KpiTile
              label={t.kpiMedium}
              tone="warning"
              unit={t.factoryUnit}
              value={String(countByLevel("medium"))}
            />
            <KpiTile
              label={t.kpiLow}
              tone="success"
              unit={t.factoryUnit}
              value={String(countByLevel("low"))}
            />
            <KpiTile
              hint={mostDependent?.factoryLabel}
              label={t.kpiTopShare}
              unit="%"
              value={
                mostDependent
                  ? percentFormatter.format(mostDependent.topVendorShare)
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
                id: "share",
                label: t.trendSeriesLabel,
                series: pivotMonthlySeries(
                  monthlyShare,
                  months,
                  (row) => row.factoryCode,
                  (row) => row.factoryLabel,
                  (row) => row.topVendorShare,
                ),
                valueSuffix: "%",
                valueDecimals: 2,
                yAxisTitle: t.trendYAxis,
                plotLines: [
                  { value: 50, label: t.plotLineHigh, color: "var(--danger)" },
                  {
                    value: 30,
                    label: t.plotLineMedium,
                    color: "var(--warning)",
                  },
                ],
              },
            ]}
          />
          <VendorDependencyRiskTable
            data={vendorDependencyRisk}
            description={t.tableDescription}
            language={language}
            title={t.tableTitle}
          />
        </div>
      </>
    );
  }
}
