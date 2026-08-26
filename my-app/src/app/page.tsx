import { DashboardView } from "@/src/components/dashboard-view";
import { application } from "@/src/core/application";
import { dashboardStatsService } from "@/src/core/services/dashboard-stats.service";

export default async function DashboardPage() {
  const page = application.pages.getRequired("Dashboard");
  const { sections } = application.dashboard;
  const summaryStats = await dashboardStatsService.getSummaryStats();

  return (
    <DashboardView
      page={{ ...page }}
      sections={sections.map((section) => ({ ...section }))}
      summaryStats={summaryStats.map((stat) => ({ ...stat }))}
    />
  );
}
