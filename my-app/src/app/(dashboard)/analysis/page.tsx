import type {
  AnalysisDataset,
  AnalysisViewModel,
  AnalysisWidgetModel,
  AnalysisWidgetView,
} from "@/src/core/models/analysis/analysisWidget.model";
import type { DashboardFilterOptions } from "@/src/core/models/dashboard/dashboardFilter.model";
import type { LanguageMode } from "@/src/lib/navigation";

import { deleteAnalysisView, saveAnalysisView } from "./actions";

import { AnalysisPageView } from "@/src/components/analysis/analysisPageView";
import { getAnalysisMetric } from "@/src/core/domain/analysisMetrics";
import { AnalysisMetricService } from "@/src/core/services/analysis/analysisMetric.service";
import { AnalysisViewService } from "@/src/core/services/analysis/analysisView.service";
import {
  getWidgetDataKey,
  mergeWidgetFilter,
  parseAnalysisWidgets,
  widgetParamKey,
} from "@/src/lib/analysisWidgets";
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

const loadDataset = async (
  widget: AnalysisWidgetModel,
  pageFilter: ReturnType<typeof parseFilterRecord>,
  language: LanguageMode,
): Promise<AnalysisDataset | null> => {
  const metric = getAnalysisMetric(widget.metricId);

  if (!metric) {
    return null;
  }

  try {
    const filter = mergeWidgetFilter(pageFilter, widget.settings.filter);

    return await new AnalysisMetricService(filter, language).load(
      metric,
      widget.settings,
    );
  } catch (error) {
    console.error(`analysis metric "${metric.id}" failed`, error);

    return null;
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
  // Only the data on screen is queried, once per distinct metric and settings.
  const datasets = new Map<string, Promise<AnalysisDataset | null>>();
  const datasetFor = (widget: AnalysisWidgetModel) => {
    const key = getWidgetDataKey(widget);

    if (!datasets.has(key)) {
      datasets.set(key, loadDataset(widget, filter, language));
    }

    return datasets.get(key)!;
  };
  const [savedViews, options, items] = await Promise.all([
    loadSavedViews(),
    new AnalysisMetricService()
      .getFilterOptions()
      .catch((error): DashboardFilterOptions | null => {
        console.error("analysis filter options failed", error);

        return null;
      }),
    Promise.all(
      widgets.map(
        async (widget): Promise<AnalysisWidgetView> => ({
          widget,
          dataset: await datasetFor(widget),
        }),
      ),
    ),
  ]);

  return (
    <AnalysisPageView
      choices={{
        factories: options?.factories ?? [],
        materials: options?.materials ?? [],
        dateRange: options?.dateRange ?? { firstDate: null, lastDate: null },
      }}
      deleteView={deleteAnalysisView}
      items={items}
      language={language}
      saveView={saveAnalysisView}
      savedViews={savedViews}
    />
  );
}
