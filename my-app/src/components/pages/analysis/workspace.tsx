"use client";

import type {
  AnalysisCanvasModel,
  AnalysisChartType,
  AnalysisPresetModel,
  AnalysisViewModel,
  AnalysisWidgetModel,
  AnalysisWidgetView,
} from "@/src/core/models/analysis";
import type { LanguageMode } from "@/src/lib/navigation";

import { Component } from "react";
import { ChevronDown, Download, Plus, Sheet } from "lucide-react";

import { Button } from "@/src/components/ui/button";
import {
  AnalysisSavedViews,
  type AnalysisSavedViewActions,
} from "@/src/components/pages/analysis/savedViews";
import { AnalysisWidgetCard } from "@/src/components/pages/analysis/widgetCard";
import {
  AnalysisExportPreview,
  analysisExportKinds,
  exportKindIcons,
  type AnalysisExportKind,
} from "@/src/components/pages/analysis/exportPreview";
import {
  AnalysisWidgetEditor,
  type AnalysisFilterChoices,
} from "@/src/components/pages/analysis/widgetEditor";
import {
  AnalysisEmptyState,
  AnalysisWorkspaceBar,
} from "@/src/components/pages/analysis/workspaceParts";
import { getPresetLabel } from "@/src/components/pages/analysis/presetPresentation";
import { SearchSelect } from "@/src/components/pages/analysis/searchSelect";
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
import {
  buildAnalysisQuery,
  parseAnalysisCanvas,
} from "@/src/lib/analysisQuery";
import { searchParamsToRecord } from "@/src/lib/dashboard/filter";
import { defaultCanvas } from "@/src/core/domain/analysis/canvas";

type AnalysisWorkspaceProps = AnalysisSavedViewActions & {
  choices: AnalysisFilterChoices;
  items: AnalysisWidgetView[];
  language: LanguageMode;
  savedViews: AnalysisViewModel[];
  /** Admins and above make and change shared templates. */
  canManageShared: boolean;
  /** Super admins download every purchase line. */
  canExportRawData: boolean;
};

