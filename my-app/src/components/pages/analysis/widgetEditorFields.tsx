"use client";

import type { AnalysisWidgetSettings } from "@/src/core/models/analysis";
import type {
  BuildDimension,
  BuildMeasure,
  BuildValue,
} from "@/src/core/domain/analysis/builder";
import type { AnalysisFilterChoices } from "@/src/components/pages/analysis/widgetEditorSections";
import type { ChartPick } from "@/src/components/pages/analysis/widgetEditorModel";
import type { LanguageMode } from "@/src/lib/navigation";

import { Component, type ReactNode } from "react";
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
  Sigma,
  Table as TableIcon,
  Trash2,
  type LucideIcon,
} from "lucide-react";

import { describeWidgetFilter } from "@/src/components/pages/analysis/metricPresentation";
import { SearchSelect } from "@/src/components/pages/analysis/searchSelect";
import {
  formatMonthStart,
  monthOptions,
  periodModeOf,
  specialOptions,
  specialPrefix,
  valueColor,
} from "@/src/components/pages/analysis/widgetEditorModel";
import { SegmentedControl } from "@/src/components/ui/segmented";
import { Select } from "@/src/components/ui/select";
import {
  areaDimensions,
  buildMeasures,
  thingDimensions,
  timeDimensions,
} from "@/src/core/domain/analysis/builder";
import {
  lastMonthsOptions,
  weeklyDefaultMonths,
} from "@/src/core/domain/analysis/widgets";
import { getDictionary } from "@/src/i18n/dictionary";
import { Button } from "@/src/components/ui/button";

/*
 * The chart editor's fields: each draws part of the chart being set up and
 * hands the change back; the editor (widgetEditor.tsx) applies it.
 */

type WidgetFilter = AnalysisWidgetSettings["filter"];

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

