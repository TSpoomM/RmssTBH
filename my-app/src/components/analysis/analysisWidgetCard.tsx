"use client";

import { Button } from "@/src/components/ui/button";

import { Component } from "react";
import clsx from "clsx";
import {
  ChartBar,
  ChartColumn,
  ChartLine,
  ChartPie,
  Maximize2,
  Minimize2,
  MoveLeft,
  MoveRight,
  Sigma,
  Table as TableIcon,
  Trash2,
} from "lucide-react";

import { AnalysisChartView } from "@/src/components/analysis/analysisChartView";
import { Panel, PanelHeader } from "@/src/components/layout/panel";
import { Select } from "@/src/components/ui/select";
import {
  analysisMetricGroupOrder,
  analysisMetrics,
  getMetricChartTypes,
} from "@/src/core/domain/analysisMetrics";
import type {
  AnalysisChartType,
  AnalysisMetricModel,
} from "@/src/core/models/analysis/analysisMetric.model";
import {
  getMetricDescription,
  getMetricGroupLabel,
  getMetricLabel,
} from "@/src/components/analysis/metricPresentation";
import type {
  AnalysisDataset,
  AnalysisWidgetModel,
} from "@/src/core/models/analysis/analysisWidget.model";
import { getDictionary } from "@/src/i18n/dictionary";
import type { LanguageMode } from "@/src/lib/navigation";

type AnalysisWidgetCardProps = {
  canMoveLeft: boolean;
  canMoveRight: boolean;
  dataset: AnalysisDataset | null;
  index: number;
  isPending: boolean;
  language: LanguageMode;
  metric: AnalysisMetricModel;
  widget: AnalysisWidgetModel;
  onChangeChartType: (index: number, chartType: AnalysisChartType) => void;
  onChangeMetric: (index: number, metricId: string) => void;
  onMove: (index: number, offset: number) => void;
  onRemove: (index: number) => void;
  onToggleSpan: (index: number) => void;
};

const chartTypeIcons: Record<AnalysisChartType, typeof ChartLine> = {
  line: ChartLine,
  column: ChartColumn,
  bar: ChartBar,
  pie: ChartPie,
  table: TableIcon,
  kpi: Sigma,
};

const iconButtonClassName =
  "grid size-9 shrink-0 place-items-center rounded-lg border border-separator text-muted transition-colors hover:border-accent hover:text-accent disabled:opacity-35 disabled:hover:border-separator disabled:hover:text-muted";

const buildMetricOptions = (language: LanguageMode) =>
  analysisMetricGroupOrder.flatMap((group) =>
    analysisMetrics
      .filter((metric) => metric.group === group)
      .map((metric) => {
        const groupLabel = getMetricGroupLabel(group, language);
        const label = getMetricLabel(metric, language);

        return {
          description: groupLabel,
          id: metric.id,
          label,
          textValue: `${groupLabel} ${label}`,
        };
      }),
  );

export class AnalysisWidgetCard extends Component<AnalysisWidgetCardProps> {
  private handleMetricChange = (metricId: string) => {
    this.props.onChangeMetric(this.props.index, metricId);
  };

  private renderChartTypeSwitch() {
    const { language, metric, widget } = this.props;
    const t = getDictionary(language);

    return (
      <div
        aria-label={t.analysis.widgetCard.chartTypeAriaLabel}
        className="inline-flex w-fit rounded-xl border border-separator bg-surface-secondary p-1"
        role="group"
      >
        {getMetricChartTypes(metric).map((chartType) => {
          const isActive = widget.chartType === chartType;
          const Icon = chartTypeIcons[chartType];
          const chartTypeLabel = t.analysis.chartTypes[chartType];

          return (
            <Button.Native
              key={chartType}
              aria-label={chartTypeLabel}
              aria-pressed={isActive}
              className={clsx(
                "grid size-9 place-items-center rounded-lg transition-colors disabled:opacity-40",
                isActive
                  ? "bg-accent text-accent-foreground shadow-sm"
                  : "text-muted hover:bg-accent-soft hover:text-accent",
              )}
              title={chartTypeLabel}
              type="button"
              onClick={() =>
                this.props.onChangeChartType(this.props.index, chartType)
              }
            >
              <Icon size={17} strokeWidth={2.2} />
            </Button.Native>
          );
        })}
      </div>
    );
  }

