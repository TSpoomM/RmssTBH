"use client";

import type {
  AnalysisChartType,
  AnalysisMetricModel,
} from "@/src/core/models/analysis";
import type {
  AnalysisDataset,
  AnalysisWidgetModel,
  AnalysisWidgetSpan,
} from "@/src/core/models/analysis";
import type { LanguageMode } from "@/src/lib/navigation";

import { Component, type DragEvent, type KeyboardEvent } from "react";
import clsx from "clsx";
import {
  ChartArea,
  ChartBar,
  ChartColumn,
  ChartColumnStacked,
  ChartLine,
  ChartPie,
  ChartScatter,
  Donut,
  Percent,
  Copy,
  Filter,
  GripVertical,
  Settings2,
  Sigma,
  Map as MapIcon,
  FileSpreadsheet,
  ChartNoAxesCombined,
  Table as TableIcon,
  Trash2,
} from "lucide-react";

import { Button } from "@/src/components/ui/button";
import { AnalysisChartView } from "@/src/components/analysis/chartView";
import { Panel, PanelHeader } from "@/src/components/layout/panel";
import { getMetricChartTypes } from "@/src/core/domain/analysis/metrics";
import {
  getMetricDescription,
  getWidgetTitle,
} from "@/src/components/analysis/metricPresentation";
import { getDictionary } from "@/src/i18n/dictionary";
import { getMetricSplits } from "@/src/core/domain/analysis/widgets";

type AnalysisWidgetCardProps = {
  canDuplicate: boolean;
  dataset: AnalysisDataset | null;
  index: number;
  isDragging: boolean;
  isDropTarget: boolean;
  isPending: boolean;
  language: LanguageMode;
  metric: AnalysisMetricModel;
  widget: AnalysisWidgetModel;
  onChangeChartType: (index: number, chartType: AnalysisChartType) => void;
  onDragEnd: () => void;
  onDragEnter: (index: number) => void;
  onDragStart: (index: number) => void;
  onDrop: (index: number) => void;
  onDuplicate: (index: number) => void;
  onEdit: (index: number) => void;
  onMove: (index: number, offset: number) => void;
  onRemove: (index: number) => void;
};

const chartTypeIcons: Record<AnalysisChartType, typeof ChartLine> = {
  line: ChartLine,
  column: ChartColumn,
  bar: ChartBar,
  pie: ChartPie,
  table: TableIcon,
  kpi: Sigma,
  map: MapIcon,
  report: FileSpreadsheet,
  combo: ChartNoAxesCombined,
  area: ChartArea,
  stacked: ChartColumnStacked,
  percent: Percent,
  donut: Donut,
  scatter: ChartScatter,
};

// Full class names, so Tailwind keeps them.
const spanClassNames: Record<AnalysisWidgetSpan, string> = {
  2: "xl:col-span-2",
  3: "xl:col-span-3",
  4: "xl:col-span-4",
  6: "xl:col-span-6",
};

const chartHeights = { sm: 260, md: 380, lg: 520 } as const;

const iconButtonClassName =
  "grid size-9 shrink-0 place-items-center rounded-lg border border-separator text-muted transition-colors hover:border-accent hover:text-accent disabled:opacity-35 disabled:hover:border-separator disabled:hover:text-muted";

const badgeClassName =
  "inline-flex items-center gap-1 rounded-full bg-surface-secondary px-2 py-0.5 text-xs font-semibold text-muted";

export class AnalysisWidgetCard extends Component<AnalysisWidgetCardProps> {
  private handleDragStart = (event: DragEvent<HTMLElement>) => {
    const card = event.currentTarget.closest("section");

    event.dataTransfer.effectAllowed = "move";
    event.dataTransfer.setData("text/plain", String(this.props.index));
    if (card) event.dataTransfer.setDragImage(card, 24, 24);
    this.props.onDragStart(this.props.index);
  };

  private handleDragOver = (event: DragEvent<HTMLElement>) => {
    event.preventDefault();
    event.dataTransfer.dropEffect = "move";
  };

  private handleDrop = (event: DragEvent<HTMLElement>) => {
    event.preventDefault();
    this.props.onDrop(this.props.index);
  };

  private handleHandleKey = (event: KeyboardEvent<HTMLButtonElement>) => {
    const offset = { ArrowLeft: -1, ArrowUp: -1, ArrowRight: 1, ArrowDown: 1 }[
      event.key
    ];

    if (offset) {
      event.preventDefault();
      this.props.onMove(this.props.index, offset);
    }
  };

