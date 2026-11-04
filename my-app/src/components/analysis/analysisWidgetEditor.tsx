"use client";

import type {
  AnalysisChartType,
  AnalysisDimension,
  AnalysisMeasure,
} from "@/src/core/models/analysis/analysisMetric.model";
import type {
  AnalysisWidgetFilter,
  AnalysisWidgetModel,
  AnalysisWidgetSettings,
} from "@/src/core/models/analysis/analysisWidget.model";
import type { DashboardFilterOptions } from "@/src/core/models/dashboard/dashboardFilter.model";
import type { LanguageMode } from "@/src/lib/navigation";

import { Component, type ReactNode } from "react";
import { Modal } from "@heroui/react";
import { X } from "lucide-react";

import {
  chartDimensionOptions,
  chartMeasureOptions,
  getChartAxes,
} from "@/src/components/analysis/chartBuilderOptions";
import { getMetricLabel } from "@/src/components/analysis/metricPresentation";
import { Autocomplete } from "@/src/components/ui/autocomplete";
import { Button } from "@/src/components/ui/button";
import { Checkbox } from "@/src/components/ui/checkbox";
import { DatePicker } from "@/src/components/ui/datePicker";
import { Input } from "@/src/components/ui/input";
import { Select } from "@/src/components/ui/select";
import {
  findAnalysisMetric,
  getAnalysisMetric,
  getMeasureDimensions,
  getMetricChartTypes,
} from "@/src/core/domain/analysisMetrics";
import { getDictionary } from "@/src/i18n/dictionary";
import {
  analysisLimitOptions,
  analysisSpanOptions,
  createAnalysisWidget,
  getMetricSplits,
  maxAnalysisTitleLength,
} from "@/src/lib/analysisWidgets";

export type AnalysisFilterChoices = Pick<
  DashboardFilterOptions,
  "factories" | "materials" | "dateRange"
>;

type AnalysisWidgetEditorProps = {
  choices: AnalysisFilterChoices;
  language: LanguageMode;
  mode: "create" | "edit";
  widget: AnalysisWidgetModel;
  onCancel: () => void;
  onSubmit: (widget: AnalysisWidgetModel) => void;
};

type AnalysisWidgetEditorState = {
  draft: AnalysisWidgetModel;
  targetText: string;
};

/** Chart types that draw axes, so reference lines and value labels apply. */
const axisCharts: AnalysisChartType[] = ["line", "column", "bar"];

