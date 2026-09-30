"use client";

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
  analysisChartTypeLabels,
  analysisMetricGroupLabels,
  analysisMetricGroupOrder,
  analysisMetrics,
  getMetricChartTypes,
  type AnalysisChartType,
  type AnalysisMetricModel,
} from "@/src/core/models/analysis/analysisMetric.model";
import type {
  AnalysisDataset,
  AnalysisWidgetModel,
} from "@/src/core/models/analysis/analysisWidget.model";

type AnalysisWidgetCardProps = {
  canMoveLeft: boolean;
  canMoveRight: boolean;
  dataset: AnalysisDataset | null;
  index: number;
  isPending: boolean;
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

const metricOptions = analysisMetricGroupOrder.flatMap((group) =>
  analysisMetrics
    .filter((metric) => metric.group === group)
    .map((metric) => ({
      description: analysisMetricGroupLabels[group],
      id: metric.id,
      label: metric.label,
      textValue: `${analysisMetricGroupLabels[group]} ${metric.label}`,
    })),
);

export class AnalysisWidgetCard extends Component<AnalysisWidgetCardProps> {
  private handleMetricChange = (metricId: string) => {
    this.props.onChangeMetric(this.props.index, metricId);
  };

  private renderChartTypeSwitch() {
    const { isPending, metric, widget } = this.props;

    return (
      <div
        aria-label="รูปแบบกราฟ"
        className="inline-flex w-fit rounded-xl border border-separator bg-surface-secondary p-1"
        role="group"
      >
        {getMetricChartTypes(metric).map((chartType) => {
          const isActive = widget.chartType === chartType;
          const Icon = chartTypeIcons[chartType];

          return (
            <button
              key={chartType}
              aria-label={analysisChartTypeLabels[chartType]}
              aria-pressed={isActive}
              className={clsx(
                "grid size-9 place-items-center rounded-lg transition-colors disabled:opacity-40",
                isActive
                  ? "bg-accent text-accent-foreground shadow-sm"
                  : "text-muted hover:bg-accent-soft hover:text-accent",
              )}
              disabled={isPending}
              title={analysisChartTypeLabels[chartType]}
              type="button"
              onClick={() =>
                this.props.onChangeChartType(this.props.index, chartType)
              }
            >
              <Icon size={17} strokeWidth={2.2} />
            </button>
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
      isPending,
      onMove,
      onRemove,
      onToggleSpan,
      widget,
    } = this.props;
    const isWide = widget.span === 2;

    return (
      <div className="flex items-center gap-1.5">
        <button
          aria-label="ย้ายไปทางซ้าย"
          className={iconButtonClassName}
          disabled={isPending || !canMoveLeft}
          title="ย้ายไปทางซ้าย"
          type="button"
          onClick={() => onMove(index, -1)}
        >
          <MoveLeft size={16} />
        </button>
        <button
          aria-label="ย้ายไปทางขวา"
          className={iconButtonClassName}
          disabled={isPending || !canMoveRight}
          title="ย้ายไปทางขวา"
          type="button"
          onClick={() => onMove(index, 1)}
        >
          <MoveRight size={16} />
        </button>
        <button
          aria-label={isWide ? "ย่อเป็นครึ่งความกว้าง" : "ขยายเต็มความกว้าง"}
          className={iconButtonClassName}
          disabled={isPending}
          title={isWide ? "ย่อเป็นครึ่งความกว้าง" : "ขยายเต็มความกว้าง"}
          type="button"
          onClick={() => onToggleSpan(index)}
        >
          {isWide ? <Minimize2 size={16} /> : <Maximize2 size={16} />}
        </button>
        <button
          aria-label="ลบกราฟนี้"
          className={clsx(
            iconButtonClassName,
            "hover:border-danger hover:text-danger",
          )}
          disabled={isPending}
          title="ลบกราฟนี้"
          type="button"
          onClick={() => onRemove(index)}
        >
          <Trash2 size={16} />
        </button>
      </div>
    );
  }

  render() {
    const { dataset, isPending, metric, widget } = this.props;
    const chartHeight = widget.chartType === "pie" ? 340 : 380;

    return (
      <Panel className={clsx(widget.span === 2 && "xl:col-span-2")}>
        <PanelHeader
          actions={
            <>
              <Select
                bordered
                aria-label="ตัวชี้วัด"
                borderColor="separator"
                borderRadius="lg"
                className="min-w-0 sm:w-64"
                isDisabled={isPending}
                options={metricOptions}
                selectedKey={metric.id}
                triggerClassName="bg-field-background"
                onSelectionChange={this.handleMetricChange}
              />
              {this.renderChartTypeSwitch()}
              {this.renderCardActions()}
            </>
          }
          description={metric.description}
          title={metric.label}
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
              metric={metric}
            />
          </div>
        ) : (
          <div className="grid min-h-[220px] place-items-center rounded-xl border border-dashed border-danger/60 text-sm font-semibold text-danger">
            โหลดข้อมูลตัวชี้วัดนี้ไม่สำเร็จ
          </div>
        )}
      </Panel>
    );
  }
}
