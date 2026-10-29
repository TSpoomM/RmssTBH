import { DrcPageView } from "@/src/components/dashboard/drcPageView";
import { DrcSummaryService } from "@/src/core/services/summary/drc.service";
import { parseDashboardFilter, type DashboardSearchParams } from "@/src/lib/dashboardFilter";
import { getServerLanguage } from "@/src/lib/language";

export const dynamic = "force-dynamic";

export default async function DrcPage({ searchParams }: { searchParams: DashboardSearchParams }) {
  const language = await getServerLanguage();
  const filter = await parseDashboardFilter(searchParams);
  const service = new DrcSummaryService(filter);
  const [drcByVendor, drcByFactory, monthlyByVendor, monthlyByFactory, monthlyByMaterial, drcByProvince, drcByDistrict, drcBySubdistrict] = await Promise.all([
    service.getMaterialDrcByVendor(),
    service.getMaterialDrcByFactory(),
    service.getMonthlyDrcByVendor(),
    service.getMonthlyDrcByFactory(),
    service.getMonthlyDrcByMaterial(),
    service.getMaterialDrcByArea("province"),
    service.getMaterialDrcByArea("district"),
    service.getMaterialDrcByArea("subdistrict"),
  ]);
  return (
    <DrcPageView
      language={language}
      drcByVendor={drcByVendor}
      drcByFactory={drcByFactory}
      monthlyByVendor={monthlyByVendor}
      monthlyByFactory={monthlyByFactory}
      monthlyByMaterial={monthlyByMaterial}
      drcByProvince={drcByProvince}
      drcByDistrict={drcByDistrict}
      drcBySubdistrict={drcBySubdistrict}
    />
  );
}
