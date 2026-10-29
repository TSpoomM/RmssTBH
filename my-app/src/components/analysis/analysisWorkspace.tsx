"use client";

import { Component } from "react";

import { AnalysisSavedViews, type AnalysisSavedViewActions } from "@/src/components/analysis/analysisSavedViews";
import { AnalysisWidgetCard } from "@/src/components/analysis/analysisWidgetCard";
import {
  AnalysisEmptyState,
  AnalysisWorkspaceBar,
} from "@/src/components/analysis/analysisWorkspaceParts";
import { Autocomplete } from "@/src/components/ui/autocomplete";
import { DashboardNavigationContext, type DashboardNavigation } from "@/src/components/ui/dashboardNavigationContext";
import {
  analysisMetricGroupOrder,
  analysisMetrics,
  getAnalysisMetric,
  getDefaultChartType,
} from "@/src/core/domain/analysisMetrics";
import type { AnalysisChartType } from "@/src/core/models/analysis/analysisMetric.model";
import {
  getMetricDescription,
  getMetricGroupLabel,
  getMetricLabel,
} from "@/src/components/analysis/metricPresentation";
import type {
  AnalysisPresetModel,
  AnalysisViewModel,
  AnalysisWidgetModel,
  AnalysisWidgetView,
} from "@/src/core/models/analysis/analysisWidget.model";
import { getDictionary } from "@/src/i18n/dictionary";
import {
  buildAnalysisQuery,
  createAnalysisWidget,
  defaultWidgetSpan,
  maxAnalysisWidgets,
} from "@/src/lib/analysisWidgets";
import type { LanguageMode } from "@/src/lib/navigation";

type AnalysisWorkspaceProps = AnalysisSavedViewActions & {
  items: AnalysisWidgetView[];
  language: LanguageMode;
  savedViews: AnalysisViewModel[];
};

type WorkspaceComponentProps = AnalysisWorkspaceProps & {
  currentSearch: string;
  isPending: boolean;
  onCommit: (widgets: AnalysisWidgetModel[]) => void;
};

class WorkspaceComponent extends Component<WorkspaceComponentProps> {
  private static buildAddMetricOptions(language: LanguageMode) {
    return analysisMetricGroupOrder.flatMap((group) =>
      analysisMetrics
        .filter((metric) => metric.group === group)
        .map((metric) => {
          const groupLabel = getMetricGroupLabel(group, language);
          const label = getMetricLabel(metric, language);
          return {
            description: `${groupLabel} · ${getMetricDescription(metric, language)}`,
            id: metric.id,
            label,
            textValue: `${groupLabel} ${label}`,
          };
        }),
    );
  }
  private getWidgets() {
    return this.props.items.map((item) => item.widget);
  }

  private replaceAt(index: number, widget: AnalysisWidgetModel) {
    this.props.onCommit(
      this.getWidgets().map((item, itemIndex) =>
        itemIndex === index ? widget : item,
      ),
    );
  }

  private handleAddMetric = (metricId: string | number | (string | number)[] | null) => {
    if (typeof metricId !== "string") {
      return;
    }

    const widget = createAnalysisWidget(metricId);

    if (widget) {
      this.props.onCommit([...this.getWidgets(), widget]);
    }
  };

  private handleChangeMetric = (index: number, metricId: string) => {
    const metric = getAnalysisMetric(metricId);

    if (!metric) {
      return;
    }

    this.replaceAt(index, {
      metricId: metric.id,
      chartType: getDefaultChartType(metric),
      span: this.getWidgets()[index]?.span ?? defaultWidgetSpan(metric.id),
    });
  };

  private handleChangeChartType = (
    index: number,
    chartType: AnalysisChartType,
  ) => {
    const widget = this.getWidgets()[index];

    if (widget) {
      this.replaceAt(index, { ...widget, chartType });
    }
  };

  private handleToggleSpan = (index: number) => {
    const widget = this.getWidgets()[index];

    if (widget) {
      this.replaceAt(index, { ...widget, span: widget.span === 2 ? 1 : 2 });
    }
  };

  private handleMove = (index: number, offset: number) => {
    const widgets = this.getWidgets();
    const target = index + offset;

    if (target < 0 || target >= widgets.length) {
      return;
    }

    [widgets[index], widgets[target]] = [widgets[target], widgets[index]];
    this.props.onCommit(widgets);
  };

