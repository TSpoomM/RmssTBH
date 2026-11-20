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
  BuildDimension,
  BuildMeasure,
  BuildValue,
} from "@/src/core/domain/analysis/builder";
import type { LanguageMode } from "@/src/lib/navigation";

import { Component, type ReactNode } from "react";
import { Modal } from "@heroui/react";
import clsx from "clsx";
import {
  ChartArea,
  ChartBar,
  ChartColumn,
  ChartColumnStacked,
  ChartLine,
  ChartNoAxesCombined,
  ChartPie,
  ChartScatter,
  Donut,
  FileSpreadsheet,
  Map as MapIcon,
  Percent,
  Plus,
  Sigma,
  Table as TableIcon,
  Trash2,
  X,
  type LucideIcon,
} from "lucide-react";

import { chartDimensionOptions } from "@/src/components/analysis/chartBuilderOptions";
import { AnalysisChartView } from "@/src/components/analysis/chartView";
import {
  describeWidgetFilter,
  getWidgetTitle,
} from "@/src/components/analysis/metricPresentation";
import {
  DisplaySection,
  EditorSection,
  EditorSelect,
  type AnalysisFilterChoices,
} from "@/src/components/analysis/widgetEditorSections";
import { Button } from "@/src/components/ui/button";
import { SearchSelect } from "@/src/components/analysis/searchSelect";
import { SegmentedControl } from "@/src/components/ui/segmented";
import { Select } from "@/src/components/ui/select";
import {
  areaDimensions,
  buildMeasures,
  customMetricId,
  fitQuery,
  maxValues,
  newValue,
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
  getMetricSplits,
  hasOwnPeriod,
  lastMonthsOptions,
  maxAnalysisTitleLength,
  resolveWidgetMetric,
  weeklyDefaultMonths,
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

/**
 * The chart types as the person picks them. Bars or lines of several values
 * are one "combo" chart underneath, with each value's own kind.
 */
type ChartPick =
  | "column"
  | "stacked"
  | "percent"
  | "line"
  | "area"
  | "combo"
  | "bar"
  | "scatter"
  | "pie"
  | "donut"
  | "map"
  | "table"
  | "report"
  | "kpi";

const chartPicks: ChartPick[] = [
  "column",
  "stacked",
  "percent",
  "bar",
  "line",
  "area",
  "combo",
  "scatter",
  "pie",
  "donut",
  "map",
  "table",
  "report",
  "kpi",
];

const pickIcons: Record<ChartPick, LucideIcon> = {
  column: ChartColumn,
  stacked: ChartColumnStacked,
  percent: Percent,
  line: ChartLine,
  area: ChartArea,
  combo: ChartNoAxesCombined,
  bar: ChartBar,
  scatter: ChartScatter,
  pie: ChartPie,
  donut: Donut,
  map: MapIcon,
  table: TableIcon,
  report: FileSpreadsheet,
  kpi: Sigma,
};

// The ready-made metrics the builder cannot put together: their own
// calculations. The reports' parts are not offered: any chart is drawn as
// a report table instead ("report" chart type).
const readyMadeMeasures: AnalysisMeasure[] = analysisMeasureOrder.filter(
  (measure) => !["volume", "drc", "report"].includes(measure),
);

const defaultQuery: AnalysisQuery = {
  values: [newValue("tons", 0)],
  by: "month",
};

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

  return builtMeasure && by
    ? { values: [newValue(builtMeasure, 0)], by }
    : null;
};

// Ready-made metrics in the value dropdown, apart from the built values.
const specialPrefix = "special:";

// Which period a chart shows: the page's, or its own.
type PeriodMode = "page" | "year" | "months" | "since";

// A month's first day as the month and year: "ก.ค. 2569", "Jul 2026".
const formatMonthStart = (date: string, language: LanguageMode) =>
  new Date(`${date}T00:00:00`).toLocaleDateString(
    language === "th" ? "th-TH" : "en-GB",
    { month: "short", year: "numeric" },
  );

// How long the editor waits after a change before loading the preview.
const previewDelay = 350;