  private renderChartTypeSwitch() {
    const { index, language, metric, widget, onChangeChartType } = this.props;
    const t = getDictionary(language).analysis;

    return (
      <div
        aria-label={t.widgetCard.chartTypeAriaLabel}
        className="inline-flex w-fit max-w-full flex-wrap rounded-xl border border-separator bg-surface-secondary p-1"
        role="group"
      >
        {getMetricChartTypes(metric).map((chartType) => {
          const isActive = widget.chartType === chartType;
          const Icon = chartTypeIcons[chartType];

          return (
            <Button.Native
              key={chartType}
              aria-label={t.chartTypes[chartType]}
              aria-pressed={isActive}
              className={clsx(
                "grid size-8 place-items-center rounded-lg transition-colors",
                isActive
                  ? "bg-accent text-accent-foreground shadow-sm"
                  : "text-muted hover:bg-accent-soft hover:text-accent",
              )}
              title={t.chartTypes[chartType]}
              type="button"
              onClick={() => onChangeChartType(index, chartType)}
            >
              <Icon size={16} strokeWidth={2.2} />
            </Button.Native>
          );
        })}
      </div>
    );
  }

  private renderActions() {
    const { canDuplicate, index, language, onDuplicate, onEdit, onRemove } =
      this.props;
    const t = getDictionary(language).analysis.widgetCard;

    return (
      <div className="flex items-center gap-1.5">
        <Button.Native
          aria-label={t.settings}
          className={iconButtonClassName}
          title={t.settings}
          type="button"
          onClick={() => onEdit(index)}
        >
          <Settings2 size={16} />
        </Button.Native>
        <Button.Native
          aria-label={t.duplicate}
          className={iconButtonClassName}
          disabled={!canDuplicate}
          title={t.duplicate}
          type="button"
          onClick={() => onDuplicate(index)}
        >
          <Copy size={16} />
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

  // Shows which settings shape the numbers, so two similar charts can be told apart.
  private renderBadges() {
    const { language, metric, widget } = this.props;
    const t = getDictionary(language).analysis;
    const { settings } = widget;
    const badges: string[] = [];

    if (metric.kind === "series") {
      if (settings.period !== "month") badges.push(t.periods[settings.period]);
      if (getMetricSplits(metric).length > 1)
        badges.push(t.splits[settings.split]);
    } else if (metric.kind === "ranking" && widget.chartType !== "kpi") {
      badges.push(t.widgetCard.top(settings.limit));
      if (settings.sort !== "desc") badges.push(t.sorts[settings.sort]);
    }
    if (settings.target !== undefined)
      badges.push(`${t.widgetCard.target} ${settings.target}`);

    const hasFilter = Object.keys(settings.filter).length > 0;

    if (!badges.length && !hasFilter) return null;

    return (
      <div className="flex flex-wrap gap-1.5">
        {badges.map((badge) => (
          <span key={badge} className={badgeClassName}>
            {badge}
          </span>
        ))}
        {hasFilter ? (
          <span className={clsx(badgeClassName, "bg-accent-soft text-accent")}>
            <Filter size={12} />
            {t.widgetCard.filtered}
          </span>
        ) : null}
      </div>
    );
  }

  render() {
    const {
      dataset,
      isDragging,
      isDropTarget,
      isPending,
      language,
      metric,
      widget,
    } = this.props;
    const t = getDictionary(language).analysis.widgetCard;
    const height = chartHeights[widget.settings.height];

    return (
      <Panel
        className={clsx(
          spanClassNames[widget.span],
          "transition-[opacity,box-shadow]",
          isDragging && "opacity-40",
          isDropTarget && "ring-2 ring-accent",
        )}
        onDragEnter={() => this.props.onDragEnter(this.props.index)}
        onDragOver={this.handleDragOver}
        onDrop={this.handleDrop}
      >
        <div className="flex items-start gap-2">
          <Button.Native
            draggable
            aria-label={t.dragHandle}
            className="mt-0.5 grid size-7 shrink-0 cursor-grab place-items-center rounded-md text-muted hover:bg-surface-secondary hover:text-foreground active:cursor-grabbing"
            title={t.dragHandle}
            type="button"
            onDragEnd={this.props.onDragEnd}
            onDragStart={this.handleDragStart}
            onKeyDown={this.handleHandleKey}
          >
            <GripVertical size={16} />
          </Button.Native>
          <div className="min-w-0 flex-1">
            <PanelHeader
              actions={
                <>
                  {this.renderChartTypeSwitch()}
                  {this.renderActions()}
                </>
              }
              description={getMetricDescription(metric, language)}
              title={getWidgetTitle(widget, metric, language)}
            />
          </div>
        </div>
        {this.renderBadges()}

        {dataset ? (
          // Remount per chart setup so Highcharts never diffs series in place.
          <div key={JSON.stringify(widget)} className="min-w-0">
            <AnalysisChartView
              dataset={dataset}
              height={widget.chartType === "pie" ? height - 40 : height}
              language={language}
              metric={metric}
              widget={widget}
            />
          </div>
        ) : isPending ? (
          <div
            aria-label={t.loading}
            className="grid min-h-[220px] place-items-center rounded-xl border border-separator bg-surface-secondary text-sm text-muted"
            role="status"
          >
            {t.loading}
          </div>
        ) : (
          <div className="grid min-h-[220px] place-items-center rounded-xl border border-dashed border-danger/60 text-sm font-semibold text-danger">
            {t.loadFailed}
          </div>
        )}
      </Panel>
    );
  }
}
