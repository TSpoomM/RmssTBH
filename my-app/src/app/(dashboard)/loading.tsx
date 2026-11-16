import { DashboardLoadingView } from "@/src/components/dashboard/loadingView";
import { getServerLanguage } from "@/src/lib/language/server";

export default async function DashboardLoading() {
  return <DashboardLoadingView language={await getServerLanguage()} />;
}