type WorkspaceComponentProps = AnalysisWorkspaceProps & {
  canvas: AnalysisCanvasModel;
  currentSearch: string;
  isPending: boolean;
  /** Charts changed (their data may too): the server loads what is new. */
  onCommit: (
    widgets: AnalysisWidgetModel[],
    canvas?: AnalysisCanvasModel,
  ) => void;
  /** Only the layout changed: kept in the URL, nothing to load. */
  onLayout: (
    widgets: AnalysisWidgetModel[],
    canvas: AnalysisCanvasModel,
  ) => void;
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
  /** The export format menu is open. */
  isExportMenuOpen: boolean;
  /** The export preview, with the format it exports as. */
  exportKind: AnalysisExportKind | null;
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
    isExportMenuOpen: false,
    exportKind: null,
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
      // Settings changed; its place in the export layout kept.
      this.replaceAt(editor.index, {
        ...widget,
        frame: this.getWidgets()[editor.index]?.frame,
      });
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

  // A copy has no place in the export layout yet: it is laid out for it.
  private handleDuplicate = (index: number) => {
    const widgets = this.getWidgets();

    if (widgets.length < maxAnalysisWidgets) {
      widgets.splice(index + 1, 0, {
        ...structuredClone(widgets[index]),
        frame: undefined,
      });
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

  // One export button: a menu of formats, each opening the preview.
  private renderExportMenu() {
    const { isPending, language } = this.props;
    const { isExportMenuOpen } = this.state;
    const t = getDictionary(language).analysis.exportPreview;

    return (
      <div
        className="relative"
        onBlur={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget as Node)) {
            this.setState({ isExportMenuOpen: false });
          }
        }}
      >
        <Button.Native
          aria-expanded={isExportMenuOpen}
          aria-haspopup="menu"
          className="inline-flex h-10 items-center justify-center gap-2 rounded-lg border border-accent px-4 text-sm font-bold text-accent transition-colors hover:bg-accent-soft disabled:opacity-40"
          disabled={isPending}
          type="button"
          onClick={() => this.setState({ isExportMenuOpen: !isExportMenuOpen })}
        >
          <Download size={17} />
          {t.button}
          <ChevronDown size={15} />
        </Button.Native>
        {isExportMenuOpen ? (
          <div
            className="absolute top-full left-0 z-40 mt-1.5 flex w-72 flex-col gap-0.5 rounded-xl border border-separator bg-surface p-1.5 shadow-[0_12px_32px_rgba(15,36,23,0.16)]"
            role="menu"
          >
            {analysisExportKinds.map((kind) => {
              const Icon = exportKindIcons[kind];

              return (
                <Button.Native
                  key={kind}
                  className="flex items-start gap-3 rounded-lg px-3 py-2.5 text-left hover:bg-accent-soft"
                  role="menuitem"
                  type="button"
                  onClick={() =>
                    this.setState({
                      isExportMenuOpen: false,
                      exportKind: kind,
                    })
                  }
                >
                  <Icon className="mt-0.5 shrink-0 text-accent" size={18} />
                  <span className="min-w-0">
                    <span className="block text-sm font-bold text-foreground">
                      {t.kinds[kind].label}
                    </span>
                    <span className="block text-xs text-muted">
                      {t.kinds[kind].menuHint}
                    </span>
                  </span>
                </Button.Native>
              );
            })}
            {/* Not a view of the charts: every line, under the page's
                filter; super admins only. */}
            {this.props.canExportRawData ? (
              <>
                <div className="my-1 h-px bg-separator/70" role="separator" />
                <a
                  download
                  className="flex items-start gap-3 rounded-lg px-3 py-2.5 text-left hover:bg-accent-soft"
                  href={`/api/export/lines${this.props.currentSearch ? `?${this.props.currentSearch}` : ""}`}
                  role="menuitem"
                  onClick={() => this.setState({ isExportMenuOpen: false })}
                >
                  <Sheet className="mt-0.5 shrink-0 text-accent" size={18} />
                  <span className="min-w-0">
                    <span className="block text-sm font-bold text-foreground">
                      {t.rawData.label}
                    </span>
                    <span className="block text-xs text-muted">
                      {t.rawData.menuHint}
                    </span>
                  </span>
                </a>
              </>
            ) : null}
          </div>
        ) : null}
      </div>
    );
  }

  render() {
    const {
      canvas,
      choices,
      currentSearch,
      isPending,
      items,
      language,
      savedViews,
      canManageShared,
    } = this.props;
    const { editor, exportKind, presetPickerKey } = this.state;
    const t = getDictionary(language).analysis;
    const isFull = items.length >= maxAnalysisWidgets;

    return (
      <div className="flex min-w-0 flex-col gap-5">
        <AnalysisWorkspaceBar
          language={language}
          maxWidgets={maxAnalysisWidgets}
          widgetCount={items.length}
          onClearAll={() => this.props.onCommit([], defaultCanvas)}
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
            {items.length > 0 ? this.renderExportMenu() : null}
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
            canManageShared={canManageShared}
            currentSearch={currentSearch}
            deleteView={this.props.deleteView}
            isDisabled={isPending}
            language={language}
            saveView={this.props.saveView}
            savedViews={savedViews}
            updateView={this.props.updateView}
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

        {exportKind && items.length > 0 ? (
          <AnalysisExportPreview
            canvas={canvas}
            currentSearch={currentSearch}
            isPending={isPending}
            items={items}
            kind={exportKind}
            language={language}
            onClose={() => this.setState({ exportKind: null })}
            onKindChange={(kind) => this.setState({ exportKind: kind })}
            onLayout={this.props.onLayout}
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
// and a saved view is just a query string. The canvas (where each chart
// sits, the texts, pages and theme) is in the URL too; changing only it
// rewrites the URL in place without loading anything.
export class AnalysisWorkspace extends Component<
  AnalysisWorkspaceProps,
  {
    items: AnalysisWidgetView[];
    isPending: boolean;
    canvas: AnalysisCanvasModel | null;
  }
> {
  static contextType = DashboardNavigationContext;
  declare context: DashboardNavigation | null;
  state = {
    items: this.props.items,
    isPending: false,
    canvas: null as AnalysisCanvasModel | null,
  };

  componentDidUpdate(prevProps: AnalysisWorkspaceProps) {
    // A new page from the server (a saved view, a filter): its URL is the
    // canvas again.
    if (prevProps.items !== this.props.items) {
      this.setState({
        items: this.props.items,
        isPending: false,
        canvas: null,
      });
    }
  }

  private getCanvas(): AnalysisCanvasModel {
    return (
      this.state.canvas ??
      parseAnalysisCanvas(
        searchParamsToRecord(
          new URLSearchParams(this.context?.searchParams.toString() ?? ""),
        ),
      )
    );
  }

  // The widgets with the data already on screen where theirs is unchanged.
  private reuseData(widgets: AnalysisWidgetModel[]) {
    return widgets.map((widget) => ({
      widget,
      dataset:
        this.state.items.find(
          (item) => getWidgetDataKey(item.widget) === getWidgetDataKey(widget),
        )?.dataset ?? null,
    }));
  }

  private handleCommit = (
    widgets: AnalysisWidgetModel[],
    canvas: AnalysisCanvasModel = this.getCanvas(),
  ) => {
    // Reflect edits immediately. Reuse data for a widget whose data is
    // unchanged while the server loads the rest and confirms the URL change.
    const navigation = this.context;
    const nextQuery = buildAnalysisQuery(
      widgets,
      new URLSearchParams(navigation?.searchParams),
      canvas,
    );
    const currentSearch = navigation?.searchParams.toString() ?? "";

    this.setState({
      items: this.reuseData(widgets),
      canvas,
      isPending: nextQuery !== (currentSearch ? `?${currentSearch}` : ""),
    });
    navigation?.router.replace(`${navigation.pathname}${nextQuery}`, {
      scroll: false,
    });
  };

  // Moving, resizing, texts, pages and theme: the same charts and data, so
  // only the URL is rewritten (saved views and exports read it).
  private handleLayout = (
    widgets: AnalysisWidgetModel[],
    canvas: AnalysisCanvasModel,
  ) => {
    const navigation = this.context;
    const nextQuery = buildAnalysisQuery(
      widgets,
      new URLSearchParams(navigation?.searchParams),
      canvas,
    );

    this.setState({ items: this.reuseData(widgets), canvas });
    window.history.replaceState(
      null,
      "",
      `${navigation?.pathname ?? window.location.pathname}${nextQuery}`,
    );
  };

  render() {
    return (
      <WorkspaceComponent
        {...this.props}
        canvas={this.getCanvas()}
        currentSearch={this.context?.searchParams.toString() ?? ""}
        isPending={this.state.isPending}
        items={this.state.items}
        onCommit={this.handleCommit}
        onLayout={this.handleLayout}
      />
    );
  }
}
