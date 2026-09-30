import { AnalysisWorkspace } from "@/src/components/analysis/analysisWorkspace";
import { DashboardFilterShell } from "@/src/components/dashboard/dashboardFilterShell";
import { PageHeader } from "@/src/components/layout/pageHeader";
import { getAnalysisMetric } from "@/src/core/models/analysis/analysisMetric.model";
import type {
  AnalysisViewModel,
  AnalysisWidgetView,
} from "@/src/core/models/analysis/analysisWidget.model";
import { AnalysisMetricService } from "@/src/core/services/analysis/analysisMetric.service";
import { AnalysisViewService } from "@/src/core/services/analysis/analysisView.service";
import { parseAnalysisWidgets, widgetParamKey } from "@/src/lib/analysisWidgets";
import {
  parseFilterRecord,
  type DashboardSearchParams,
} from "@/src/lib/dashboardFilter";
import { getServerLanguage } from "@/src/lib/language";

export const dynamic = "force-dynamic";

// Saved views are a convenience: if the table cannot be reached the workspace
// still works, it just has nothing to load from.
const loadSavedViews = async (): Promise<AnalysisViewModel[]> => {
  try {
    return await new AnalysisViewService().list();
  } catch (error) {
    console.error("loadSavedViews failed", error);

    return [];
  }
};

export default async function AnalysisPage({
  searchParams,
}: {
  searchParams: DashboardSearchParams;
}) {
  const language = await getServerLanguage();
  const params = await searchParams;
  const filter = parseFilterRecord(params);
  const widgets = parseAnalysisWidgets(params[widgetParamKey]);
  const service = new AnalysisMetricService(filter, language);
  const [filterOptions, savedViews, items] = await Promise.all([
    service.getFilterOptions(),
    loadSavedViews(),
    // Only the metrics currently on screen are queried.
    Promise.all(
      widgets.map(async (widget): Promise<AnalysisWidgetView> => {
        const metric = getAnalysisMetric(widget.metricId);

        if (!metric) {
          return { widget, dataset: null };
        }

        try {
          return { widget, dataset: await service.load(metric) };
        } catch (error) {
          console.error(`analysis metric "${metric.id}" failed`, error);

          return { widget, dataset: null };
        }
      }),
    ),
  ]);

  return (
    <>
      <PageHeader language={language} pageKey="analysis" />

      <DashboardFilterShell filter={filter} language={language} options={filterOptions}>
        <AnalysisWorkspace items={items} language={language} savedViews={savedViews} />
      </DashboardFilterShell>
    </>
  );
}