  private renderCardActions() {
    const {
      canMoveLeft,
      canMoveRight,
      index,
      language,
      onMove,
      onRemove,
      onToggleSpan,
      widget,
    } = this.props;
    const t = getDictionary(language).analysis.widgetCard;
    const isWide = widget.span === 2;

    return (
      <div className="flex items-center gap-1.5">
        <Button.Native
          aria-label={t.moveLeft}
          className={iconButtonClassName}
          disabled={!canMoveLeft}
          title={t.moveLeft}
          type="button"
          onClick={() => onMove(index, -1)}
        >
          <MoveLeft size={16} />
        </Button.Native>
        <Button.Native
          aria-label={t.moveRight}
          className={iconButtonClassName}
          disabled={!canMoveRight}
          title={t.moveRight}
          type="button"
          onClick={() => onMove(index, 1)}
        >
          <MoveRight size={16} />
        </Button.Native>
        <Button.Native
          aria-label={isWide ? t.collapse : t.expand}
          className={iconButtonClassName}
          title={isWide ? t.collapse : t.expand}
          type="button"
          onClick={() => onToggleSpan(index)}
        >
          {isWide ? <Minimize2 size={16} /> : <Maximize2 size={16} />}
        </Button.Native>
        <Button.Native
          aria-label={t.remove}
          className={clsx(
            iconButtonClassName,
            "hover:border-danger hover:text-danger",
          )}
          title={t.remove}
          type="button"
          onClick={() => onRemove(index)}
        >
          <Trash2 size={16} />
        </Button.Native>
      </div>
    );
  }

  render() {
    const { dataset, isPending, language, metric, widget } = this.props;
    const t = getDictionary(language);
    const chartHeight = widget.chartType === "pie" ? 340 : 380;

    return (
      <Panel className={clsx(widget.span === 2 && "xl:col-span-2")}>
        <PanelHeader
          actions={
            <>
              <Select
                bordered
                aria-label={t.analysis.widgetCard.metricAriaLabel}
                borderColor="separator"
                borderRadius="lg"
                className="min-w-0 sm:w-64"
                options={buildMetricOptions(language)}
                selectedKey={metric.id}
                triggerClassName="bg-field-background"
                onSelectionChange={this.handleMetricChange}
              />
              {this.renderChartTypeSwitch()}
              {this.renderCardActions()}
            </>
          }
          description={getMetricDescription(metric, language)}
          title={getMetricLabel(metric, language)}
        />

        {dataset ? (
          // Remount per metric/chart so Highcharts never diffs series in place.
          <div
            key={`${widget.metricId}|${widget.chartType}|${widget.span}`}
            className="min-w-0"
          >
            <AnalysisChartView
              chartType={widget.chartType}
              dataset={dataset}
              height={chartHeight}
              language={language}
              metric={metric}
            />
          </div>
        ) : isPending ? (
          <div
            aria-label={language === "th" ? "กำลังโหลดกราฟ" : "Loading chart"}
            className="grid min-h-[220px] place-items-center rounded-xl border border-separator bg-surface-secondary text-sm text-muted"
            role="status"
          >
            {language === "th" ? "กำลังโหลดกราฟ…" : "Loading chart…"}
          </div>
        ) : (
          <div className="grid min-h-[220px] place-items-center rounded-xl border border-dashed border-danger/60 text-sm font-semibold text-danger">
            {t.analysis.widgetCard.loadFailed}
          </div>
        )}
      </Panel>
    );
  }
}
