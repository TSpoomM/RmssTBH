import { DashboardFilterShell } from "@/src/components/dashboard/dashboardFilterShell";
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
    <div className="flex w-full min-w-0 flex-col gap-5 py-6">
      <DashboardFilterShell language={language} options={options}>
        {children}
      </DashboardFilterShell>
    </div>
  );
}