/** One step of the editor: a numbered card. */
const Step = ({
  number,
  title,
  hint,
  children,
}: {
  number?: number;
  title: string;
  hint?: string;
  children: ReactNode;
}) => (
  <section className="flex flex-col gap-3 rounded-2xl border border-separator/70 bg-surface p-4 shadow-[0_1px_2px_rgba(15,36,23,0.04)]">
    <div className="flex items-start gap-2.5">
      {number ? (
        <span className="grid size-6 shrink-0 place-items-center rounded-full bg-accent text-xs font-bold text-accent-foreground">
          {number}
        </span>
      ) : null}
      <div className="min-w-0">
        <h3 className="text-sm font-bold leading-6 text-foreground">{title}</h3>
        {hint ? <p className="text-xs text-muted">{hint}</p> : null}
      </div>
    </div>
    {children}
  </section>
);

/** Two or more joined buttons, one of them on, with an icon each. */
const Segmented = <Id extends string>({
  options,
  value,
  onChange,
  label,
}: {
  options: { id: Id; label: string; icon?: LucideIcon }[];
  value: Id;
  onChange: (id: Id) => void;
  label: string;
}) => (
  <div
    aria-label={label}
    className="inline-flex shrink-0 rounded-lg border border-separator bg-surface-secondary p-0.5"
    role="group"
  >
    {options.map(({ id, label: text, icon: Icon }) => (
      <button
        key={id}
        aria-pressed={value === id}
        className={clsx(
          "inline-flex h-7 items-center gap-1 rounded-md px-2 text-xs font-bold transition-colors",
          value === id
            ? "bg-surface text-accent shadow-sm"
            : "text-muted hover:text-foreground",
        )}
        type="button"
        onClick={() => onChange(id)}
      >
        {Icon ? <Icon size={13} strokeWidth={2.4} /> : null}
        {text}
      </button>
    ))}
  </div>
);

// The colour a value is drawn in, as the chart draws it.
const valueColor = (index: number) =>
  `var(--chart-${index === 0 ? 1 : index + 2})`;

