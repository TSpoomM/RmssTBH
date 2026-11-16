"use client";

import type {
  AnalysisChartType,
  AnalysisDimension,
  AnalysisMeasure,
} from "@/src/core/models/analysis";
import type {
  AnalysisWidgetFilter,
  AnalysisWidgetModel,
  AnalysisWidgetSettings,
} from "@/src/core/models/analysis";
import type { LanguageMode } from "@/src/lib/navigation";

import { Component } from "react";
import { Modal } from "@heroui/react";
import { X } from "lucide-react";

import {
  chartDimensionOptions,
  chartMeasureOptions,
  getChartAxes,
} from "@/src/components/analysis/chartBuilderOptions";
import {
  DisplaySection,
  EditorSection,
  EditorSelect,
  FilterSection,
  type AnalysisFilterChoices,
} from "@/src/components/analysis/widgetEditorSections";
import { Button } from "@/src/components/ui/button";
import {
  findAnalysisMetric,
  getAnalysisMetric,
  getMeasureDimensions,
  getMetricChartTypes,
} from "@/src/core/domain/analysis/metrics";
import {
  analysisSpanOptions,
  createAnalysisWidget,
  maxAnalysisTitleLength,
} from "@/src/core/domain/analysis/widgets";
import { getDictionary } from "@/src/i18n/dictionary";

export type { AnalysisFilterChoices } from "@/src/components/analysis/widgetEditorSections";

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

  private renderDataSection() {
    const { language } = this.props;
    const t = getDictionary(language).analysis;
    const metric = this.getMetric();
    const { draft } = this.state;

    return (
      <EditorSection title={t.editor.dataSection}>
        <div className="grid gap-3 sm:grid-cols-3">
          <EditorSelect
            label={t.editor.measure}
            options={chartMeasureOptions(language)}
            selectedKey={metric.measure}
            onChange={this.handleMeasure}
          />
          <EditorSelect
            label={t.editor.dimension}
            options={chartDimensionOptions(metric.measure, language)}
            selectedKey={metric.dimension}
            onChange={this.handleDimension}
          />
          <EditorSelect
            label={t.editor.chartType}
            options={getMetricChartTypes(metric).map((id) => ({
              id,
              label: t.chartTypes[id],
            }))}
            selectedKey={draft.chartType}
            onChange={(value) =>
              this.setState({
                draft: { ...draft, chartType: value as AnalysisChartType },
              })
            }
          />
        </div>
        <p className="rounded-lg bg-surface-secondary px-3 py-2 text-xs text-muted">
          {this.getAxesText()}
        </p>
      </EditorSection>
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

  private renderLayoutSection() {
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
                <DisplaySection
                  language={this.props.language}
                  metric={this.getMetric()}
                  targetText={this.state.targetText}
                  widget={this.state.draft}
                  onSettings={this.setSettings}
                  onTarget={this.handleTarget}
                />
                <FilterSection
                  choices={this.props.choices}
                  filter={this.state.draft.settings.filter}
                  language={this.props.language}
                  onClear={() => this.setSettings({ filter: {} })}
                  onFilter={this.setFilter}
                />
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
