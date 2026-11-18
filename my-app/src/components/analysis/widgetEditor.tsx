"use client";

import type {
  AnalysisChartType,
  AnalysisDataset,
  AnalysisDimension,
  AnalysisMeasure,
} from "@/src/core/models/analysis";
import type {
  AnalysisWidgetFilter,
  AnalysisWidgetModel,
  AnalysisWidgetSettings,
} from "@/src/core/models/analysis";
import type {
  AnalysisQuery,
  BuildDimension,
  BuildMeasure,
} from "@/src/core/domain/analysis/builder";
import type { LanguageMode } from "@/src/lib/navigation";

import { Component, type ReactNode } from "react";
import { Modal } from "@heroui/react";
import clsx from "clsx";
import {
  ChartBar,
  ChartColumn,
  ChartLine,
  ChartNoAxesCombined,
  ChartPie,
  FileSpreadsheet,
  Map as MapIcon,
  Sigma,
  Table as TableIcon,
  X,
  type LucideIcon,
} from "lucide-react";

import {
  chartDimensionOptions,
  chartMeasureOptions,
} from "@/src/components/analysis/chartBuilderOptions";
import { AnalysisChartView } from "@/src/components/analysis/chartView";
import { getWidgetTitle } from "@/src/components/analysis/metricPresentation";
import {
  DisplaySection,
  EditorSection,
  EditorSelect,
  FilterSection,
  type AnalysisFilterChoices,
} from "@/src/components/analysis/widgetEditorSections";
import { Button } from "@/src/components/ui/button";
import {
  areaDimensions,
  buildMeasures,
  customMetricId,
  fitQuery,
  thingDimensions,
  timeDimensions,
} from "@/src/core/domain/analysis/builder";
import {
  analysisMeasureOrder,
  findAnalysisMetric,
  getMeasureDimensions,
  getMetricChartTypes,
} from "@/src/core/domain/analysis/metrics";
import {
  analysisSpanOptions,
  createAnalysisWidget,
  maxAnalysisTitleLength,
  resolveWidgetMetric,
} from "@/src/core/domain/analysis/widgets";
import { getDictionary } from "@/src/i18n/dictionary";
import {
  serializeAnalysisWidget,
  widgetParamKey,
} from "@/src/lib/analysisQuery";

export type { AnalysisFilterChoices } from "@/src/components/analysis/widgetEditorSections";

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

type Preview =
  | { status: "loading"; dataset: AnalysisDataset | null }
  | { status: "ready"; dataset: AnalysisDataset | null }
  | { status: "error"; dataset: null };

type AnalysisWidgetEditorState = {
  draft: AnalysisWidgetModel;
  targetText: string;
  preview: Preview;
};

const chartTypeIcons: Record<AnalysisChartType, LucideIcon> = {
  line: ChartLine,
  column: ChartColumn,
  bar: ChartBar,
  pie: ChartPie,
  table: TableIcon,
  kpi: Sigma,
  map: MapIcon,
  report: FileSpreadsheet,
  combo: ChartNoAxesCombined,
};

// The ready-made metrics the builder cannot put together: their own
// calculations, and the parts of the reports.
const readyMadeMeasures: AnalysisMeasure[] = analysisMeasureOrder.filter(
  (measure) => !["volume", "drc"].includes(measure),
);

/** Builds the query a catalog metric would be, where it can be built. */
const queryOfCatalog = (
  measure: AnalysisMeasure,
  dimension: AnalysisDimension,
): AnalysisQuery | null => {
  const builtMeasure: BuildMeasure | null =
    measure === "volume" ? "tons" : measure === "drc" ? "drc" : null;
  const by: BuildDimension | null =
    dimension === "month"
      ? "month"
      : [...thingDimensions, ...areaDimensions].includes(
            dimension as BuildDimension,
          )
        ? (dimension as BuildDimension)
        : null;

  return builtMeasure && by ? { measure: builtMeasure, by } : null;
};

const defaultQuery: AnalysisQuery = { measure: "tons", by: "month" };

// How long the editor waits after a change before loading the preview.
const previewDelay = 350;

