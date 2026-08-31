import { MonthlyPurchaseTrendChart } from "@/src/components/dashboard/monthly-purchase-trend-chart";
import { MaterialQualityRiskTable } from "@/src/components/dashboard/material-quality-risk-table";
import { MaterialTestingOverview } from "@/src/components/dashboard/material-testing-overview";
import { ProvinceSourceVolumeChart } from "@/src/components/dashboard/province-source-volume-chart";
import { PurchaseVolumeBarChart } from "@/src/components/dashboard/purchase-volume-bar-chart";
import { SectionNav } from "@/src/components/dashboard/section-nav";
import { StatCard } from "@/src/components/dashboard/stat-card";
import { TopVendorsChart } from "@/src/components/dashboard/top-vendors-chart";
import { VendorDependencyRiskTable } from "@/src/components/dashboard/vendor-dependency-risk-table";
import { PageHeading } from "@/src/components/page-heading";
import { Card } from "@/src/components/ui/card";
import { application } from "@/src/core/application";
import { MaterialSummaryService } from "@/src/core/services/material-summary.service";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const page = application.pages.getRequired("Dashboard");
  const { sections } = application.dashboard;
  const materialSummaryService = new MaterialSummaryService();
  const summaryStats = await materialSummaryService.getSummaryStats();
  const purchaseVolumeByFactory =
    await materialSummaryService.getPurchaseVolumeByFactory();
  const monthlyPurchaseVolume =
    await materialSummaryService.getMonthlyPurchaseVolume();
  const topVendors = await materialSummaryService.getTopVendors();
  const provinceSourceVolumes =
    await materialSummaryService.getProvinceSourceVolumes();
  const vendorDependencyRisk =
    await materialSummaryService.getVendorDependencyRisk();
  const materialQualityRisk =
    await materialSummaryService.getMaterialQualityRisk();
  const materialQualityOverview =
    await materialSummaryService.getMaterialQualityOverview();
  const materialTestingByFactory =
    await materialSummaryService.getMaterialTestingOverviewByFactory();
  const materialTestingByVendor =
    await materialSummaryService.getMaterialTestingOverviewByVendor();
  const materialDrcByVendor =
    await materialSummaryService.getMaterialDrcByVendor();
  const materialDrcByFactory =
    await materialSummaryService.getMaterialDrcByFactory();
  const sectionNavItems = sections.map((section) => ({
    id: section.id,
    navLabel: section.navLabel,
  }));

  return (
    <div className="flex w-full flex-col gap-8 py-10">
      <PageHeading page={page} />

      <section
        aria-label="สรุปภาพรวม"
        className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4"
      >
        {summaryStats.map((stat) => (
          <StatCard
            key={stat.id}
            description={stat.description}
            id={stat.id}
            tone={stat.tone}
            unit={stat.unit}
            value={stat.value}
          />
        ))}
      </section>

      <SectionNav sections={sectionNavItems} />

      <div className="flex flex-col gap-10">
        {sections.map((section) => (
          <section key={section.id} className="scroll-mt-36" id={section.id}>
            <Card
              borderColor="accent"
              contentAlign="stretch"
              description={
                section.id === "overview" ||
                section.id === "trends" ||
                section.id === "vendors" ||
                section.id === "sources" ||
                section.id === "quality" ||
                section.id === "testing" ||
                section.id === "risks"
                  ? undefined
                  : section.description
              }
              title={
                section.id === "overview" ||
                section.id === "trends" ||
                section.id === "vendors" ||
                section.id === "sources" ||
                section.id === "quality" ||
                section.id === "testing" ||
                section.id === "risks"
                  ? undefined
                  : section.title
              }
              variant="secondary"
            >
              {section.id === "overview" ? (
                <PurchaseVolumeBarChart data={purchaseVolumeByFactory} />
              ) : null}
              {section.id === "trends" ? (
                <MonthlyPurchaseTrendChart data={monthlyPurchaseVolume} />
              ) : null}
              {section.id === "vendors" ? (
                <TopVendorsChart data={topVendors} />
              ) : null}
              {section.id === "sources" ? (
                <ProvinceSourceVolumeChart data={provinceSourceVolumes} />
              ) : null}
              {section.id === "quality" ? (
                <MaterialQualityRiskTable
                  description={section.description}
                  drcFactoryData={materialDrcByFactory}
                  drcVendorData={materialDrcByVendor}
                  districtData={materialQualityRisk.district}
                  provinceData={materialQualityRisk.province}
                  title={section.title}
                  vendorData={materialQualityRisk.vendor}
                />
              ) : null}
              {section.id === "testing" ? (
                <MaterialTestingOverview
                  description={section.description}
                  factoryData={materialTestingByFactory}
                  overviewData={materialQualityOverview}
                  title={section.title}
                  vendorData={materialTestingByVendor}
                />
              ) : null}
              {section.id === "risks" ? (
                <VendorDependencyRiskTable
                  data={vendorDependencyRisk}
                  description={section.description}
                  title={section.title}
                />
              ) : null}
            </Card>
          </section>
        ))}
      </div>
    </div>
  );
}