const Section = ({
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

// One editor for adding and changing a chart, so both use the same choices:
// a measure, what to compare it by, then how it looks.
export class AnalysisWidgetEditor extends Component<
  AnalysisWidgetEditorProps,
  AnalysisWidgetEditorState
> {
  state: AnalysisWidgetEditorState = {
    draft: this.props.widget,
    targetText: this.props.widget.settings.target?.toString() ?? "",
  };

  private getMetric() {
    return getAnalysisMetric(this.state.draft.metricId)!;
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

  private selectMetric(measure: AnalysisMeasure, dimension: AnalysisDimension) {
    const metric = findAnalysisMetric(measure, dimension);
    const { draft } = this.state;
    const widget =
      metric &&
      createAnalysisWidget(metric.id, {
        chartType: draft.chartType,
        settings: draft.settings,
        // A change between a ranking and a series takes that kind's width.
        span: metric.kind === this.getMetric().kind ? draft.span : undefined,
      });

    if (widget) {
      this.setState({ draft: widget });
    }
  }

  private handleMeasure = (value: string) => {
    const measure = value as AnalysisMeasure;
    const dimensions = getMeasureDimensions(measure);
    const current = this.getMetric().dimension;

    this.selectMetric(
      measure,
      dimensions.includes(current) ? current : dimensions[0],
    );
  };

  private handleDimension = (value: string) => {
    this.selectMetric(this.getMetric().measure, value as AnalysisDimension);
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

  private renderSelect(
    label: string,
    selectedKey: string,
    options: { id: string; label: string }[],
    onChange: (value: string) => void,
  ) {
    return (
      <Select
        bordered
        borderColor="separator"
        label={label}
        options={options}
        selectedKey={selectedKey}
        onSelectionChange={onChange}
      />
    );
  }

  private renderDataSection() {
    const { language } = this.props;
    const t = getDictionary(language).analysis;
    const metric = this.getMetric();
    const { draft } = this.state;

    return (
      <Section title={t.editor.dataSection}>
        <div className="grid gap-3 sm:grid-cols-3">
          {this.renderSelect(
            t.editor.measure,
            metric.measure,
            chartMeasureOptions(language),
            this.handleMeasure,
          )}
          {this.renderSelect(
            t.editor.dimension,
            metric.dimension,
            chartDimensionOptions(metric.measure, language),
            this.handleDimension,
          )}
          {this.renderSelect(
            t.editor.chartType,
            draft.chartType,
            getMetricChartTypes(metric).map((id) => ({
              id,
              label: t.chartTypes[id],
            })),
            (value) =>
              this.setState({
                draft: { ...draft, chartType: value as AnalysisChartType },
              }),
          )}
        </div>
        <p className="rounded-lg bg-surface-secondary px-3 py-2 text-xs text-muted">
          {this.getAxesText()}
        </p>
      </Section>
    );
  }

  private getAxesText() {
    const { language } = this.props;
    const t = getDictionary(language).analysis.editor;
    const metric = this.getMetric();
    const { chartType } = this.state.draft;
    const axes = getChartAxes(
      metric.measure,
      metric.dimension,
      chartType,
      language,
    );

    if (chartType === "kpi") return `${t.axesKpi}: ${axes.vertical}`;

    const label =
      chartType === "pie"
        ? t.axesPie
        : chartType === "table"
          ? t.axesTable
          : t.axesChart;

    return `${label}: ${axes.horizontal} / ${axes.vertical}`;
  }

  private renderDisplaySection() {
    const { language } = this.props;
    const t = getDictionary(language).analysis;
    const metric = this.getMetric();
    const { draft, targetText } = this.state;
    const { settings, chartType } = draft;
    const isSeries = metric.kind === "series";
    const splits = getMetricSplits(metric);
    const hasAxes = axisCharts.includes(chartType);
    const summaries = (["latest", "average", "total"] as const).filter(
      (summary) => summary !== "total" || metric.additive,
    );
    const period = t.periods[settings.period];

    return (
      <Section title={t.editor.displaySection}>
        <Input
          bordered
          borderColor="separator"
          label={t.editor.title}
          maxLength={maxAnalysisTitleLength}
          placeholder={getMetricLabel(metric, language)}
          value={settings.title ?? ""}
          onChange={(title: string) => this.setSettings({ title })}
        />
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {this.renderSelect(
            isSeries ? t.editor.limitSeries : t.editor.limitRanking,
            String(settings.limit),
            analysisLimitOptions.map((limit) => ({
              id: String(limit),
              label: t.editor.limitOption(limit),
            })),
            (value) => this.setSettings({ limit: Number(value) }),
          )}
          {!isSeries
            ? this.renderSelect(
                t.editor.sort,
                settings.sort,
                (["desc", "asc", "name"] as const).map((id) => ({
                  id,
                  label: t.sorts[id],
                })),
                (value) =>
                  this.setSettings({
                    sort: value as AnalysisWidgetSettings["sort"],
                  }),
              )
            : null}
          {isSeries
            ? this.renderSelect(
                t.editor.period,
                settings.period,
                (["month", "quarter", "year"] as const).map((id) => ({
                  id,
                  label: t.periods[id],
                })),
                (value) =>
                  this.setSettings({
                    period: value as AnalysisWidgetSettings["period"],
                  }),
              )
            : null}
          {isSeries && splits.length > 1
            ? this.renderSelect(
                t.editor.split,
                settings.split,
                splits.map((id) => ({ id, label: t.splits[id] })),
                (value) =>
                  this.setSettings({
                    split: value as AnalysisWidgetSettings["split"],
                  }),
              )
            : null}
          {isSeries && chartType === "kpi"
            ? this.renderSelect(
                t.editor.summary,
                settings.summary,
                summaries.map((id) => ({
                  id,
                  label:
                    id === "latest"
                      ? t.summaries.latest(period)
                      : id === "total"
                        ? t.summaries.total
                        : metric.additive
                          ? t.summaries.average(period)
                          : t.summaries.averageAll,
                })),
                (value) =>
                  this.setSettings({
                    summary: value as AnalysisWidgetSettings["summary"],
                  }),
              )
            : null}
          {hasAxes ? (
            <Input
              bordered
              borderColor="separator"
              inputProps={{ inputMode: "decimal" }}
              label={t.editor.target}
              placeholder={t.editor.targetPlaceholder}
              suffix={metric.unit === "percent" ? "%" : undefined}
              value={targetText}
              onChange={this.handleTarget}
            />
          ) : null}
        </div>
        {hasAxes ? (
          <div className="flex flex-wrap gap-x-6 gap-y-2 text-sm">
            <Checkbox
              isSelected={settings.dataLabels}
              onChange={(dataLabels: boolean) =>
                this.setSettings({ dataLabels })
              }
            >
              {t.editor.dataLabels}
            </Checkbox>
            <Checkbox
              isSelected={settings.averageLine}
              onChange={(averageLine: boolean) =>
                this.setSettings({ averageLine })
              }
            >
              {t.editor.averageLine}
            </Checkbox>
          </div>
        ) : null}
      </Section>
    );
  }

  private renderFilterSection() {
    const { choices, language } = this.props;
    const dictionary = getDictionary(language);
    const t = dictionary.analysis.editor;
    const { filter } = this.state.draft.settings;
    const hasFilter = Object.keys(filter).length > 0;

    return (
      <Section hint={t.filterHint} title={t.filterSection}>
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
              this.setFilter({ factoryCodes })
            }
          />
          <Autocomplete
            bordered
            borderColor="separator"
            borderRadius="lg"
            formatMultipleSelection={t.selected}
            label={t.materials}
            options={choices.materials.map((material) => ({
              id: material,
              label: material,
            }))}
            placeholder={t.allMaterials}
            searchPlaceholder={dictionary.filterShell.searchMaterial}
            selectionMode="multiple"
            value={filter.materialDescriptions ?? []}
            onChange={(keys) =>
              this.setFilter({
                materialDescriptions: Array.isArray(keys)
                  ? keys.map(String)
                  : [],
              })
            }
          />
          <DatePicker
            label={t.fromDate}
            language={language}
            maxDate={filter.toDate ?? choices.dateRange.lastDate}
            minDate={choices.dateRange.firstDate}
            placeholder={t.followPage}
            value={filter.fromDate}
            onChange={(fromDate) => this.setFilter({ fromDate })}
          />
          <DatePicker
            label={t.toDate}
            language={language}
            maxDate={choices.dateRange.lastDate}
            minDate={filter.fromDate ?? choices.dateRange.firstDate}
            placeholder={t.followPage}
            value={filter.toDate}
            onChange={(toDate) => this.setFilter({ toDate })}
          />
        </div>
        {hasFilter ? (
          <Button.Native
            className="self-start text-sm font-semibold text-muted underline-offset-2 hover:text-danger hover:underline"
            type="button"
            onClick={() => this.setSettings({ filter: {} })}
          >
            {t.clearFilter}
          </Button.Native>
        ) : null}
      </Section>
    );
  }

  private renderLayoutSection() {
    const t = getDictionary(this.props.language).analysis;
    const { draft } = this.state;

    return (
      <Section title={t.editor.layoutSection}>
        <div className="grid gap-3 sm:grid-cols-2">
          {this.renderSelect(
            t.editor.width,
            String(draft.span),
            analysisSpanOptions.map((span) => ({
              id: String(span),
              label: t.spans[span],
            })),
            (value) =>
              this.setState({
                draft: {
                  ...draft,
                  span: Number(value) as AnalysisWidgetModel["span"],
                },
              }),
          )}
          {this.renderSelect(
            t.editor.height,
            draft.settings.height,
            (["sm", "md", "lg"] as const).map((id) => ({
              id,
              label: t.heights[id],
            })),
            (value) =>
              this.setSettings({
                height: value as AnalysisWidgetSettings["height"],
              }),
          )}
        </div>
      </Section>
    );
  }

  render() {
    const { language, mode, onCancel } = this.props;
    const t = getDictionary(language).analysis.editor;

    return (
      <Modal.Backdrop isOpen onOpenChange={(open) => !open && onCancel()}>
        <Modal.Container placement="center" scroll="inside" size="lg">
          {/* Header, body and footer pad themselves; with the dialog's own
              padding the footer's bottom padding was clipped. */}
          <Modal.Dialog className="p-0 sm:max-w-3xl">
            <div className="flex min-h-0 flex-1 flex-col">
              <div className="flex shrink-0 items-start justify-between gap-3 border-b border-separator/70 px-4 py-4 sm:px-6">
                <Modal.Heading className="text-lg font-bold text-foreground">
                  {mode === "create" ? t.createTitle : t.editTitle}
                </Modal.Heading>
                <Button
                  aria-label={t.close}
                  className="rounded-lg p-2 text-muted hover:bg-surface-secondary"
                  onClick={onCancel}
                >
                  <X size={18} />
                </Button>
              </div>
              <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-4 py-4 sm:px-6">
                {this.renderDataSection()}
                {this.renderDisplaySection()}
                {this.renderFilterSection()}
                {this.renderLayoutSection()}
              </div>
              <div className="flex shrink-0 justify-end gap-3 border-t border-separator/70 px-4 py-4 sm:px-6">
                <Button borderRadius="lg" variant="outline" onClick={onCancel}>
                  {t.cancel}
                </Button>
                <Button
                  borderRadius="lg"
                  className="font-bold"
                  variant="primary"
                  onClick={this.handleSubmit}
                >
                  {mode === "create" ? t.add : t.save}
                </Button>
              </div>
            </div>
          </Modal.Dialog>
        </Modal.Container>
      </Modal.Backdrop>
    );
  }
}