/** A row of buttons, one of them chosen. */
const Chips = <Id extends string>({
  options,
  value,
  onChange,
  disabled,
}: {
  options: { id: Id; label: ReactNode }[];
  value: Id | undefined;
  onChange: (id: Id) => void;
  disabled?: boolean;
}) => (
  <div className="flex flex-wrap gap-1.5">
    {options.map((option) => (
      <button
        key={option.id}
        aria-pressed={value === option.id}
        className={clsx(
          "rounded-lg border px-3 py-1.5 text-sm font-semibold transition-colors disabled:opacity-40",
          value === option.id
            ? "border-accent bg-accent text-accent-foreground shadow-sm"
            : "border-separator bg-surface text-foreground hover:border-accent hover:text-accent",
        )}
        disabled={disabled}
        type="button"
        onClick={() => onChange(option.id)}
      >
        {option.label}
      </button>
    ))}
  </div>
);

const Step = ({
  title,
  hint,
  children,
}: {
  title: string;
  hint?: string;
  children: ReactNode;
}) => (
  <div className="flex flex-col gap-2">
    <p className="text-sm font-bold text-foreground">{title}</p>
    {children}
    {hint ? <p className="text-xs text-muted">{hint}</p> : null}
  </div>
);

// One editor for adding and changing a chart. A chart is put together step
// by step (what to show, compared by what, split by what, drawn how), or
// picked from the ready-made metrics, with a live preview beside it.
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

  private setSettings = (settings: Partial<AnalysisWidgetSettings>) => {
    this.setState(({ draft }) => ({
      draft: { ...draft, settings: { ...draft.settings, ...settings } },
    }));
  };

  private setFilter = (filter: Partial<AnalysisWidgetFilter>) => {
    this.setState(({ draft }) => {
      const next = { ...draft.settings.filter, ...filter };

      (Object.keys(next) as (keyof AnalysisWidgetFilter)[]).forEach((key) => {
        const value = next[key];

        if (Array.isArray(value) ? !value.length : !value) delete next[key];
      });

      return {
        draft: { ...draft, settings: { ...draft.settings, filter: next } },
      };
    });
  };

  // A new query keeps the chart type where it still fits, and the settings.
  private setQuery(change: Partial<AnalysisQuery>) {
    const { draft } = this.state;
    const current = draft.query ?? defaultQuery;
    let next = { ...current, ...change };

    // Jan–Dec only makes sense split by year.
    if (change.by === "monthOfYear" && !next.split && !next.measure2) {
      next = { ...next, split: "year" };
    }
    if (change.measure2) delete next.split;
    if (change.split) delete next.measure2;
    const widget = createAnalysisWidget(customMetricId, {
      query: fitQuery(next),
      chartType: draft.chartType,
      span: draft.span,
      settings: draft.settings,
    });

    if (widget) this.setState({ draft: widget });
  }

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

  private switchToBuilder = () => {
    const metric = this.getMetric();

    this.setQuery(
      queryOfCatalog(metric.measure, metric.dimension) ?? defaultQuery,
    );
  };

  private switchToReadyMade = () => {
    const measure = readyMadeMeasures[0];

    this.useCatalogMetric(measure, getMeasureDimensions(measure)[0]);
  };

  private handleTarget = (text: string) => {
    const value = Number(text);

    this.setState({ targetText: text });
    this.setSettings({
      target: text.trim() && Number.isFinite(value) ? value : undefined,
    });
  };

  private handleSubmit = () => {
    const { draft } = this.state;
    const title = draft.settings.title?.trim().slice(0, maxAnalysisTitleLength);

    this.props.onSubmit({
      ...draft,
      settings: { ...draft.settings, title: title || undefined },
    });
  };

  private renderBuilder() {
    const t = getDictionary(this.props.language).analysis;
    const b = t.builder;
    const query = this.state.draft.query ?? defaultQuery;
    const dimensionOption = (id: BuildDimension) => ({
      id,
      label: b.dimensions[id],
    });
    const dimensionGroups = (exclude?: BuildDimension) =>
      (
        [
          [b.groups.time, timeDimensions],
          [b.groups.thing, thingDimensions],
          [b.groups.area, areaDimensions],
        ] as const
      ).map(([label, dimensions]) => (
        <div key={label} className="flex flex-col gap-1">
          <p className="text-xs font-semibold text-muted">{label}</p>
          <Chips
            options={dimensions
              .filter((dimension) => dimension !== exclude)
              .map(dimensionOption)}
            value={query.by === exclude ? query.split : query.by}
            onChange={(id) =>
              exclude === undefined
                ? this.setQuery({ by: id })
                : this.setQuery({ split: id })
            }
          />
        </div>
      ));

    return (
      <div className="flex flex-col gap-5">
        <Step title={b.stepMeasure}>
          <Chips
            options={buildMeasures.map((id) => ({
              id,
              label: b.measures[id],
            }))}
            value={query.measure}
            onChange={(measure) => this.setQuery({ measure })}
          />
        </Step>
        <Step hint={b.yearCompareHint} title={b.stepBy}>
          {dimensionGroups()}
        </Step>
        <Step title={b.stepSplit}>
          <Chips
            options={[{ id: "none" as const, label: b.none }]}
            value={query.split ? undefined : "none"}
            onChange={() =>
              this.setQuery({ split: undefined, measure2: undefined })
            }
          />
          {dimensionGroups(query.by)}
        </Step>
        <Step hint={b.secondHint} title={b.stepSecond}>
          <Chips
            options={[
              { id: "none" as const, label: b.noSecond },
              ...buildMeasures
                .filter((id) => id !== query.measure)
                .map((id) => ({ id, label: b.measures[id] })),
            ]}
            value={query.measure2 ?? "none"}
            onChange={(id) =>
              this.setQuery(
                id === "none" ? { measure2: undefined } : { measure2: id },
              )
            }
          />
        </Step>
        <button
          className="self-start text-xs font-semibold text-accent underline-offset-2 hover:underline"
          type="button"
          onClick={this.switchToReadyMade}
        >
          {b.readyMade} →
        </button>
      </div>
    );
  }

  private renderReadyMade() {
    const { language } = this.props;
    const t = getDictionary(language).analysis;
    const metric = this.getMetric();

    return (
      <div className="flex flex-col gap-3">
        <p className="text-xs text-muted">{t.builder.readyMadeHint}</p>
        <div className="grid gap-3 sm:grid-cols-2">
          <EditorSelect
            label={t.editor.measure}
            options={chartMeasureOptions(language).filter((option) =>
              readyMadeMeasures.includes(option.id as AnalysisMeasure),
            )}
            selectedKey={metric.measure}
            onChange={(value) =>
              this.useCatalogMetric(
                value as AnalysisMeasure,
                getMeasureDimensions(value as AnalysisMeasure)[0],
              )
            }
          />
          <EditorSelect
            label={t.editor.dimension}
            options={chartDimensionOptions(metric.measure, language)}
            selectedKey={metric.dimension}
            onChange={(value) =>
              this.useCatalogMetric(metric.measure, value as AnalysisDimension)
            }
          />
        </div>
        <button
          className="self-start text-xs font-semibold text-accent underline-offset-2 hover:underline"
          type="button"
          onClick={this.switchToBuilder}
        >
          ← {t.builder.backToBuilder}
        </button>
      </div>
    );
  }

  private renderChartTypes() {
    const t = getDictionary(this.props.language).analysis;
    const { draft } = this.state;
    const types = getMetricChartTypes(this.getMetric());

    return (
      <Step title={t.builder.stepChart}>
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
          {types.map((type) => {
            const Icon = chartTypeIcons[type];
            const isActive = draft.chartType === type;

            return (
              <button
                key={type}
                aria-pressed={isActive}
                className={clsx(
                  "flex flex-col items-center gap-1.5 rounded-xl border px-2 py-3 text-xs font-bold transition-colors",
                  isActive
                    ? "border-accent bg-accent-soft text-accent"
                    : "border-separator text-muted hover:border-accent hover:text-accent",
                )}
                type="button"
                onClick={() =>
                  this.setState({ draft: { ...draft, chartType: type } })
                }
              >
                <Icon size={22} strokeWidth={2} />
                {t.chartTypes[type]}
              </button>
            );
          })}
        </div>
      </Step>
    );
  }

  private renderLayout() {
    const t = getDictionary(this.props.language).analysis;
    const { draft } = this.state;

    return (
      <EditorSection title={t.editor.layoutSection}>
        <div className="grid gap-3 sm:grid-cols-2">
          <EditorSelect
            label={t.editor.width}
            options={analysisSpanOptions.map((span) => ({
              id: String(span),
              label: t.spans[span],
            }))}
            selectedKey={String(draft.span)}
            onChange={(value) =>
              this.setState({
                draft: {
                  ...draft,
                  span: Number(value) as AnalysisWidgetModel["span"],
                },
              })
            }
          />
          <EditorSelect
            label={t.editor.height}
            options={(["sm", "md", "lg"] as const).map((id) => ({
              id,
              label: t.heights[id],
            }))}
            selectedKey={draft.settings.height}
            onChange={(value) =>
              this.setSettings({
                height: value as AnalysisWidgetSettings["height"],
              })
            }
          />
        </div>
      </EditorSection>
    );
  }

  private renderPreview() {
    const { language } = this.props;
    const b = getDictionary(language).analysis.builder;
    const { draft, preview } = this.state;
    const metric = this.getMetric();

    return (
      <div className="flex min-w-0 flex-col gap-2 rounded-xl border border-separator/70 bg-surface-secondary/40 p-3">
        <div className="flex items-baseline justify-between gap-2">
          <p className="text-xs font-bold uppercase tracking-wider text-muted">
            {b.preview}
          </p>
          <p className="text-xs text-muted">
            {preview.status === "loading" ? b.previewLoading : b.previewHint}
          </p>
        </div>
        <p className="text-base font-bold text-foreground">
          {getWidgetTitle(draft, metric, language)}
        </p>
        <div
          className={clsx(
            "min-w-0 rounded-lg bg-surface p-2 transition-opacity",
            preview.status === "loading" && "opacity-60",
          )}
        >
          {preview.status === "error" ? (
            <p className="grid min-h-[260px] place-items-center text-sm font-semibold text-danger">
              {b.previewError}
            </p>
          ) : preview.dataset ? (
            // Remount per chart setup so Highcharts never diffs in place.
            <div key={serializeAnalysisWidget(draft)}>
              <AnalysisChartView
                dataset={preview.dataset}
                height={400}
                language={language}
                metric={metric}
                widget={draft}
              />
            </div>
          ) : (
            <p className="grid min-h-[260px] place-items-center text-sm text-muted">
              {b.previewLoading}
            </p>
          )}
        </div>
      </div>
    );
  }

  render() {
    const { language, mode, onCancel } = this.props;
    const t = getDictionary(language).analysis;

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
              <div className="grid min-h-0 flex-1 gap-5 overflow-y-auto px-4 py-4 sm:px-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
                <div className="flex min-w-0 flex-col gap-5">
                  {this.isBuilt()
                    ? this.renderBuilder()
                    : this.renderReadyMade()}
                  {this.renderChartTypes()}
                  <details className="group rounded-xl border border-separator/70">
                    <summary className="cursor-pointer px-4 py-3 text-sm font-bold text-foreground">
                      {t.builder.advanced}
                    </summary>
                    <div className="flex flex-col gap-4 px-4 pb-4">
                      <DisplaySection
                        language={language}
                        metric={this.getMetric()}
                        targetText={this.state.targetText}
                        widget={this.state.draft}
                        onSettings={this.setSettings}
                        onTarget={this.handleTarget}
                      />
                      <FilterSection
                        choices={this.props.choices}
                        filter={this.state.draft.settings.filter}
                        language={language}
                        onClear={() => this.setSettings({ filter: {} })}
                        onFilter={this.setFilter}
                      />
                      {this.renderLayout()}
                    </div>
                  </details>
                </div>
                <div className="min-w-0 lg:sticky lg:top-0 lg:self-start">
                  {this.renderPreview()}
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
