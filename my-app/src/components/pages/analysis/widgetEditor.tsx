"use client";

import type {
  AnalysisChartType,
  AnalysisDataset,
  AnalysisDimension,
  AnalysisMeasure,
  AnalysisWidgetModel,
  AnalysisWidgetSettings,
} from "@/src/core/models/analysis";
import type {
  AnalysisQuery,
  BuildMeasure,
  BuildValue,
} from "@/src/core/domain/analysis/builder";
import type { LanguageMode } from "@/src/lib/navigation";

import { Component } from "react";
import { Plus, X } from "lucide-react";

import { chartDimensionOptions } from "@/src/components/pages/analysis/chartBuilderOptions";
import { SearchSelect } from "@/src/components/pages/analysis/searchSelect";
import {
  ChartPicker,
  DimensionSelect,
  OwnFilterNotice,
  PeriodPicker,
  Step,
  ValueRow,
  ValueSwatch,
} from "@/src/components/pages/analysis/widgetEditorFields";
import {
  chartPickOf,
  chartPicks,
  defaultQuery,
  queryOfCatalog,
  specialOptions,
  specialPrefix,
  whyNotPick,
  type ChartPick,
} from "@/src/components/pages/analysis/widgetEditorModel";
import {
  WidgetPreview,
  type WidgetPreviewData,
} from "@/src/components/pages/analysis/widgetEditorPreview";
import {
  DisplaySection,
  LayoutSection,
  type AnalysisFilterChoices,
} from "@/src/components/pages/analysis/widgetEditorSections";
import { Button } from "@/src/components/ui/button";
import {
  buildMeasures,
  customMetricId,
  fitQuery,
  maxValues,
  newValue,
} from "@/src/core/domain/analysis/builder";
import {
  findAnalysisMetric,
  getMeasureDimensions,
  getMetricChartTypes,
} from "@/src/core/domain/analysis/metrics";
import {
  createAnalysisWidget,
  getMetricSplits,
  hasOwnPeriod,
  maxAnalysisTitleLength,
  resolveWidgetMetric,
  weeklyDefaultMonths,
} from "@/src/core/domain/analysis/widgets";
import { getDictionary } from "@/src/i18n/dictionary";
import {
  serializeAnalysisWidget,
  widgetParamKey,
} from "@/src/lib/analysisQuery";
import { Modal } from "@/src/components/ui/modal";

export type { AnalysisFilterChoices } from "@/src/components/pages/analysis/widgetEditorSections";

type AnalysisWidgetEditorProps = {
  choices: AnalysisFilterChoices;
  language: LanguageMode;
  mode: "create" | "edit";
  widget: AnalysisWidgetModel;
  /** The page's filter as a query string without its widgets, for the preview. */
  filterQuery: string;
  onCancel: () => void;
  onSubmit: (widget: AnalysisWidgetModel) => void;
};

type AnalysisWidgetEditorState = {
  draft: AnalysisWidgetModel;
  targetText: string;
  preview: WidgetPreviewData;
};

// How long the editor waits after a change before loading the preview.
const previewDelay = 350;

// One editor for adding and changing a chart: pick the chart type, what
// runs along the X axis, the values up the Y axis (as many as needed, each
// as bars or a line on the left or right axis), and what to split one value
// by; or pick a ready-made metric. A live preview sits beside it.
//
// This class holds the chart being set up and every change to it; its
// fields (widgetEditorFields), preview (widgetEditorPreview) and rules
// (widgetEditorModel) live apart.
export class AnalysisWidgetEditor extends Component<
  AnalysisWidgetEditorProps,
  AnalysisWidgetEditorState
