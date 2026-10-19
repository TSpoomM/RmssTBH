import { DashboardFrame } from "@/src/components/dashboard/dashboardFrame";
import { PurchasingSummaryService } from "@/src/core/services/summary/purchasing.service";
import { getServerLanguage } from "@/src/lib/language";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [language, options] = await Promise.all([
    getServerLanguage(),
    new PurchasingSummaryService().getFilterOptions(),
  ]);

  return (
    <DashboardFrame language={language} options={options}>
      {children}
    </DashboardFrame>
  );
}
