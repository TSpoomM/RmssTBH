import { DashboardLoadingView } from "@/src/components/dashboard/dashboardLoadingView";
import { getServerLanguage } from "@/src/lib/language";

export default async function DashboardLoading() {
  return <DashboardLoadingView language={await getServerLanguage()} />;
}
