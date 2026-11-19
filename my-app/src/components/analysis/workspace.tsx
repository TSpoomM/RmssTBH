"use client";

import type { AnalysisChartType } from "@/src/core/models/analysis";
import type {
  AnalysisPresetModel,
  AnalysisViewModel,
  AnalysisWidgetModel,
  AnalysisWidgetView,
} from "@/src/core/models/analysis";
import type { LanguageMode } from "@/src/lib/navigation";

import { Component } from "react";
import { Download, Plus, Presentation } from "lucide-react";

import { Button } from "../ui/button";

import {
  AnalysisSavedViews,
  type AnalysisSavedViewActions,
} from "@/src/components/analysis/savedViews";
import { AnalysisWidgetCard } from "@/src/components/analysis/widgetCard";
import {
  AnalysisWidgetEditor,
  type AnalysisFilterChoices,
} from "@/src/components/analysis/widgetEditor";
import {
  AnalysisEmptyState,
  AnalysisWorkspaceBar,
} from "@/src/components/analysis/workspaceParts";
import { getPresetLabel } from "@/src/components/analysis/presetPresentation";
import { SearchSelect } from "@/src/components/analysis/searchSelect";
import {
  DashboardNavigationContext,
  type DashboardNavigation,
} from "@/src/components/ui/dashboardNavigationContext";
import { analysisPresets } from "@/src/core/domain/analysis/presets";
import { customMetricId } from "@/src/core/domain/analysis/builder";
import { getDictionary } from "@/src/i18n/dictionary";
import {
  createAnalysisWidget,
  getWidgetDataKey,
  maxAnalysisWidgets,
  presetToWidgets,
  resolveWidgetMetric,
} from "@/src/core/domain/analysis/widgets";
import { buildAnalysisQuery } from "@/src/lib/analysisQuery";

type AnalysisWorkspaceProps = AnalysisSavedViewActions & {
  choices: AnalysisFilterChoices;
  items: AnalysisWidgetView[];
  language: LanguageMode;
  savedViews: AnalysisViewModel[];
};

type WorkspaceComponentProps = AnalysisWorkspaceProps & {
  currentSearch: string;
  isPending: boolean;
  onCommit: (widgets: AnalysisWidgetModel[]) => void;
};

type EditorState = {
  /** Where the edited widget sits; absent while creating a new one. */
  index?: number;
  widget: AnalysisWidgetModel;
};

type WorkspaceState = {
  editor: EditorState | null;
  dragFrom: number | null;
  dragOver: number | null;
  /** Remounts the preset picker so it is empty again after each pick. */
  presetPickerKey: number;
};

// A new chart starts as volume by month, put together in the builder.
const newChart = () =>
  createAnalysisWidget(customMetricId, {
    query: {
      values: [{ measure: "tons", kind: "column", axis: "left" }],
      by: "month",
    },
  })!;

class WorkspaceComponent extends Component<
  WorkspaceComponentProps,
  WorkspaceState
