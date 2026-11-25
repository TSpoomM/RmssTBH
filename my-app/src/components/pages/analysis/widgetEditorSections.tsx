"use client";

import type {
  AnalysisChartType,
  AnalysisMetricModel,
} from "@/src/core/models/analysis";
import type {
  AnalysisWidgetFilter,
  AnalysisWidgetModel,
  AnalysisWidgetSettings,
} from "@/src/core/models/analysis";
import type { DashboardFilterOptions } from "@/src/core/models/filter";
import type { LanguageMode } from "@/src/lib/navigation";

import { Component, type ReactNode } from "react";
import clsx from "clsx";

import { getMetricLabel } from "@/src/components/pages/analysis/metricPresentation";
import { MaterialFilter } from "@/src/components/dashboard/materialFilter";
import { Button } from "@/src/components/ui/button";
import { Checkbox } from "@/src/components/ui/checkbox";
import { DatePicker } from "@/src/components/ui/datePicker";
import { Input } from "@/src/components/ui/input";
import { Select } from "@/src/components/ui/select";
import { SearchSelect } from "@/src/components/pages/analysis/searchSelect";
import {
  analysisLimitOptions,
  analysisSpanOptions,
  getMetricSplits,
  maxAnalysisTitleLength,
} from "@/src/core/domain/analysis/widgets";
import { getDictionary } from "@/src/i18n/dictionary";

export type AnalysisFilterChoices = Pick<
  DashboardFilterOptions,
  "factories" | "materials" | "dateRange"
>;

/** Chart types that draw axes, so reference lines and value labels apply. */
const axisCharts: AnalysisChartType[] = [
  "line",
  "column",
  "bar",
  "area",
  "stacked",
  "percent",
  "scatter",
];

/** One titled group of the editor's fields. */
export const EditorSection = ({
  title,
  hint,
  children,
}: {
  title: string;
  hint?: string;
  children: ReactNode;
}) => (
  <fieldset className="flex flex-col gap-3 rounded-xl border border-separator/70 p-4">
    <legend className="px-1 text-sm font-bold text-foreground">{title}</legend>
    {hint ? <p className="-mt-1 text-xs text-muted">{hint}</p> : null}
    {children}
  </fieldset>
);

/** A single choice from a list, as the editor's fields show it. */
export const EditorSelect = ({
  language,
  label,
  selectedKey,
  options,
  onChange,
}: {
  language: LanguageMode;
  label: string;
  selectedKey: string;
  options: { id: string; label: string }[];
  onChange: (value: string) => void;
}) => (
  <SearchSelect
    bordered
    borderColor="separator"
    label={label}
    language={language}
    options={options}
    selectedKey={selectedKey}
    onSelectionChange={onChange}
  />
);

type DisplaySectionProps = {
  language: LanguageMode;
  metric: AnalysisMetricModel;
  widget: AnalysisWidgetModel;
  // The target as typed, kept apart so an unfinished number is not lost.
  targetText: string;
  onSettings: (settings: Partial<AnalysisWidgetSettings>) => void;
  onTarget: (text: string) => void;
};

/**
 * How a chart looks: its title, how many entities and in what order, the
 * period and split of a series, the KPI's summary, and the reference lines
 * and labels of charts with axes.
 */
export class DisplaySection extends Component<DisplaySectionProps> {
  render() {
    const { language, metric, onSettings, targetText, widget } = this.props;
    const t = getDictionary(language).analysis;
    const { settings, chartType } = widget;
    const isSeries = metric.kind === "series";
    const splits = getMetricSplits(metric);
    const hasAxes = axisCharts.includes(chartType);
    const summaries = (["latest", "average", "total"] as const).filter(
      (summary) => summary !== "total" || metric.additive,
    );
    const period = t.periods[settings.period];

    return (
      <EditorSection title={t.editor.displaySection}>
        <Input
          bordered
          borderColor="separator"
          label={t.editor.title}
          maxLength={maxAnalysisTitleLength}
          placeholder={getMetricLabel(metric, language)}
          value={settings.title ?? ""}
          onChange={(title: string) => onSettings({ title })}
        />
        {/* A report part is laid out as its report: only its title. */}
        <div
          className={clsx(
            "grid gap-3 sm:grid-cols-2 lg:grid-cols-3",
            metric.kind === "report" && "hidden",
          )}
        >
          <EditorSelect
            label={isSeries ? t.editor.limitSeries : t.editor.limitRanking}
            language={language}
            options={analysisLimitOptions.map((limit) => ({
              id: String(limit),
              label: t.editor.limitOption(limit),
            }))}
            selectedKey={String(settings.limit)}
            onChange={(value) => onSettings({ limit: Number(value) })}
          />
          {isSeries ? (
            <EditorSelect
              label={t.editor.period}
              language={language}
              options={(["month", "quarter", "year"] as const).map((id) => ({
                id,
                label: t.periods[id],
              }))}
              selectedKey={settings.period}
              onChange={(value) =>
                onSettings({
                  period: value as AnalysisWidgetSettings["period"],
                })
              }
            />
          ) : (
            <EditorSelect
              label={t.editor.sort}
              language={language}
              options={(["desc", "asc", "name"] as const).map((id) => ({
                id,
                label: t.sorts[id],
              }))}
              selectedKey={settings.sort}
              onChange={(value) =>
                onSettings({ sort: value as AnalysisWidgetSettings["sort"] })
              }
            />
          )}
          {isSeries && splits.length > 1 ? (
            <EditorSelect
              label={t.editor.split}
              language={language}
              options={splits.map((id) => ({ id, label: t.splits[id] }))}
              selectedKey={settings.split}
              onChange={(value) =>
                onSettings({ split: value as AnalysisWidgetSettings["split"] })
              }
            />
          ) : null}
          {isSeries && chartType === "kpi" ? (
            <EditorSelect
              label={t.editor.summary}
              language={language}
              options={summaries.map((id) => ({
                id,
                label:
                  id === "latest"
                    ? t.summaries.latest(period)
                    : id === "total"
                      ? t.summaries.total
                      : metric.additive
                        ? t.summaries.average(period)
                        : t.summaries.averageAll,
              }))}
              selectedKey={settings.summary}
              onChange={(value) =>
                onSettings({
                  summary: value as AnalysisWidgetSettings["summary"],
                })
              }
            />
          ) : null}
          {hasAxes ? (
            <Input
              bordered
              borderColor="separator"
              inputProps={{ inputMode: "decimal" }}
              label={t.editor.target}
              placeholder={t.editor.targetPlaceholder}
              suffix={metric.unit === "percent" ? "%" : undefined}
              value={targetText}
              onChange={this.props.onTarget}
            />
          ) : null}
        </div>
        {hasAxes ? (
          <div className="flex flex-wrap gap-x-6 gap-y-2 text-sm">
            <Checkbox
              isSelected={settings.dataLabels}
              onChange={(dataLabels: boolean) => onSettings({ dataLabels })}
            >
              {t.editor.dataLabels}
            </Checkbox>
            <Checkbox
              isSelected={settings.averageLine}
              onChange={(averageLine: boolean) => onSettings({ averageLine })}
            >
              {t.editor.averageLine}
            </Checkbox>
          </div>
        ) : null}
      </EditorSection>
    );
  }
}

