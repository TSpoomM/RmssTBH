"use client";

import { Component } from "react";
import { Plus, X } from "lucide-react";
import { Modal } from "@heroui/react";

import {
  AnalysisSavedViews,
  type AnalysisSavedViewActions,
} from "@/src/components/analysis/analysisSavedViews";
import { AnalysisWidgetCard } from "@/src/components/analysis/analysisWidgetCard";
import {
  AnalysisEmptyState,
  AnalysisWorkspaceBar,
} from "@/src/components/analysis/analysisWorkspaceParts";
import { Select } from "@/src/components/ui/select";
import {
  chartDimensionOptions,
  chartMeasureOptions,
  getChartAxes,
  getChartMetricId,
  getChartTypes,
  type ChartDimension,
  type ChartMeasure,
} from "@/src/components/analysis/chartBuilderOptions";
import {
  DashboardNavigationContext,
  type DashboardNavigation,
} from "@/src/components/ui/dashboardNavigationContext";
import {
  getAnalysisMetric,
  getDefaultChartType,
} from "@/src/core/domain/analysisMetrics";
import type { AnalysisChartType } from "@/src/core/models/analysis/analysisMetric.model";
import type {
  AnalysisPresetModel,
  AnalysisViewModel,
  AnalysisWidgetModel,
  AnalysisWidgetView,
} from "@/src/core/models/analysis/analysisWidget.model";
import { getDictionary } from "@/src/i18n/dictionary";
import {
  buildAnalysisQuery,
  createAnalysisWidget,
  defaultWidgetSpan,
  maxAnalysisWidgets,
} from "@/src/lib/analysisWidgets";
import type { LanguageMode } from "@/src/lib/navigation";
import { Button } from "../ui/button";

type AnalysisWorkspaceProps = AnalysisSavedViewActions & {
  items: AnalysisWidgetView[];
  language: LanguageMode;
  savedViews: AnalysisViewModel[];
};

type WorkspaceComponentProps = AnalysisWorkspaceProps & {
  currentSearch: string;
  isPending: boolean;
  onCommit: (widgets: AnalysisWidgetModel[]) => void;
};

type BuilderState = {
  open: boolean;
  measure: ChartMeasure;
  dimension: ChartDimension;
  chartType: AnalysisChartType;
};

class WorkspaceComponent extends Component<
  WorkspaceComponentProps,
  BuilderState