> {
  state: WorkspaceState = {
    editor: null,
    dragFrom: null,
    dragOver: null,
    presetPickerKey: 0,
  };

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

  private moveTo(from: number, to: number) {
    const widgets = this.getWidgets();

    if (from === to || to < 0 || to >= widgets.length) {
      return;
    }

    const [widget] = widgets.splice(from, 1);

    widgets.splice(to, 0, widget);
    this.props.onCommit(widgets);
  }

  private handleEditorSubmit = (widget: AnalysisWidgetModel) => {
    const { editor } = this.state;

    if (editor?.index === undefined) {
      this.props.onCommit([...this.getWidgets(), widget]);
    } else {
      this.replaceAt(editor.index, widget);
    }

    this.setState({ editor: null });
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

  private handleDuplicate = (index: number) => {
    const widgets = this.getWidgets();

    if (widgets.length < maxAnalysisWidgets) {
      widgets.splice(index + 1, 0, structuredClone(widgets[index]));
      this.props.onCommit(widgets);
    }
  };

  private handleRemove = (index: number) => {
    this.props.onCommit(
      this.getWidgets().filter((_, itemIndex) => itemIndex !== index),
    );
  };

  private handleDrop = (index: number) => {
    const { dragFrom } = this.state;

    if (dragFrom !== null) {
      this.moveTo(dragFrom, index);
    }

    this.setState({ dragFrom: null, dragOver: null });
  };

  private handleApplyPreset = (preset: AnalysisPresetModel) => {
    this.props.onCommit(
      [...this.getWidgets(), ...presetToWidgets(preset.widgets)].slice(
        0,
        maxAnalysisWidgets,
      ),
    );
  };

  private handlePickPreset = (presetId: string) => {
    const preset = analysisPresets.find((item) => item.id === presetId);

    if (preset) {
      this.handleApplyPreset(preset);
    }

    this.setState(({ presetPickerKey }) => ({
      presetPickerKey: presetPickerKey + 1,
    }));
  };

  private renderGrid() {
    const { isPending, items, language } = this.props;
    const { dragFrom, dragOver } = this.state;

    return (
      <div
        aria-busy={isPending}
        className="grid min-w-0 grid-cols-1 gap-4 xl:grid-cols-6"
      >
        {items.map((item, index) => {
          const metric = resolveWidgetMetric(item.widget);

          if (!metric) {
            return null;
          }

          return (
            <AnalysisWidgetCard
              key={`${index}-${getWidgetDataKey(item.widget)}`}
              canDuplicate={items.length < maxAnalysisWidgets}
              dataset={item.dataset}
              index={index}
              isDragging={dragFrom === index}
              isDropTarget={
                dragFrom !== null && dragOver === index && dragFrom !== index
              }
              isPending={isPending}
              language={language}
              metric={metric}
              widget={item.widget}
              onChangeChartType={this.handleChangeChartType}
              onDragEnd={() =>
                this.setState({ dragFrom: null, dragOver: null })
              }
              onDragEnter={(dragOver) => this.setState({ dragOver })}
              onDragStart={(dragFrom) => this.setState({ dragFrom })}
              onDrop={this.handleDrop}
              onDuplicate={this.handleDuplicate}
              onEdit={(editIndex) =>
                this.setState({
                  editor: { index: editIndex, widget: item.widget },
                })
              }
              onMove={(from, offset) => this.moveTo(from, from + offset)}
              onRemove={this.handleRemove}
            />
          );
        })}
      </div>
    );
  }

  render() {
    const { choices, currentSearch, isPending, items, language, savedViews } =
      this.props;
    const { editor, presetPickerKey } = this.state;
    const t = getDictionary(language).analysis;
    const reportsText = getDictionary(language).pages.reports;
    const isFull = items.length >= maxAnalysisWidgets;

    return (
      <div className="flex min-w-0 flex-col gap-5">
        <AnalysisWorkspaceBar
          language={language}
          maxWidgets={maxAnalysisWidgets}
          widgetCount={items.length}
          onClearAll={() => this.props.onCommit([])}
        >
          <div className="flex flex-wrap items-end gap-3">
            <Button
              className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-accent px-4 text-sm font-bold text-accent-foreground disabled:opacity-40"
              isDisabled={isFull}
              onClick={() => this.setState({ editor: { widget: newChart() } })}
            >
              <Plus size={17} />
              {t.workspaceBar.addChart}
            </Button>
            {items.length > 0 ? (
              // The same query as the page: its filter and its widgets.
              <a
                download
                aria-disabled={isPending}
                className="inline-flex h-10 items-center justify-center gap-2 rounded-lg border border-accent px-4 text-sm font-bold text-accent transition-colors hover:bg-accent-soft aria-disabled:pointer-events-none aria-disabled:opacity-40"
                href={`/api/analysis/export${currentSearch ? `?${currentSearch}` : ""}`}
              >
                <Download size={17} />
                {t.workspaceBar.exportExcel}
              </a>
            ) : null}
            {items.length > 0 ? (
              // The same charts as 16:9 slides, to save as a PDF.
              <a
                aria-disabled={isPending}
                className="inline-flex h-10 items-center justify-center gap-2 rounded-lg border border-accent px-4 text-sm font-bold text-accent transition-colors hover:bg-accent-soft aria-disabled:pointer-events-none aria-disabled:opacity-40"
                href={`/slides?${currentSearch ? `${currentSearch}&` : ""}print=1`}
                rel="noopener noreferrer"
                target="_blank"
                title={reportsText.pdfHint}
              >
                <Presentation size={17} />
                {reportsText.pdf}
              </a>
            ) : null}
            {items.length > 0 ? (
              <SearchSelect
                key={presetPickerKey}
                bordered
                aria-label={t.workspaceBar.addPreset}
                borderColor="separator"
                borderRadius="lg"
                className="w-56"
                isDisabled={isFull}
                language={language}
                options={analysisPresets.map((preset) => ({
                  id: preset.id,
                  label: getPresetLabel(preset, language),
                  description: t.workspaceBar.presetAdded(
                    preset.widgets.length,
                  ),
                }))}
                placeholder={t.workspaceBar.addPreset}
                triggerClassName="bg-field-background h-10"
                onSelectionChange={this.handlePickPreset}
              />
            ) : null}
          </div>

          <AnalysisSavedViews
            currentSearch={currentSearch}
            deleteView={this.props.deleteView}
            isDisabled={isPending}
            language={language}
            saveView={this.props.saveView}
            savedViews={savedViews}
          />
        </AnalysisWorkspaceBar>

        {editor ? (
          <AnalysisWidgetEditor
            choices={choices}
            filterQuery={currentSearch}
            language={language}
            mode={editor.index === undefined ? "create" : "edit"}
            widget={editor.widget}
            onCancel={() => this.setState({ editor: null })}
            onSubmit={this.handleEditorSubmit}
          />
        ) : null}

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

// Widgets live in the URL, so the server can load exactly the data on screen
// and a saved view is just a query string.
export class AnalysisWorkspace extends Component<
  AnalysisWorkspaceProps,
  { items: AnalysisWidgetView[]; isPending: boolean }
> {
  static contextType = DashboardNavigationContext;
  declare context: DashboardNavigation | null;
  state = { items: this.props.items, isPending: false };

  componentDidUpdate(prevProps: AnalysisWorkspaceProps) {
    if (prevProps.items !== this.props.items) {
      this.setState({ items: this.props.items, isPending: false });
    }
  }

  private handleCommit = (widgets: AnalysisWidgetModel[]) => {
    // Reflect edits immediately. Reuse data for a widget whose data is
    // unchanged while the server loads the rest and confirms the URL change.
    const nextItems = widgets.map((widget) => ({
      widget,
      dataset:
        this.state.items.find(
          (item) => getWidgetDataKey(item.widget) === getWidgetDataKey(widget),
        )?.dataset ?? null,
    }));

    const navigation = this.context;
    const nextQuery = buildAnalysisQuery(
      widgets,
      new URLSearchParams(navigation?.searchParams),
    );
    const currentSearch = navigation?.searchParams.toString() ?? "";

    this.setState({
      items: nextItems,
      isPending: nextQuery !== (currentSearch ? `?${currentSearch}` : ""),
    });
    navigation?.router.replace(`${navigation.pathname}${nextQuery}`, {
      scroll: false,
    });
  };

  render() {
    return (
      <WorkspaceComponent
        {...this.props}
        currentSearch={this.context?.searchParams.toString() ?? ""}
        isPending={this.state.isPending}
        items={this.state.items}
        onCommit={this.handleCommit}
      />
    );
  }
}