  private handleRemove = (index: number) => {
    this.props.onCommit(
      this.getWidgets().filter((_, itemIndex) => itemIndex !== index),
    );
  };

  private handleApplyPreset = (preset: AnalysisPresetModel) => {
    this.props.onCommit(preset.widgets);
  };

  private handleClearAll = () => {
    this.props.onCommit([]);
  };

  private renderGrid() {
    const { isPending, items, language } = this.props;

    return (
      <div
        aria-busy={isPending}
        className="grid min-w-0 grid-cols-1 gap-4 xl:grid-cols-2"
      >
        {items.map((item, index) => {
          const metric = getAnalysisMetric(item.widget.metricId);

          if (!metric) {
            return null;
          }

          return (
            <AnalysisWidgetCard
              key={`${index}-${item.widget.metricId}`}
              canMoveLeft={index > 0}
              canMoveRight={index < items.length - 1}
              dataset={item.dataset}
              index={index}
              isPending={isPending}
              language={language}
              metric={metric}
              widget={item.widget}
              onChangeChartType={this.handleChangeChartType}
              onChangeMetric={this.handleChangeMetric}
              onMove={this.handleMove}
              onRemove={this.handleRemove}
              onToggleSpan={this.handleToggleSpan}
            />
          );
        })}
      </div>
    );
  }

  render() {
    const { currentSearch, isPending, items, language, savedViews } = this.props;
    const t = getDictionary(language).analysis.workspaceBar;

    return (
      <div className="flex min-w-0 flex-col gap-5">
        <AnalysisWorkspaceBar
          language={language}
          maxWidgets={maxAnalysisWidgets}
          widgetCount={items.length}
          onClearAll={this.handleClearAll}
        >
          <Autocomplete
            bordered
            borderColor="separator"
            borderRadius="lg"
            className="min-w-0 lg:w-72"
            isDisabled={items.length >= maxAnalysisWidgets}
            label={t.addChart}
            options={WorkspaceComponent.buildAddMetricOptions(language)}
            placeholder={t.addChartPlaceholder}
            searchPlaceholder={language === "th" ? "ค้นหากราฟ…" : "Search charts…"}
            value={null}
            triggerClassName="bg-field-background"
            onChange={this.handleAddMetric}
          />

          <AnalysisSavedViews
            currentSearch={currentSearch}
            deleteView={this.props.deleteView}
            isDisabled={isPending}
            language={language}
            savedViews={savedViews}
            saveView={this.props.saveView}
          />
        </AnalysisWorkspaceBar>

        {items.length === 0 ? (
          <AnalysisEmptyState
            language={language}
            onApplyPreset={this.handleApplyPreset}
          />
        ) : (
          this.renderGrid()
        )}

      </div>
    );
  }
}

// Widgets live in the URL, so the server can load exactly the metrics on screen
// and a saved view is just a query string.
export class AnalysisWorkspace extends Component<AnalysisWorkspaceProps, { items: AnalysisWidgetView[]; isPending: boolean }> {
  static contextType = DashboardNavigationContext;
  declare context: DashboardNavigation | null;
  state = { items: this.props.items, isPending: false };

  componentDidUpdate(prevProps: AnalysisWorkspaceProps) {
    if (prevProps.items !== this.props.items) {
      this.setState({ items: this.props.items, isPending: false });
    }
  }

  private handleCommit = (widgets: AnalysisWidgetModel[]) => {
    // Reflect edits immediately. Reuse data for an existing metric while the
    // server loads any newly added metric and confirms the URL change.
    const nextItems = widgets.map((widget) => ({
      widget,
      dataset:
        this.state.items.find((item) => item.widget.metricId === widget.metricId)
          ?.dataset ?? null,
    }));

    const navigation = this.context;
    const nextQuery = buildAnalysisQuery(widgets, new URLSearchParams(navigation?.searchParams));
    const currentSearch = navigation?.searchParams.toString() ?? "";
    this.setState({ items: nextItems, isPending: nextQuery !== (currentSearch ? `?${currentSearch}` : "") });
    navigation?.router.replace(
      `${navigation.pathname}${nextQuery}`,
      { scroll: false },
    );
  };

  render() {
    return (
      <WorkspaceComponent
        {...this.props}
        items={this.state.items}
        currentSearch={this.context?.searchParams.toString() ?? ""}
        isPending={this.state.isPending}
        onCommit={this.handleCommit}
      />
    );
  }
}