> {
  state: BuilderState = {
    open: false,
    measure: "volume",
    dimension: "month",
    chartType: "line",
  };
  private getWidgets() {
    return this.props.items.map((item) => item.widget);
  }

  private replaceAt(index: number, widget: AnalysisWidgetModel) {
    this.props.onCommit(
      this.getWidgets().map((item, itemIndex) =>
        itemIndex === index ? widget : item,
      ),
    );
  }

  private handleMeasure = (value: string) => {
    const measure = value as ChartMeasure;
    const dimension = chartDimensionOptions(measure, this.props.language)[0].id;
    this.setState({
      measure,
      dimension,
      chartType: getChartTypes(measure, dimension)[0],
    });
  };

  private handleDimension = (value: string) => {
    const dimension = value as ChartDimension;
    this.setState({
      dimension,
      chartType: getChartTypes(this.state.measure, dimension)[0],
    });
  };

  private handleAddChart = () => {
    const metricId = getChartMetricId(this.state.measure, this.state.dimension);
    const widget = metricId && createAnalysisWidget(metricId);
    if (!widget) return;
    this.props.onCommit([
      ...this.getWidgets(),
      { ...widget, chartType: this.state.chartType },
    ]);
    this.setState({ open: false });
  };

  private handleChangeMetric = (index: number, metricId: string) => {
    const metric = getAnalysisMetric(metricId);

    if (!metric) {
      return;
    }

    this.replaceAt(index, {
      metricId: metric.id,
      chartType: getDefaultChartType(metric),
      span: this.getWidgets()[index]?.span ?? defaultWidgetSpan(metric.id),
    });
  };

  private handleChangeChartType = (
    index: number,
    chartType: AnalysisChartType,
  ) => {
    const widget = this.getWidgets()[index];

    if (widget) {
      this.replaceAt(index, { ...widget, chartType });
    }
  };

  private handleToggleSpan = (index: number) => {
    const widget = this.getWidgets()[index];

    if (widget) {
      this.replaceAt(index, { ...widget, span: widget.span === 2 ? 1 : 2 });
    }
  };

  private handleMove = (index: number, offset: number) => {
    const widgets = this.getWidgets();
    const target = index + offset;

    if (target < 0 || target >= widgets.length) {
      return;
    }

    [widgets[index], widgets[target]] = [widgets[target], widgets[index]];
    this.props.onCommit(widgets);
  };

  private handleRemove = (index: number) => {
    this.props.onCommit(
      this.getWidgets().filter((_, itemIndex) => itemIndex !== index),
    );
  };

  private handleApplyPreset = (preset: AnalysisPresetModel) => {
    this.props.onCommit(preset.widgets);
  };

  private handleClearAll = () => {
    this.props.onCommit([]);
  };

  private renderGrid() {
    const { isPending, items, language } = this.props;

    return (
      <div
        aria-busy={isPending}
        className="grid min-w-0 grid-cols-1 gap-4 xl:grid-cols-2"
      >
        {items.map((item, index) => {
          const metric = getAnalysisMetric(item.widget.metricId);

          if (!metric) {
            return null;
          }

          return (
            <AnalysisWidgetCard
              key={`${index}-${item.widget.metricId}`}
              canMoveLeft={index > 0}
              canMoveRight={index < items.length - 1}
              dataset={item.dataset}
              index={index}
              isPending={isPending}
              language={language}
              metric={metric}
              widget={item.widget}
              onChangeChartType={this.handleChangeChartType}
              onChangeMetric={this.handleChangeMetric}
              onMove={this.handleMove}
              onRemove={this.handleRemove}
              onToggleSpan={this.handleToggleSpan}
            />
          );
        })}
      </div>
    );
  }

  render() {
    const { currentSearch, isPending, items, language, savedViews } =
      this.props;
    const t = getDictionary(language).analysis.workspaceBar;

    return (
      <div className="flex min-w-0 flex-col gap-5">
        <AnalysisWorkspaceBar
          language={language}
          maxWidgets={maxAnalysisWidgets}
          widgetCount={items.length}
          onClearAll={this.handleClearAll}
        >
          <Button
            className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-accent px-4 text-sm font-bold text-accent-foreground disabled:opacity-40"
            isDisabled={items.length >= maxAnalysisWidgets}
            onClick={() => this.setState((state) => ({ open: !state.open }))}
          >
            <Plus size={17} />
            {t.addChart}
          </Button>

          <AnalysisSavedViews
            currentSearch={currentSearch}
            deleteView={this.props.deleteView}
            isDisabled={isPending}
            language={language}
            savedViews={savedViews}
            saveView={this.props.saveView}
          />
        </AnalysisWorkspaceBar>

        <Modal.Backdrop
          isOpen={this.state.open}
          onOpenChange={(open) => this.setState({ open })}
        >
          <Modal.Container size="lg" placement="center" scroll="inside">
            <Modal.Dialog>
              <div className="p-4 sm:p-6">
                <div className="mb-4 flex items-start justify-between gap-3">
                  <div>
                    <Modal.Heading className="font-bold text-foreground">
                      {language === "th" ? "สร้างกราฟใหม่" : "Create a chart"}
                    </Modal.Heading>
                    <p className="text-sm text-muted">
                      {language === "th"
                        ? "เลือกค่าที่อยากดู สิ่งที่ใช้เปรียบเทียบ และรูปแบบกราฟ"
                        : "Choose a value, what to compare, and a chart type."}
                    </p>
                  </div>
                  <Button
                    aria-label={language === "th" ? "ปิด" : "Close"}
                    className="rounded-lg p-2 text-muted hover:bg-surface-secondary"
                    onClick={() => this.setState({ open: false })}
                  >
                    <X size={18} />
                  </Button>
                </div>
                <div className="grid gap-3 sm:grid-cols-3">
                  <Select
                    bordered
                    borderColor="separator"
                    label={language === "th" ? "1. ดูค่าอะไร" : "1. Value"}
                    options={chartMeasureOptions(language)}
                    selectedKey={this.state.measure}
                    onSelectionChange={this.handleMeasure}
                  />
                  <Select
                    bordered
                    borderColor="separator"
                    label={
                      language === "th" ? "2. เทียบตามอะไร" : "2. Compare by"
                    }
                    options={chartDimensionOptions(
                      this.state.measure,
                      language,
                    )}
                    selectedKey={this.state.dimension}
                    onSelectionChange={this.handleDimension}
                  />
                  <Select
                    bordered
                    borderColor="separator"
                    label={
                      language === "th" ? "3. รูปแบบกราฟ" : "3. Chart type"
                    }
                    options={getChartTypes(
                      this.state.measure,
                      this.state.dimension,
                    ).map((id) => ({
                      id,
                      label: getDictionary(language).analysis.chartTypes[id],
                    }))}
                    selectedKey={this.state.chartType}
                    onSelectionChange={(value) =>
                      this.setState({ chartType: value as AnalysisChartType })
                    }
                  />
                </div>
                <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-surface-secondary px-4 py-3 text-sm text-muted">
                  <span>
                    {this.state.chartType === "kpi"
                      ? `${language === "th" ? "ค่าที่แสดง" : "Value shown"}: ${getChartAxes(this.state.measure, this.state.dimension, this.state.chartType, language).vertical}`
                      : `${this.state.chartType === "pie" ? (language === "th" ? "ชิ้นกราฟ / ค่า" : "Slices / Value") : this.state.chartType === "table" ? (language === "th" ? "แถว / ค่า" : "Rows / Value") : language === "th" ? "แนวนอน / แนวตั้ง" : "Horizontal / Vertical"}: ${Object.values(getChartAxes(this.state.measure, this.state.dimension, this.state.chartType, language)).join(" / ")}`}
                  </span>
                  <Button
                    className="rounded-lg bg-accent px-4 py-2 font-bold text-accent-foreground"
                    onClick={this.handleAddChart}
                  >
                    {language === "th" ? "เพิ่มกราฟ" : "Add chart"}
                  </Button>
                </div>
              </div>
            </Modal.Dialog>
          </Modal.Container>
        </Modal.Backdrop>

        {items.length === 0 ? (
          <AnalysisEmptyState
            language={language}
            onApplyPreset={this.handleApplyPreset}
          />
        ) : (
          this.renderGrid()
        )}
      </div>
    );
  }
}

