import { DashboardFrame } from "@/src/components/dashboard/frame";
import { PurchasingSummaryService } from "@/src/core/services/dashboard/purchasing";
import { getServerLanguage } from "@/src/lib/language/server";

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
