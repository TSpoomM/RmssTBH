import {
  createAnalysisView,
  deleteAnalysisView,
  updateAnalysisView,
} from "./actions";

import { AnalysisPageView } from "@/src/components/pages/analysis/pageView";
import { AnalysisMetricService } from "@/src/core/services/analysis/metrics";
import { AnalysisViewService } from "@/src/core/services/analysis/views";
import { parseAnalysisWidgets, widgetParamKey } from "@/src/lib/analysisQuery";
import {
  parseFilterRecord,
  type DashboardSearchParams,
} from "@/src/lib/dashboard/filter";
import { getServerLanguage } from "@/src/lib/language/server";
import { readViewOwner } from "@/src/lib/viewOwner";
import { hasPermission } from "@/src/lib/auth/access";

export const dynamic = "force-dynamic";

export default async function AnalysisPage({
  searchParams,
}: {
  searchParams: DashboardSearchParams;
}) {
  const [language, owner, canManageShared, canExportRawData] =
    await Promise.all([
      getServerLanguage(),
      readViewOwner(),
      hasPermission("manageSharedTemplates"),
      hasPermission("exportRawData"),
    ]);
  const params = await searchParams;
  const filter = parseFilterRecord(params);
  // Only the data on screen is queried, once per distinct metric and settings.
  const [savedViews, options, items] = await Promise.all([
    new AnalysisViewService().listOrNone(owner, language, canManageShared),
    new AnalysisMetricService().getFilterOptionsOrNone(),
    AnalysisMetricService.loadWidgets(
      parseAnalysisWidgets(params[widgetParamKey]),
      filter,
      language,
    ),
  ]);

  return (
    <AnalysisPageView
      canExportRawData={canExportRawData}
      canManageShared={canManageShared}
      choices={{
        factories: options?.factories ?? [],
        materials: options?.materials ?? [],
        dateRange: options?.dateRange ?? { firstDate: null, lastDate: null },
      }}
      deleteView={deleteAnalysisView}
      items={items}
      language={language}
      saveView={createAnalysisView}
      savedViews={savedViews}
      updateView={updateAnalysisView}
    />
  );
}