/** One step of the editor: a numbered card. */
export const Step = ({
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
  <SegmentedControl
    aria-label={label}
    options={options}
    size="sm"
    tone="quiet"
    value={value}
    onChange={onChange}
  />
);

/** The colour swatch in front of a value. */
export const ValueSwatch = ({ index }: { index: number }) => (
  <span
    aria-hidden
    className="ml-1 size-3 shrink-0 rounded-full"
    style={{ background: valueColor(index) }}
  />
);

type ChartPickerProps = {
  language: LanguageMode;
  picks: ChartPick[];
  current: ChartPick;
  /** Why a type cannot be picked now, or null when it can. */
  whyNot: (pick: ChartPick) => string | null;
  onPick: (pick: ChartPick) => void;
};

/** Step 1: the chart types, as buttons with an icon each. */
export class ChartPicker extends Component<ChartPickerProps> {
  render() {
    const { language, picks, current, whyNot, onPick } = this.props;
    const t = getDictionary(language).analysis;

    return (
      <Step number={1} title={t.builder.stepChart}>
        <div className="grid grid-cols-4 gap-2 sm:grid-cols-5">
          {picks.map((pick) => {
            const Icon = pickIcons[pick];
            const reason = whyNot(pick);
            const isActive = current === pick;

            return (
              <Button.Native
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
                onClick={() => onPick(pick)}
              >
                <Icon size={22} strokeWidth={2} />
                {t.chartTypes[pick]}
              </Button.Native>
            );
          })}
        </div>
      </Step>
    );
  }
}

type DimensionSelectProps = {
  language: LanguageMode;
  label: string;
  value: BuildDimension | undefined;
  onChange: (dimension: BuildDimension | undefined) => void;
  exclude?: BuildDimension;
  /** Adds a "no split" choice first, with this name. */
  none?: string;
  disabled?: boolean;
};

/**
 * A dropdown of the dimensions, each with its group (time, things, areas)
 * beneath its name.
 */
export class DimensionSelect extends Component<DimensionSelectProps> {
  render() {
    const { language, label, value, onChange, exclude, none, disabled } =
      this.props;
    const b = getDictionary(language).analysis.builder;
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
        language={language}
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
}

type ValueRowProps = {
  language: LanguageMode;
  values: BuildValue[];
  index: number;
  onValues: (values: BuildValue[]) => void;
  /** Draws a ready-made metric instead (offered with a single value). */
  onSpecial: (measure: string) => void;
};

/**
 * One value up the Y axis on one line: its colour, what it measures, and
 * (with several values) bars or a line, on the left or the right axis.
 */
export class ValueRow extends Component<ValueRowProps> {
  private change(next: Partial<BuildValue>) {
    const { values, index, onValues } = this.props;

    onValues(
      values.map((item, itemIndex) =>
        itemIndex === index ? { ...item, ...next } : item,
      ),
    );
  }

  render() {
    const { language, values, index, onValues, onSpecial } = this.props;
    const t = getDictionary(language).analysis;
    const b = t.builder;
    const value = values[index];
    const isMany = values.length > 1;

    return (
      <div className="flex items-center gap-2 rounded-xl border border-separator/80 bg-surface-secondary/40 p-2">
        <ValueSwatch index={index} />
        <div className="min-w-0 flex-1">
          <SearchSelect
            bordered
            aria-label={b.value(index + 1)}
            borderColor="separator"
            borderRadius="lg"
            language={language}
            options={[
              ...buildMeasures
                .filter(
                  (measure) =>
                    measure === value.measure ||
                    !values.some((item) => item.measure === measure),
                )
                .map((id) => ({ id, label: b.measures[id] })),
              ...(isMany ? [] : specialOptions(t)),
            ]}
            selectedKey={value.measure}
            triggerClassName="h-9 bg-surface font-semibold"
            onSelectionChange={(measure) =>
              measure.startsWith(specialPrefix)
                ? onSpecial(measure.slice(specialPrefix.length))
                : this.change({ measure: measure as BuildMeasure })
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
              onChange={(kind) => this.change({ kind })}
            />
            <Segmented
              label={b.value(index + 1)}
              options={[
                { id: "left", label: b.axesShort.left },
                { id: "right", label: b.axesShort.right },
              ]}
              value={value.axis}
              onChange={(axis) => this.change({ axis })}
            />
            <Button.Native
              aria-label={b.removeValue}
              className="grid size-8 shrink-0 place-items-center rounded-lg text-muted hover:bg-danger/10 hover:text-danger"
              title={b.removeValue}
              type="button"
              onClick={() => onValues(values.filter((_, i) => i !== index))}
            >
              <Trash2 size={15} />
            </Button.Native>
          </>
        ) : null}
      </div>
    );
  }
}

type PeriodPickerProps = {
  language: LanguageMode;
  filter: WidgetFilter;
  dateRange: AnalysisFilterChoices["dateRange"];
  onFilter: (filter: WidgetFilter) => void;
};

/**
 * The chart's own period: the page's, the current year, the latest few
 * months, or from a month on. Each counts from the latest data.
 */
export class PeriodPicker extends Component<PeriodPickerProps> {
  render() {
    const { language, filter, dateRange, onFilter } = this.props;
    const b = getDictionary(language).analysis.builder;
    const mode = periodModeOf(filter);
    const months = monthOptions(dateRange);
    // Without the period's own fields: each choice sets only its own.
    const {
      currentYear: _year,
      lastMonths: _months,
      fromDate: _from,
      toDate: _to,
      ...rest
    } = filter;
    const setPeriod = (period: WidgetFilter) =>
      onFilter({ ...rest, ...period });

    return (
      <div className="flex flex-col gap-2 rounded-xl border border-separator/70 bg-surface-secondary/40 p-3">
        <div className="min-w-0">
          <p className="text-xs font-bold text-foreground">{b.period}</p>
          <p className="text-[0.6111rem] text-muted">{b.periodHint}</p>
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
}

type OwnFilterNoticeProps = {
  language: LanguageMode;
  filter: WidgetFilter;
  onFilter: (filter: WidgetFilter) => void;
};

/**
 * A filter of the chart's own, set before filters left the editor, with a
 * button to clear it (its period is set in step 2, so not shown here).
 */
export class OwnFilterNotice extends Component<OwnFilterNoticeProps> {
  render() {
    const { language, filter, onFilter } = this.props;
    const b = getDictionary(language).analysis.builder;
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
        <Button.Native
          className="font-bold text-accent underline-offset-2 hover:underline"
          type="button"
          onClick={() =>
            onFilter({
              ...(currentYear ? { currentYear } : {}),
              ...(lastMonths ? { lastMonths } : {}),
              ...(filter.fromDate && !filter.toDate
                ? { fromDate: filter.fromDate }
                : {}),
            })
          }
        >
          {b.ownFilterClear}
        </Button.Native>
      </div>
    );
  }
}