type LayoutSectionProps = {
  language: LanguageMode;
  widget: AnalysisWidgetModel;
  onSpan: (span: AnalysisWidgetModel["span"]) => void;
  onSettings: (settings: Partial<AnalysisWidgetSettings>) => void;
};

/** How much of the page a chart takes: its width and height. */
export class LayoutSection extends Component<LayoutSectionProps> {
  render() {
    const { language, widget, onSpan, onSettings } = this.props;
    const t = getDictionary(language).analysis;

    return (
      <EditorSection title={t.editor.layoutSection}>
        <div className="grid gap-3 sm:grid-cols-2">
          <EditorSelect
            label={t.editor.width}
            language={language}
            options={analysisSpanOptions.map((span) => ({
              id: String(span),
              label: t.spans[span],
            }))}
            selectedKey={String(widget.span)}
            onChange={(value) =>
              onSpan(Number(value) as AnalysisWidgetModel["span"])
            }
          />
          <EditorSelect
            label={t.editor.height}
            language={language}
            options={(["sm", "md", "lg"] as const).map((id) => ({
              id,
              label: t.heights[id],
            }))}
            selectedKey={widget.settings.height}
            onChange={(value) =>
              onSettings({
                height: value as AnalysisWidgetSettings["height"],
              })
            }
          />
        </div>
      </EditorSection>
    );
  }
}

type FilterSectionProps = {
  language: LanguageMode;
  choices: AnalysisFilterChoices;
  filter: AnalysisWidgetFilter;
  onFilter: (filter: Partial<AnalysisWidgetFilter>) => void;
  onClear: () => void;
};

/**
 * The chart's own filter, laid over the page's: factories, rubber types and
 * dates; empty fields follow the page.
 */
export class FilterSection extends Component<FilterSectionProps> {
  render() {
    const { choices, filter, language, onFilter } = this.props;
    const t = getDictionary(language).analysis.editor;
    const hasFilter = Object.keys(filter).length > 0;

    return (
      <EditorSection hint={t.filterHint} title={t.filterSection}>
        <div className="grid gap-3 sm:grid-cols-2">
          <Select
            bordered
            borderColor="separator"
            borderRadius="lg"
            formatMultipleSelection={t.selected}
            label={t.factories}
            options={choices.factories.map((factory) => ({
              id: factory.value,
              label: factory.label,
            }))}
            placeholder={t.allFactories}
            selectedKeys={filter.factoryCodes ?? []}
            selectionMode="multiple"
            onMultiSelectionChange={(factoryCodes) =>
              onFilter({ factoryCodes })
            }
          />
          {/* The page filter's picker: grouped into Non TNR, TNR and FSC
              submenus, with the TNR / FSC markers. */}
          <MaterialFilter
            formatMultipleSelection={t.selected}
            label={t.materials}
            materials={choices.materials}
            placeholder={t.allMaterials}
            selected={filter.materialDescriptions ?? []}
            onChange={(materialDescriptions) =>
              onFilter({ materialDescriptions })
            }
          />
          <DatePicker
            label={t.fromDate}
            language={language}
            maxDate={filter.toDate ?? choices.dateRange.lastDate}
            minDate={choices.dateRange.firstDate}
            placeholder={t.followPage}
            value={filter.fromDate}
            onChange={(fromDate) => onFilter({ fromDate })}
          />
          <DatePicker
            label={t.toDate}
            language={language}
            maxDate={choices.dateRange.lastDate}
            minDate={filter.fromDate ?? choices.dateRange.firstDate}
            placeholder={t.followPage}
            value={filter.toDate}
            onChange={(toDate) => onFilter({ toDate })}
          />
        </div>
        {hasFilter ? (
          <Button.Native
            className="self-start text-sm font-semibold text-muted underline-offset-2 hover:text-danger hover:underline"
            type="button"
            onClick={this.props.onClear}
          >
            {t.clearFilter}
          </Button.Native>
        ) : null}
      </EditorSection>
    );
  }
}