// Widgets live in the URL, so the server can load exactly the metrics on screen
// and a saved view is just a query string.
export class AnalysisWorkspace extends Component<
  AnalysisWorkspaceProps,
  { items: AnalysisWidgetView[]; isPending: boolean }
> {
  static contextType = DashboardNavigationContext;
  declare context: DashboardNavigation | null;
  state = { items: this.props.items, isPending: false };

  componentDidUpdate(prevProps: AnalysisWorkspaceProps) {
    if (prevProps.items !== this.props.items) {
      this.setState({ items: this.props.items, isPending: false });
    }
  }

  private handleCommit = (widgets: AnalysisWidgetModel[]) => {
    // Reflect edits immediately. Reuse data for an existing metric while the
    // server loads any newly added metric and confirms the URL change.
    const nextItems = widgets.map((widget) => ({
      widget,
      dataset:
        this.state.items.find(
          (item) => item.widget.metricId === widget.metricId,
        )?.dataset ?? null,
    }));

    const navigation = this.context;
    const nextQuery = buildAnalysisQuery(
      widgets,
      new URLSearchParams(navigation?.searchParams),
    );
    const currentSearch = navigation?.searchParams.toString() ?? "";
    this.setState({
      items: nextItems,
      isPending: nextQuery !== (currentSearch ? `?${currentSearch}` : ""),
    });
    navigation?.router.replace(`${navigation.pathname}${nextQuery}`, {
      scroll: false,
    });
  };

  render() {
    return (
      <WorkspaceComponent
        {...this.props}
        items={this.state.items}
        currentSearch={this.context?.searchParams.toString() ?? ""}
        isPending={this.state.isPending}
        onCommit={this.handleCommit}
      />
    );
  }
}
