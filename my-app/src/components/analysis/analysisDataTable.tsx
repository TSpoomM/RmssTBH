"use client";

import { Component } from "react";
import type { AnalysisMetricModel } from "@/src/core/models/analysis/analysisMetric.model";
import {
  formatMetricValue,
  getMetricUnitText,
} from "@/src/components/analysis/metricPresentation";
import type { AnalysisDataset } from "@/src/core/models/analysis/analysisWidget.model";
import { getDictionary } from "@/src/i18n/dictionary";
import type { LanguageMode } from "@/src/lib/navigation";

type AnalysisDataTableProps = {
  dataset: AnalysisDataset;
  language: LanguageMode;
  metric: AnalysisMetricModel;
};

const headerClassName =
  "border border-separator bg-[var(--table-header)] px-3 py-2.5 text-left font-bold text-[var(--table-header-foreground)]";
const cellClassName = "border border-separator px-3 py-2.5";

export class AnalysisDataTable extends Component<AnalysisDataTableProps> {
  private renderRankingTable(
    items: { name: string; value: number }[],
    metric: AnalysisMetricModel,
    language: LanguageMode,
  ) {
    const t = getDictionary(language).analysis.dataTable;
    const unit = getMetricUnitText(metric.unit, language);

    return (
      <table className="w-full min-w-[420px] border-collapse text-left text-sm">
        <thead>
          <tr>
            <th className={`${headerClassName} w-16 text-center`}>{t.rank}</th>
            <th className={headerClassName}>{t.item}</th>
            <th className={`${headerClassName} text-right`}>
              {unit ? t.valueWithUnit(unit) : t.value}
            </th>
          </tr>
        </thead>
        <tbody>
          {items.map((item, index) => (
            <tr
              key={item.name}
              className={index % 2 === 0 ? "bg-surface-secondary/60" : "bg-surface"}
            >
              <td className={`${cellClassName} text-center tabular-nums text-muted`}>
                {index + 1}
              </td>
              <td className={`${cellClassName} font-semibold`}>
                <span className="block max-w-[26rem] truncate" title={item.name}>
                  {item.name}
                </span>
              </td>
              <td className={`${cellClassName} text-right font-bold tabular-nums`}>
                {formatMetricValue(metric, item.value, language)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    );
  }

  private renderSeriesTable(
    categories: string[],
    series: { name: string; data: (number | null)[] }[],
    metric: AnalysisMetricModel,
    language: LanguageMode,
  ) {
    const t = getDictionary(language).analysis.dataTable;

    return (
      <table className="w-full min-w-[520px] border-collapse text-left text-sm">
        <thead>
          <tr>
            <th className={headerClassName}>{t.month}</th>
            {series.map((entry) => (
              <th key={entry.name} className={`${headerClassName} text-right`}>
                {entry.name}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {categories.map((category, index) => (
            <tr
              key={category}
              className={index % 2 === 0 ? "bg-surface-secondary/60" : "bg-surface"}
            >
              <td className={`${cellClassName} font-semibold`}>{category}</td>
              {series.map((entry) => (
                <td
                  key={entry.name}
                  className={`${cellClassName} text-right tabular-nums`}
                >
                  {formatMetricValue(metric, entry.data[index] ?? null, language)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    );
  }

  render() {
    const { dataset, language, metric } = this.props;

    return (
      <div className="min-w-0 overflow-x-auto">
        {dataset.kind === "ranking"
          ? this.renderRankingTable(dataset.items, metric, language)
          : this.renderSeriesTable(
              dataset.categories,
              dataset.series,
              metric,
              language,
            )}
      </div>
    );
  }
}
