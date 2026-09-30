"use client";

import { Component, useTransition } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import clsx from "clsx";

import { AnalysisSavedViews } from "@/src/components/analysis/analysisSavedViews";
import { AnalysisWidgetCard } from "@/src/components/analysis/analysisWidgetCard";
import {
  AnalysisEmptyState,
  AnalysisWorkspaceBar,
} from "@/src/components/analysis/analysisWorkspaceParts";
import { Select } from "@/src/components/ui/select";
import { Toast } from "@/src/components/ui/toast";
import {
  analysisMetricGroupLabels,
  analysisMetricGroupOrder,
  analysisMetrics,
  getAnalysisMetric,
  getDefaultChartType,
  type AnalysisChartType,
} from "@/src/core/models/analysis/analysisMetric.model";
import type {
  AnalysisPresetModel,
  AnalysisViewModel,
  AnalysisWidgetModel,
  AnalysisWidgetView,
} from "@/src/core/models/analysis/analysisWidget.model";
import {
  buildAnalysisQuery,
  createAnalysisWidget,
  defaultWidgetSpan,
  maxAnalysisWidgets,
} from "@/src/lib/analysisWidgets";

type AnalysisWorkspaceProps = {
  items: AnalysisWidgetView[];
  savedViews: AnalysisViewModel[];
};

type WorkspaceComponentProps = AnalysisWorkspaceProps & {
  currentSearch: string;
  isPending: boolean;
  onCommit: (widgets: AnalysisWidgetModel[]) => void;
};

const addMetricKey = "__add__";

const addMetricOptions = [
  { id: addMetricKey, label: "เพิ่มกราฟ…" },
  ...analysisMetricGroupOrder.flatMap((group) =>
    analysisMetrics
      .filter((metric) => metric.group === group)
      .map((metric) => ({
        description: `${analysisMetricGroupLabels[group]} · ${metric.description}`,
        id: metric.id,
        label: metric.label,
        textValue: `${analysisMetricGroupLabels[group]} ${metric.label}`,
      })),
  ),
];

class WorkspaceComponent extends Component<WorkspaceComponentProps> {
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

  private handleAddMetric = (metricId: string) => {
    if (metricId === addMetricKey) {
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
    const { isPending, items } = this.props;

    return (
      <div
        aria-busy={isPending}
        className={clsx(
          "grid min-w-0 grid-cols-1 gap-4 transition-opacity duration-200 xl:grid-cols-2",
          isPending && "pointer-events-none opacity-50",
        )}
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
    const { currentSearch, isPending, items, savedViews } = this.props;

    return (
      <div className="flex min-w-0 flex-col gap-5">
        <AnalysisWorkspaceBar
          isPending={isPending}
          maxWidgets={maxAnalysisWidgets}
          widgetCount={items.length}
          onClearAll={this.handleClearAll}
        >
          <Select
            bordered
            borderColor="separator"
            borderRadius="lg"
            className="min-w-0 lg:w-72"
            isDisabled={isPending || items.length >= maxAnalysisWidgets}
            label="เพิ่มกราฟ"
            options={addMetricOptions}
            selectedKey={addMetricKey}
            triggerClassName="bg-field-background"
            onSelectionChange={this.handleAddMetric}
          />

          <AnalysisSavedViews
            currentSearch={currentSearch}
            isDisabled={isPending}
            savedViews={savedViews}
          />
        </AnalysisWorkspaceBar>

        {items.length === 0 ? (
          <AnalysisEmptyState
            isPending={isPending}
            onApplyPreset={this.handleApplyPreset}
          />
        ) : (
          this.renderGrid()
        )}

        <Toast />
      </div>
    );
  }
}

// Widgets live in the URL, so the server can load exactly the metrics on screen
// and a saved view is just a query string.
export function AnalysisWorkspace(props: AnalysisWorkspaceProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [isPending, startTransition] = useTransition();

  const handleCommit = (widgets: AnalysisWidgetModel[]) => {
    startTransition(() => {
      router.replace(
        `${pathname}${buildAnalysisQuery(widgets, new URLSearchParams(searchParams))}`,
        { scroll: false },
      );
    });
  };

  return (
    <WorkspaceComponent
      {...props}
      currentSearch={searchParams.toString()}
      isPending={isPending}
      onCommit={handleCommit}
    />
  );
}
