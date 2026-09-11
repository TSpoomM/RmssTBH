import { MaterialDrcColumnChart } from "@/src/components/dashboard/materialDrcColumnChart";
import { MaterialQualityRiskTable } from "@/src/components/dashboard/qualityRiskTable";
import { MaterialTestingOverview } from "@/src/components/dashboard/testingOverview";
import { DashboardOverviewPanel } from "@/src/components/dashboard/overviewPanel";
import { ProvinceSourceVolumeChart } from "@/src/components/dashboard/provinceVolumeChart";
import { SectionNav } from "@/src/components/dashboard/sectionNav";
import { StatCard } from "@/src/components/dashboard/statCard";
import { TopVendorsChart } from "@/src/components/dashboard/topVendorsChart";
import { VendorDependencyRiskTable } from "@/src/components/dashboard/vendorRiskTable";
import { PageHeading } from "@/src/components/pageHeading";
import { Card } from "@/src/components/ui/card";
import { application } from "@/src/core/application";
import { MaterialSummaryService } from "@/src/core/services/summary.service";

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
  const topVendorsByFactory =
    await materialSummaryService.getTopVendorsByFactory(5);
  const materialVolumeByVendor =
    await materialSummaryService.getMaterialVolumeByVendor();
  const materialVolumeByVendorAndFactory =
    await materialSummaryService.getMaterialVolumeByVendorAndFactory();
  const provinceSourceVolumes =
    await materialSummaryService.getProvinceSourceVolumes();
  const materialVolumeByProvinceAndFactory =
    await materialSummaryService.getMaterialVolumeByProvinceAndFactory();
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
  const compactCardClassName = "min-w-0 overflow-hidden";
  const compactCardContentClassName = "p-4 sm:p-5";

  return (
    <div className="flex w-full flex-col gap-5 py-6">
      <PageHeading page={page} />

      <section
        aria-label="สรุปภาพรวม"
        className="grid grid-cols-2 gap-3 xl:grid-cols-4"
      >
        {summaryStats.map((stat) => (
          <StatCard
            className="min-h-32"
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

      <div className="grid min-w-0 grid-cols-1 gap-4 xl:grid-cols-12">
        {sections.map((section) => (
          <section
            key={section.id}
            className={
              section.id === "overview" ||
              section.id === "quality" ||
              section.id === "testing" ||
              section.id === "risks"
                ? "scroll-mt-32 xl:col-span-12"
                : "scroll-mt-32 xl:col-span-6"
            }
            id={section.id}
          >
            <Card
              borderColor="accent"
              className={compactCardClassName}
              contentAlign="stretch"
              contentClassName={compactCardContentClassName}
              description={
                section.id === "overview" ||
                section.id === "vendors" ||
                section.id === "sources" ||
                section.id === "drc-vendor" ||
                section.id === "drc-factory" ||
                section.id === "quality" ||
                section.id === "testing" ||
                section.id === "risks"
                  ? undefined
                  : section.description
              }
              title={
                section.id === "overview" ||
                section.id === "vendors" ||
                section.id === "sources" ||
                section.id === "drc-vendor" ||
                section.id === "drc-factory" ||
                section.id === "quality" ||
                section.id === "testing" ||
                section.id === "risks"
                  ? undefined
                  : section.title
              }
              variant="secondary"
            >
              {section.id === "overview" ? (
                <DashboardOverviewPanel
                  materialVolumeByVendor={materialVolumeByVendor}
                  materialVolumeByVendorAndFactory={
                    materialVolumeByVendorAndFactory
                  }
                  monthlyVolume={monthlyPurchaseVolume}
                  topVendors={topVendors}
                  topVendorsByFactory={topVendorsByFactory}
                  volumeByFactory={purchaseVolumeByFactory}
                />
              ) : null}
              {section.id === "vendors" ? (
                <TopVendorsChart
                  data={topVendors}
                  materialVolumeByVendor={materialVolumeByVendor}
                />
              ) : null}
              {section.id === "sources" ? (
                <ProvinceSourceVolumeChart
                  data={provinceSourceVolumes}
                  materialVolumeByProvinceAndFactory={
                    materialVolumeByProvinceAndFactory
                  }
                />
              ) : null}
              {section.id === "drc-vendor" ? (
                <MaterialDrcColumnChart
                  data={materialDrcByVendor}
                  sortCategoriesByTotalVolume
                  subtitle={section.description}
                  title={section.title}
                  xAxisTitle="ผู้ขาย"
                />
              ) : null}
              {section.id === "drc-factory" ? (
                <MaterialDrcColumnChart
                  data={materialDrcByFactory}
                  subtitle={section.description}
                  title={section.title}
                  xAxisTitle="สาขา"
                />
              ) : null}
              {section.id === "quality" ? (
                <MaterialQualityRiskTable
                  description={section.description}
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