> {
  state: AnalysisWidgetEditorState = {
    draft: this.props.widget,
    targetText: this.props.widget.settings.target?.toString() ?? "",
    preview: { status: "loading", dataset: null },
  };

  private previewTimer?: number;
  private previewRequest?: AbortController;
  private previewKey = "";

  componentDidMount() {
    this.loadPreview();
  }

  componentDidUpdate() {
    this.loadPreview();
  }

  componentWillUnmount() {
    window.clearTimeout(this.previewTimer);
    this.previewRequest?.abort();
  }

  // Loads the chart's data for the preview whenever what it shows changes,
  // a moment after the last change.
  private loadPreview() {
    const serialized = serializeAnalysisWidget(this.state.draft);

    if (serialized === this.previewKey) return;
    this.previewKey = serialized;
    window.clearTimeout(this.previewTimer);
    this.previewRequest?.abort();
    this.setState(({ preview }) => ({
      preview: { status: "loading", dataset: preview.dataset },
    }));
    this.previewTimer = window.setTimeout(() => {
      const params = new URLSearchParams(this.props.filterQuery);
      const request = new AbortController();

      params.delete(widgetParamKey);
      params.append(widgetParamKey, serialized);
      this.previewRequest = request;
      fetch(`/api/analysis/preview?${params}`, { signal: request.signal })
        .then((response) => {
          if (!response.ok) throw new Error(String(response.status));

          return response.json() as Promise<{
            dataset: AnalysisDataset | null;
          }>;
        })
        .then(({ dataset }) => {
          if (this.previewKey === serialized) {
            this.setState({ preview: { status: "ready", dataset } });
          }
        })
        .catch((error: unknown) => {
          if ((error as Error).name === "AbortError") return;
          if (this.previewKey === serialized) {
            this.setState({ preview: { status: "error", dataset: null } });
          }
        });
    }, previewDelay);
  }

  private getMetric() {
    return resolveWidgetMetric(this.state.draft)!;
  }

  private isBuilt() {
    return this.state.draft.metricId === customMetricId;
  }

  private getQuery() {
    return this.state.draft.query ?? defaultQuery;
  }

  private setSettings = (settings: Partial<AnalysisWidgetSettings>) => {
    this.setState(({ draft }) => ({
      draft: { ...draft, settings: { ...draft.settings, ...settings } },
    }));
  };

  private setFilter = (filter: AnalysisWidgetSettings["filter"]) => {
    this.setSettings({ filter });
  };

  private setSpan = (span: AnalysisWidgetModel["span"]) => {
    this.setState(({ draft }) => ({ draft: { ...draft, span } }));
  };

  // A new query, drawn as `chartType` where it fits (else its default).
  private setQuery(
    next: AnalysisQuery,
    chartType: AnalysisChartType = this.state.draft.chartType,
  ) {
    const { draft } = this.state;
    let query = next;

    // Jan–Dec only makes sense split by year.
    if (
      next.by === "monthOfYear" &&
      draft.query?.by !== "monthOfYear" &&
      !next.split &&
      next.values.length === 1
    ) {
      query = { ...next, split: "year" };
    }
    const widget = createAnalysisWidget(customMetricId, {
      query: fitQuery(query),
      // Several values as plain bars or lines are drawn as a combo, which
      // draws each value its own way; any other type stays as picked.
      chartType:
        query.values.length > 1 &&
        (chartType === "column" || chartType === "line")
          ? "combo"
          : chartType,
      span: draft.span,
      // A weekly chart starts at the latest months, so it is not hundreds
      // of weeks long; a period already chosen is kept.
      settings:
        next.by === "week" &&
        draft.query?.by !== "week" &&
        !hasOwnPeriod(draft.settings.filter)
          ? {
              ...draft.settings,
              filter: {
                ...draft.settings.filter,
                lastMonths: weeklyDefaultMonths,
              },
            }
          : draft.settings,
    });

    if (widget) this.setState({ draft: widget });
  }

  private setValues = (values: BuildValue[], chartType?: AnalysisChartType) => {
    const query = this.getQuery();

    this.setQuery(
      { ...query, values, ...(values.length > 1 ? { split: undefined } : {}) },
      chartType ??
        (values.length === 1 && this.state.draft.chartType === "combo"
          ? values[0].kind
          : undefined),
    );
  };

  private whyNot = (pick: ChartPick) =>
    this.isBuilt()
      ? whyNotPick(
          pick,
          this.getQuery(),
          getDictionary(this.props.language).analysis.builder.unavailable,
        )
      : null;

  private pickChart = (pick: ChartPick) => {
    if (!this.isBuilt()) {
      this.setState(({ draft }) => ({ draft: { ...draft, chartType: pick } }));

      return;
    }
    const query = this.getQuery();
    const { values } = query;

    if (pick === "combo") {
      // Bars of the first value and a line of a second, added if missing.
      const second =
        values[1] ??
        newValue(values[0].measure === "drc" ? "tons" : "drc", 1, values[0]);

      this.setValues([
        { ...values[0], kind: "column" },
        { ...second, kind: "line" },
        ...values.slice(2),
      ]);

      return;
    }
    if ((pick === "column" || pick === "line") && values.length > 1) {
      this.setValues(values.map((value) => ({ ...value, kind: pick })));

      return;
    }
    this.setQuery(
      {
        ...query,
        values: values.map((value) => ({
          ...value,
          kind: pick === "line" ? "line" : "column",
        })),
      },
      pick,
    );
  };

  private useCatalogMetric(
    measure: AnalysisMeasure,
    dimension: AnalysisDimension,
  ) {
    const metric = findAnalysisMetric(measure, dimension);
    const { draft } = this.state;
    const widget =
      metric &&
      createAnalysisWidget(metric.id, {
        chartType: draft.chartType,
        settings: draft.settings,
        span: draft.span,
      });

    if (widget) this.setState({ draft: widget });
  }

  // Draws a ready-made metric, compared by what the chart is compared by
  // where that metric can be, else by its first dimension.
  private useSpecial = (measure: string) => {
    const special = measure as AnalysisMeasure;
    const dimensions = getMeasureDimensions(special);
    const current = this.getMetric().dimension;

    this.useCatalogMetric(
      special,
      dimensions.includes(current) ? current : dimensions[0],
    );
  };

  // Back to a value the builder puts together, keeping the X axis where it
  // can.
  private useBuilt(measure: BuildMeasure) {
    const metric = this.getMetric();
    const by =
      queryOfCatalog("volume", metric.dimension)?.by ?? defaultQuery.by;

    this.setQuery({ values: [newValue(measure, 0)], by });
  }

  private handleTarget = (text: string) => {
    const value = Number(text);

    this.setState({ targetText: text });
    this.setSettings({
      target: text.trim() && Number.isFinite(value) ? value : undefined,
    });
  };

  // Saves the chart. A chart's own filter is no longer set here, but one
  // set before is kept (a template may compare years by it) until cleared.
  private handleSubmit = () => {
    const { draft } = this.state;
    const title = draft.settings.title?.trim().slice(0, maxAnalysisTitleLength);

    this.props.onSubmit({
      ...draft,
      settings: { ...draft.settings, title: title || undefined },
    });
  };

  // Steps 2–4 for a ready-made metric: its own X axis choices, a single
  // value, and its own splits.
  private renderCatalogSteps() {
    const { language } = this.props;
    const t = getDictionary(language).analysis;
    const b = t.builder;
    const metric = this.getMetric();
    const splits = getMetricSplits(metric);
    const { draft } = this.state;

    return (
      <>
        <Step number={2} title={b.stepX}>
          <SearchSelect
            bordered
            aria-label={b.stepX}
            borderColor="separator"
            borderRadius="lg"
            language={language}
            options={chartDimensionOptions(metric.measure, language)}
            selectedKey={metric.dimension}
            triggerClassName="h-11 bg-field-background font-semibold"
            onSelectionChange={(dimension) =>
              this.useCatalogMetric(
                metric.measure,
                dimension as AnalysisDimension,
              )
            }
          />
        </Step>
        <Step hint={b.specialHint} number={3} title={b.stepY}>
          <div className="flex items-center gap-2 rounded-xl border border-separator/80 bg-surface-secondary/40 p-2">
            <ValueSwatch index={0} />
            <div className="min-w-0 flex-1">
              <SearchSelect
                bordered
                aria-label={b.value(1)}
                borderColor="separator"
                borderRadius="lg"
                language={language}
                options={[
                  ...buildMeasures.map((id) => ({
                    id,
                    label: b.measures[id],
                  })),
                  ...specialOptions(t),
                ]}
                selectedKey={`${specialPrefix}${metric.measure}`}
                triggerClassName="h-9 bg-surface font-semibold"
                onSelectionChange={(measure) =>
                  measure.startsWith(specialPrefix)
                    ? this.useSpecial(measure.slice(specialPrefix.length))
                    : this.useBuilt(measure as BuildMeasure)
                }
              />
            </div>
          </div>
        </Step>
        {splits.length > 1 ? (
          <Step number={4} title={b.stepSplit}>
            <SearchSelect
              bordered
              aria-label={b.stepSplit}
              borderColor="separator"
              borderRadius="lg"
              language={language}
              options={splits.map((id) => ({ id, label: t.splits[id] }))}
              selectedKey={draft.settings.split}
              triggerClassName="h-11 bg-field-background font-semibold"
              onSelectionChange={(split) =>
                this.setSettings({
                  split: split as AnalysisWidgetSettings["split"],
                })
              }
            />
          </Step>
        ) : null}
      </>
    );
  }

  // Steps 2–4 for a built chart: the X axis and the chart's period, the
  // values up the Y axis, and what to split a single value by.
  private renderBuiltSteps() {
    const { language, choices } = this.props;
    const b = getDictionary(language).analysis.builder;
    const query = this.getQuery();
    const { values } = query;
    const unused = buildMeasures.find(
      (measure) => !values.some((value) => value.measure === measure),
    );

    return (
      <>
        <Step hint={b.yearCompareHint} number={2} title={b.stepX}>
          <DimensionSelect
            label={b.stepX}
            language={language}
            value={query.by}
            onChange={(by) => by && this.setQuery({ ...query, by })}
          />
          <PeriodPicker
            dateRange={choices.dateRange}
            filter={this.state.draft.settings.filter}
            language={language}
            onFilter={this.setFilter}
          />
        </Step>
        <Step hint={b.stepYHint} number={3} title={b.stepY}>
          <div className="flex flex-col gap-2">
            {values.map((_, index) => (
              <ValueRow
                key={index}
                index={index}
                language={language}
                values={values}
                onSpecial={this.useSpecial}
                onValues={this.setValues}
              />
            ))}
          </div>
          {values.length < maxValues && unused ? (
            <Button.Native
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-dashed border-accent/60 py-2 text-sm font-semibold text-accent transition-colors hover:border-accent hover:bg-accent-soft"
              type="button"
              onClick={() =>
                this.setValues([
                  ...values,
                  newValue(unused, values.length, values[0]),
                ])
              }
            >
              <Plus size={15} />
              {b.addValue}
            </Button.Native>
          ) : null}
        </Step>
        <Step
          hint={values.length > 1 ? b.splitDisabled : b.splitHint}
          number={4}
          title={b.stepSplit}
        >
          <DimensionSelect
            disabled={values.length > 1}
            exclude={query.by}
            label={b.stepSplit}
            language={language}
            none={b.none}
            value={query.split}
            onChange={(split) => this.setQuery({ ...query, split })}
          />
        </Step>
      </>
    );
  }

  render() {
    const { language, mode, onCancel } = this.props;
    const t = getDictionary(language).analysis;
    const { draft, preview, targetText } = this.state;
    const metric = this.getMetric();
    const isBuilt = this.isBuilt();

    return (
      <Modal.Backdrop isOpen onOpenChange={(open) => !open && onCancel()}>
        <Modal.Container placement="center" scroll="inside" size="lg">
          <Modal.Dialog className="p-0 sm:max-w-6xl">
            <div className="flex min-h-0 flex-1 flex-col">
              <div className="flex shrink-0 items-start justify-between gap-3 border-b border-separator/70 px-4 py-4 sm:px-6">
                <Modal.Heading className="text-lg font-bold text-foreground">
                  {mode === "create"
                    ? t.editor.createTitle
                    : t.editor.editTitle}
                </Modal.Heading>
                <Button
                  aria-label={t.editor.close}
                  className="rounded-lg p-2 text-muted hover:bg-surface-secondary"
                  onClick={onCancel}
                >
                  <X size={18} />
                </Button>
              </div>
              <div className="grid min-h-0 flex-1 gap-5 overflow-y-auto bg-surface-secondary/50 px-4 py-4 sm:px-6 lg:grid-cols-[minmax(0,0.95fr)_minmax(0,1.2fr)]">
                <div className="flex min-w-0 flex-col gap-3">
                  <OwnFilterNotice
                    filter={draft.settings.filter}
                    language={language}
                    onFilter={this.setFilter}
                  />
                  <ChartPicker
                    current={chartPickOf(draft.chartType, this.getQuery())}
                    language={language}
                    picks={
                      isBuilt
                        ? chartPicks
                        : chartPicks.filter((pick) =>
                            getMetricChartTypes(metric).includes(pick),
                          )
                    }
                    whyNot={this.whyNot}
                    onPick={this.pickChart}
                  />
                  {isBuilt
                    ? this.renderBuiltSteps()
                    : this.renderCatalogSteps()}
                  <details className="group rounded-2xl border border-separator/70 bg-surface">
                    <summary className="cursor-pointer px-4 py-3 text-sm font-bold text-foreground">
                      {t.builder.advanced}
                    </summary>
                    <div className="flex flex-col gap-4 px-4 pb-4">
                      <DisplaySection
                        language={language}
                        metric={metric}
                        targetText={targetText}
                        widget={draft}
                        onSettings={this.setSettings}
                        onTarget={this.handleTarget}
                      />
                      <LayoutSection
                        language={language}
                        widget={draft}
                        onSettings={this.setSettings}
                        onSpan={this.setSpan}
                      />
                    </div>
                  </details>
                </div>
                <div className="min-w-0 lg:sticky lg:top-0 lg:self-start">
                  <WidgetPreview
                    language={language}
                    metric={metric}
                    preview={preview}
                    query={isBuilt ? this.getQuery() : null}
                    widget={draft}
                  />
                </div>
              </div>
              <div className="flex shrink-0 justify-end gap-3 border-t border-separator/70 px-4 py-4 sm:px-6">
                <Button borderRadius="lg" variant="outline" onClick={onCancel}>
                  {t.editor.cancel}
                </Button>
                <Button
                  borderRadius="lg"
                  className="font-bold"
                  variant="primary"
                  onClick={this.handleSubmit}
                >
                  {mode === "create" ? t.editor.add : t.editor.save}
                </Button>
              </div>
            </div>
          </Modal.Dialog>
        </Modal.Container>
      </Modal.Backdrop>
    );
  }
}