// One editor for adding and changing a chart: pick the chart type, what
// runs along the X axis, the values up the Y axis (as many as needed, each
// as bars or a line on the left or right axis), and what to split one value
// by; or pick a ready-made metric. A live preview sits beside it.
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

  private setValues(values: BuildValue[], chartType?: AnalysisChartType) {
    const query = this.getQuery();

    this.setQuery(
      { ...query, values, ...(values.length > 1 ? { split: undefined } : {}) },
      chartType ??
        (values.length === 1 && this.state.draft.chartType === "combo"
          ? values[0].kind
          : undefined),
    );
  }

  // What the chart looks like now, as the person picks it.
  private getChartPick(): ChartPick {
    const { chartType } = this.state.draft;

    if (chartType !== "combo") return chartType as ChartPick;
    const kinds = new Set(this.getQuery().values.map((value) => value.kind));

    return kinds.size > 1 ? "combo" : ([...kinds][0] ?? "combo");
  }

  // Why a chart type cannot be picked for the chart as it is, if it cannot.
  private whyNot(pick: ChartPick): string | null {
    const b = getDictionary(this.props.language).analysis.builder.unavailable;
    const query = this.getQuery();
    const single = query.values.length === 1 && !query.split;

    // Like a spreadsheet, any data can be drawn as any chart; only a map
    // needs areas, and a summary number one value.
    switch (pick) {
      case "map":
        if (!single) return b.single;

        return areaDimensions.includes(query.by) ? null : b.area;
      case "kpi":
        return query.values.length > 1 || query.split ? b.single : null;
      default:
        return null;
    }
  }

  private pickChart(pick: ChartPick) {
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

  // The chart's own period: the page's, or the current year only (such as
  // the weeks of this year).
  // The months with data, newest first, as `YYYY-MM-01`.
  private getMonthOptions() {
    const { firstDate, lastDate } = this.props.choices.dateRange;

    if (!firstDate || !lastDate) return [];
    const months: string[] = [];
    const cursor = new Date(
      Date.UTC(
        Number(lastDate.slice(0, 4)),
        Number(lastDate.slice(5, 7)) - 1,
        1,
      ),
    );
    const first = `${firstDate.slice(0, 7)}-01`;

    while (cursor.toISOString().slice(0, 10) >= first && months.length < 240) {
      months.push(cursor.toISOString().slice(0, 10));
      cursor.setUTCMonth(cursor.getUTCMonth() - 1);
    }

    return months;
  }

  // The chart's own period: the page's, the current year, the latest few
  // months, or from a month on. Each counts from the latest data.
  private renderPeriod() {
    const { language } = this.props;
    const b = getDictionary(language).analysis.builder;
    const { filter } = this.state.draft.settings;
    const mode: PeriodMode = filter.lastMonths
      ? "months"
      : filter.currentYear
        ? "year"
        : filter.fromDate && !filter.toDate
          ? "since"
          : "page";
    const months = this.getMonthOptions();
    // Without the period's own fields: each choice sets only its own.
    const {
      currentYear: _year,
      lastMonths: _months,
      fromDate: _from,
      toDate: _to,
      ...rest
    } = filter;
    const setPeriod = (period: AnalysisWidgetSettings["filter"]) =>
      this.setSettings({ filter: { ...rest, ...period } });

    return (
      <div className="flex flex-col gap-2 rounded-xl border border-separator/70 bg-surface-secondary/40 p-3">
        <div className="min-w-0">
          <p className="text-xs font-bold text-foreground">{b.period}</p>
          <p className="text-[11px] text-muted">{b.periodHint}</p>
        </div>
        <SegmentedControl
          aria-label={b.period}
          options={[
            { id: "page", label: b.periodPage },
            { id: "year", label: b.periodCurrentYear },
            { id: "months", label: b.periodLastMonths },
            { id: "since", label: b.periodSince },
          ]}
          size="sm"
          value={mode}
          onChange={(next) =>
            setPeriod(
              next === "year"
                ? { currentYear: true }
                : next === "months"
                  ? { lastMonths: weeklyDefaultMonths }
                  : next === "since"
                    ? {
                        fromDate:
                          months[weeklyDefaultMonths - 1] ?? months.at(-1),
                      }
                    : {},
            )
          }
        />
        {mode === "months" ? (
          <SegmentedControl
            aria-label={b.periodLastMonths}
            options={lastMonthsOptions.map((count) => ({
              id: String(count),
              label: b.periodMonths(count),
            }))}
            size="sm"
            value={String(filter.lastMonths)}
            onChange={(count) => setPeriod({ lastMonths: Number(count) })}
          />
        ) : null}
        {mode === "since" && months.length ? (
          <Select
            bordered
            aria-label={b.periodSinceLabel}
            borderColor="separator"
            borderRadius="lg"
            className="w-56"
            options={months.map((month) => ({
              id: month,
              label: formatMonthStart(month, language),
            }))}
            selectedKey={filter.fromDate}
            triggerClassName="h-9 bg-field-background text-sm font-semibold"
            onSelectionChange={(month) => setPeriod({ fromDate: month })}
          />
        ) : null}
      </div>
    );
  }

  // A filter of the chart's own, set before filters left the editor (its
  // period is set above, so not shown here).
  private renderOwnFilter() {
    const { language } = this.props;
    const b = getDictionary(language).analysis.builder;
    const { filter } = this.state.draft.settings;
    // The period is set above; a range with an end is older, and shown here.
    const { currentYear, lastMonths, ...ownFilter } = filter;

    if (!ownFilter.toDate) delete ownFilter.fromDate;
    const text = describeWidgetFilter(ownFilter, language);

    if (!text) return null;

    return (
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-warning/50 bg-warning/10 px-3 py-2 text-xs">
        <span className="font-semibold text-foreground">
          {b.ownFilter(text)}
        </span>
        <button
          className="font-bold text-accent underline-offset-2 hover:underline"
          type="button"
          onClick={() =>
            this.setSettings({
              filter: {
                ...(currentYear ? { currentYear } : {}),
                ...(lastMonths ? { lastMonths } : {}),
                ...(filter.fromDate && !filter.toDate
                  ? { fromDate: filter.fromDate }
                  : {}),
              },
            })
          }
        >
          {b.ownFilterClear}
        </button>
      </div>
    );
  }

  private renderChartPicks() {
    const t = getDictionary(this.props.language).analysis;
    const current = this.getChartPick();
    const picks = this.isBuilt()
      ? chartPicks
      : chartPicks.filter((pick) =>
          getMetricChartTypes(this.getMetric()).includes(pick),
        );

    return (
      <Step number={1} title={t.builder.stepChart}>
        <div className="grid grid-cols-4 gap-2 sm:grid-cols-5">
          {picks.map((pick) => {
            const Icon = pickIcons[pick];
            const reason = this.isBuilt() ? this.whyNot(pick) : null;
            const isActive = current === pick;

            return (
              <button
                key={pick}
                aria-pressed={isActive}
                className={clsx(
                  "flex flex-col items-center gap-1.5 rounded-xl border-2 px-1.5 py-3 text-xs font-bold transition-all disabled:cursor-not-allowed disabled:opacity-30",
                  isActive
                    ? "border-accent bg-accent-soft text-accent shadow-sm"
                    : "border-transparent bg-surface-secondary text-muted hover:border-accent/40 hover:text-accent",
                )}
                disabled={reason !== null}
                title={reason ?? t.chartTypes[pick]}
                type="button"
                onClick={() =>
                  this.isBuilt()
                    ? this.pickChart(pick)
                    : this.setState(({ draft }) => ({
                        draft: { ...draft, chartType: pick },
                      }))
                }
              >
                <Icon size={22} strokeWidth={2} />
                {t.chartTypes[pick]}
              </button>
            );
          })}
        </div>
      </Step>
    );
  }

  // A dropdown of the dimensions, each with its group (time, things,
  // areas) beneath its name; `none` adds a "no split" choice first.
  private renderDimensionSelect({
    label,
    value,
    onChange,
    exclude,
    none,
    disabled,
  }: {
    label: string;
    value: BuildDimension | undefined;
    onChange: (dimension: BuildDimension | undefined) => void;
    exclude?: BuildDimension;
    none?: string;
    disabled?: boolean;
  }) {
    const b = getDictionary(this.props.language).analysis.builder;
    const groups = [
      [b.groups.time, timeDimensions],
      [b.groups.thing, thingDimensions],
      [b.groups.area, areaDimensions],
    ] as const;

    return (
      <SearchSelect
        bordered
        aria-label={label}
        borderColor="separator"
        borderRadius="lg"
        isDisabled={disabled}
        language={this.props.language}
        options={[
          ...(none ? [{ id: "none", label: none }] : []),
          ...groups.flatMap(([group, dimensions]) =>
            dimensions
              .filter((dimension) => dimension !== exclude)
              .map((id) => ({
                id,
                label: b.dimensions[id],
                // Time choices say what they put along the axis.
                description:
                  id in b.examples
                    ? b.examples[id as keyof typeof b.examples]
                    : group,
                textValue: b.dimensions[id],
              })),
          ),
        ]}
        selectedKey={value ?? "none"}
        triggerClassName="h-11 bg-field-background font-semibold"
        onSelectionChange={(key) =>
          onChange(key === "none" ? undefined : (key as BuildDimension))
        }
      />
    );
  }

  // One value up the Y axis on one line: its colour, what it measures, and
  // (with several values) bars or a line, on the left or the right axis.
  private renderValue(value: BuildValue, index: number) {
    const b = getDictionary(this.props.language).analysis.builder;
    const { values } = this.getQuery();
    const isMany = values.length > 1;
    const change = (next: Partial<BuildValue>) =>
      this.setValues(
        values.map((item, itemIndex) =>
          itemIndex === index ? { ...item, ...next } : item,
        ),
      );

    return (
      <div
        key={index}
        className="flex items-center gap-2 rounded-xl border border-separator/80 bg-surface-secondary/40 p-2"
      >
        <span
          aria-hidden
          className="ml-1 size-3 shrink-0 rounded-full"
          style={{ background: valueColor(index) }}
        />
        <div className="min-w-0 flex-1">
          <SearchSelect
            bordered
            aria-label={b.value(index + 1)}
            borderColor="separator"
            borderRadius="lg"
            language={this.props.language}
            options={[
              ...buildMeasures
                .filter(
                  (measure) =>
                    measure === value.measure ||
                    !values.some((item) => item.measure === measure),
                )
                .map((id) => ({ id, label: b.measures[id] })),
              ...(isMany ? [] : this.specialOptions()),
            ]}
            selectedKey={value.measure}
            triggerClassName="h-9 bg-surface font-semibold"
            onSelectionChange={(measure) =>
              measure.startsWith(specialPrefix)
                ? this.useSpecial(measure.slice(specialPrefix.length))
                : change({ measure: measure as BuildMeasure })
            }
          />
        </div>
        {isMany ? (
          <>
            <Segmented
              label={b.value(index + 1)}
              options={[
                { id: "column", label: b.kinds.column, icon: ChartColumn },
                { id: "line", label: b.kinds.line, icon: ChartLine },
              ]}
              value={value.kind}
              onChange={(kind) => change({ kind })}
            />
            <Segmented
              label={b.value(index + 1)}
              options={[
                { id: "left", label: b.axesShort.left },
                { id: "right", label: b.axesShort.right },
              ]}
              value={value.axis}
              onChange={(axis) => change({ axis })}
            />
            <button
              aria-label={b.removeValue}
              className="grid size-8 shrink-0 place-items-center rounded-lg text-muted hover:bg-danger/10 hover:text-danger"
              title={b.removeValue}
              type="button"
              onClick={() =>
                this.setValues(values.filter((_, i) => i !== index))
              }
            >
              <Trash2 size={15} />
            </button>
          </>
        ) : null}
      </div>
    );
  }

  // The ready-made metrics the builder cannot put together, offered with
  // the values: picking one draws that metric instead.
  private specialOptions() {
    const t = getDictionary(this.props.language).analysis;

    return readyMadeMeasures.map((measure) => ({
      id: `${specialPrefix}${measure}`,
      label: t.measures[measure],
      description: t.builder.specialGroup,
    }));
  }

  // Draws a ready-made metric, compared by what the chart is compared by
  // where that metric can be, else by its first dimension.
  private useSpecial(measure: string) {
    const special = measure as AnalysisMeasure;
    const dimensions = getMeasureDimensions(special);
    const current = this.getMetric().dimension;

    this.useCatalogMetric(
      special,
      dimensions.includes(current) ? current : dimensions[0],
    );
  }

  // Back to a value the builder puts together, keeping the X axis where it
  // can.
  private useBuilt(measure: BuildMeasure) {
    const metric = this.getMetric();
    const by =
      queryOfCatalog("volume", metric.dimension)?.by ?? defaultQuery.by;

    this.setQuery({ values: [newValue(measure, 0)], by });
  }

  // Steps 2–4. A ready-made metric fills the same steps: its own X axis
  // choices, a single value, and its own splits.
  private renderBuilder() {
    const { language } = this.props;
    const t = getDictionary(language).analysis;
    const b = t.builder;

    if (!this.isBuilt()) {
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
              language={this.props.language}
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
              <span
                aria-hidden
                className="ml-1 size-3 shrink-0 rounded-full"
                style={{ background: valueColor(0) }}
              />
              <div className="min-w-0 flex-1">
                <SearchSelect
                  bordered
                  aria-label={b.value(1)}
                  borderColor="separator"
                  borderRadius="lg"
                  language={this.props.language}
                  options={[
                    ...buildMeasures.map((id) => ({
                      id,
                      label: b.measures[id],
                    })),
                    ...this.specialOptions(),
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
                language={this.props.language}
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
    const query = this.getQuery();
    const { values } = query;
    const unused = buildMeasures.find(
      (measure) => !values.some((value) => value.measure === measure),
    );

    return (
      <>
        <Step hint={b.yearCompareHint} number={2} title={b.stepX}>
          {this.renderDimensionSelect({
            label: b.stepX,
            value: query.by,
            onChange: (by) => by && this.setQuery({ ...query, by }),
          })}
          {this.renderPeriod()}
        </Step>
        <Step hint={b.stepYHint} number={3} title={b.stepY}>
          <div className="flex flex-col gap-2">
            {values.map((value, index) => this.renderValue(value, index))}
          </div>
          {values.length < maxValues && unused ? (
            <button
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
            </button>
          ) : null}
        </Step>
        <Step
          hint={values.length > 1 ? b.splitDisabled : b.splitHint}
          number={4}
          title={b.stepSplit}
        >
          {this.renderDimensionSelect({
            label: b.stepSplit,
            value: query.split,
            onChange: (split) => this.setQuery({ ...query, split }),
            exclude: query.by,
            none: b.none,
            disabled: values.length > 1,
          })}
        </Step>
      </>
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
            language={this.props.language}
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
            language={this.props.language}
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

  // What each axis shows, in words, over the preview.
  private renderSummary() {
    if (!this.isBuilt()) return null;
    const b = getDictionary(this.props.language).analysis.builder;
    const query = this.getQuery();
    const isMany = query.values.length > 1;
    const axisLine = (axis: BuildValue["axis"]) => {
      const values = query.values.filter((value) => value.axis === axis);

      return values.length
        ? values
            .map(
              (value) =>
                `${b.measures[value.measure]}${isMany ? ` · ${b.kinds[value.kind]}` : ""}`,
            )
            .join(", ")
        : null;
    };
    const rows: [string, string | null][] = [
      [b.summaryX, b.dimensions[query.by]],
      [b.summaryY.left, axisLine("left")],
      [b.summaryY.right, axisLine("right")],
      [b.summarySplit, query.split ? b.dimensions[query.split] : null],
    ];

    return (
      <div className="flex flex-wrap gap-1.5">
        {rows
          .filter(([, text]) => text)
          .map(([label, text]) => (
            <span
              key={label}
              className="inline-flex items-center gap-1.5 rounded-full border border-separator/80 bg-surface px-2.5 py-1 text-xs"
            >
              <span className="font-semibold text-muted">{label}</span>
              <span className="font-bold text-foreground">{text}</span>
            </span>
          ))}
      </div>
    );
  }

  private renderPreview() {
    const { language } = this.props;
    const b = getDictionary(language).analysis.builder;
    const { draft, preview } = this.state;
    const metric = this.getMetric();

    return (
      <div className="flex min-w-0 flex-col gap-3 rounded-2xl border border-separator/70 bg-surface p-4 shadow-[0_1px_2px_rgba(15,36,23,0.04)]">
        <div className="flex items-baseline justify-between gap-2">
          <p className="text-xs font-bold tracking-wider text-muted uppercase">
            {b.preview}
          </p>
          <p className="text-xs text-muted">
            {preview.status === "loading" ? b.previewLoading : b.previewHint}
          </p>
        </div>
        <p className="text-base font-bold text-foreground">
          {getWidgetTitle(draft, metric, language)}
        </p>
        {this.renderSummary()}
        <div
          className={clsx(
            "min-w-0 rounded-xl border border-separator/50 p-2 transition-opacity",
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
              <div className="grid min-h-0 flex-1 gap-5 overflow-y-auto bg-surface-secondary/50 px-4 py-4 sm:px-6 lg:grid-cols-[minmax(0,0.95fr)_minmax(0,1.2fr)]">
                <div className="flex min-w-0 flex-col gap-3">
                  {this.renderOwnFilter()}
                  {this.renderChartPicks()}
                  {this.renderBuilder()}
                  <details className="group rounded-2xl border border-separator/70 bg-surface">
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
