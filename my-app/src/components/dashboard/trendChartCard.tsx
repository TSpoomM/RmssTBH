"use client";

import type { LanguageMode } from "@/src/lib/navigation";

import { Component, type ReactNode } from "react";

import { highchartsChartColors } from "@/src/components/charts/columnChart";
import { ThemedLineChart } from "@/src/components/charts/lineChart";
import { Panel, PanelHeader } from "@/src/components/layout/panel";
import { Select } from "@/src/components/ui/select";
import { getDictionary } from "@/src/i18n/dictionary";
import { formatMonthLabel, type TrendView } from "@/src/lib/chartData";

type TrendChartCardProps = {
  actions?: ReactNode;
  title: string;
  description?: string;
  language: LanguageMode;
  months: string[];
  views: TrendView[];
  height?: number;
};

type TrendChartCardState = {
  viewId: string;
};

// Data filtering (factory, material, date range) happens page-wide in
// DashboardFilterShell; this card only switches between metric views.
export class TrendChartCard extends Component<
  TrendChartCardProps,
  TrendChartCardState
> {
  state: TrendChartCardState = {
    viewId: this.props.views[0]?.id ?? "",
  };

  private handleViewChange = (viewId: string) => {
    this.setState({ viewId });
  };

  private getView() {
    return (
      this.props.views.find((view) => view.id === this.state.viewId) ??
      this.props.views[0]
    );
  }

  render() {
    const {
      actions,
      description,
      height = 360,
      language,
      months,
      title,
      views,
    } = this.props;
    const view = this.getView();
    const t = getDictionary(language).trendChartCard;

    if (!view) {
      return null;
    }

    const series = view.series.map((item, index) => ({
      color:
        item.color ??
        highchartsChartColors[index % highchartsChartColors.length],
      dashed: item.dashed,
      data: item.data,
      name: item.name,
    }));
    const hasData = series.some((item) =>
      item.data.some((value) => value !== null),
    );

    return (
      <Panel>
        <PanelHeader
          actions={
            actions ??
            (views.length > 1 ? (
              <Select
                bordered
                borderColor="separator"
                borderRadius="lg"
                className="min-w-0 sm:w-48"
                label={t.metricSelectLabel}
                options={views.map((item) => ({
                  id: item.id,
                  label: item.label,
                }))}
                selectedKey={view.id}
                triggerClassName="bg-field-background"
                onSelectionChange={this.handleViewChange}
              />
            ) : null)
          }
          description={description}
          title={title}
        />

        {months.length > 0 && hasData ? (
          // Remount per view/data so Highcharts never diffs series in place.
          <div key={`${view.id}|${months.join(",")}`} className="min-w-0">
            <ThemedLineChart
              additive={view.additive}
              categories={months.map((month) =>
                formatMonthLabel(month, language),
              )}
              height={height}
              language={language}
              legendEnabled={series.length > 1}
              plotLines={view.plotLines}
              series={series}
              valueDecimals={view.valueDecimals}
              valueSuffix={view.valueSuffix}
              yAxisTitle={view.yAxisTitle}
              yMax={view.yMax}
              yMin={view.yMin}
            />
          </div>
        ) : (
          <div className="grid min-h-[240px] place-items-center rounded-xl border border-dashed border-separator text-sm font-semibold text-muted">
            {t.noData}
          </div>
        )}
      </Panel>
    );
  }
}
