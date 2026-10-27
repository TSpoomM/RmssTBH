"use client";

import { Component } from "react";
import { TrendChartCard } from "@/src/components/dashboard/trendChartCard";
import { Select } from "@/src/components/ui/select";
import type {
  MonthlyGroupedQualityModel,
  MonthlyMaterialQualityModel,
} from "@/src/core/models/dashboard/qualityRisk.model";
import { getDictionary } from "@/src/i18n/dictionary";
import { pivotMonthlySeries, type TrendView } from "@/src/lib/chartData";
import type { LanguageMode } from "@/src/lib/navigation";

type QualityTrendMode = "all" | "material";
type QualityTrendKind = "coverage" | "average";

type QualityTrendChartsProps = {
  language: LanguageMode;
  months: string[];
  overall: MonthlyMaterialQualityModel[];
  byMaterial: MonthlyGroupedQualityModel[];
};

type QualityTrendCardProps = QualityTrendChartsProps & {
  kind: QualityTrendKind;
};

type QualityTrendCardState = {
  mode: QualityTrendMode;
  testName: string;
};

const testNames = ["DRC", "Dirt", "N2", "P0", "P30", "PRI", "MV", "Ash"];

class QualityTrendCard extends Component<QualityTrendCardProps, QualityTrendCardState> {
  state: QualityTrendCardState = {
    mode: "all",
    testName: "DRC",
  };

  private getSeries() {
    const { byMaterial, months, overall } = this.props;
    const { mode, testName } = this.state;
    const value = (row: MonthlyMaterialQualityModel) =>
      this.props.kind === "coverage" ? row.coveragePercent : row.averageValue;

    if (mode === "all") {
      return pivotMonthlySeries(
        overall,
        months,
        (row) => row.testName,
        (row) => row.testName,
        value,
      );
    }

    const rows = byMaterial.filter((row) => row.testName === testName);

    return pivotMonthlySeries(
      rows,
      months,
      (row) => row.groupKey,
      (row) => row.groupLabel,
      value,
    );
  }

  render() {
    const { kind, language, months } = this.props;
    const t = getDictionary(language).pages.quality;
    const isCoverage = kind === "coverage";
    const view: TrendView = {
      id: `${kind}-${this.state.mode}-${this.state.testName}`,
      label: isCoverage ? t.testingTrendTitle : t.qualityTrendTitle,
      series: this.getSeries(),
      valueDecimals: 2,
      valueSuffix: isCoverage ? "%" : undefined,
      yAxisTitle: isCoverage ? "%" : getDictionary(language).testingOverview.average,
      yMin: isCoverage ? 0 : undefined,
      yMax: isCoverage ? 100 : undefined,
    };

    return (
      <TrendChartCard
        actions={
          <div className="flex min-w-0 flex-wrap items-end gap-2">
            <Select
              bordered
              borderColor="separator"
              className="min-w-40 sm:w-48"
              label={t.trendModeLabel}
              options={[
                { id: "all", label: t.trendAllTests },
                { id: "material", label: t.trendByMaterial },
              ]}
              selectedKey={this.state.mode}
              triggerClassName="bg-field-background"
              onSelectionChange={(mode) => this.setState({ mode: mode as QualityTrendMode })}
            />
            {this.state.mode !== "all" ? (
              <Select
                bordered
                borderColor="separator"
                className="min-w-32 sm:w-40"
                label={t.trendTestLabel}
                options={testNames.map((name) => ({ id: name, label: name }))}
                selectedKey={this.state.testName}
                triggerClassName="bg-field-background"
                onSelectionChange={(testName) => this.setState({ testName })}
              />
            ) : null}
          </div>
        }
        description={isCoverage ? t.testingTrendDescription : t.qualityTrendDescription}
        language={language}
        months={months}
        title={isCoverage ? t.testingTrendTitle : t.qualityTrendTitle}
        views={[view]}
      />
    );
  }
}

export class QualityTrendCharts extends Component<QualityTrendChartsProps> {
  render() {
    return (
      <>
        <QualityTrendCard {...this.props} kind="coverage" />
        <QualityTrendCard {...this.props} kind="average" />
      </>
    );
  }
}
