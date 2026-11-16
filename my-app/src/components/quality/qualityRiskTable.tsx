"use client";

import type {
  MaterialQualityAreaType,
  MaterialQualityRiskModel,
} from "@/src/core/models/dashboard/qualityRisk.model";
import type { LanguageMode } from "@/src/lib/navigation";

import { Component } from "react";
import clsx from "clsx";

import { Button } from "@/src/components/ui/button";
import { QualityRiskTableView } from "@/src/components/quality/qualityRiskTableView";
import { Panel, PanelHeader } from "@/src/components/layout/panel";
import { getDictionary } from "@/src/i18n/dictionary";

type MaterialQualityRiskTableProps = {
  description?: string;
  districtData: MaterialQualityRiskModel[];
  language: LanguageMode;
  provinceData: MaterialQualityRiskModel[];
  regionData: MaterialQualityRiskModel[];
  subdistrictData: MaterialQualityRiskModel[];
  title?: string;
  vendorData: MaterialQualityRiskModel[];
};

type MaterialQualityMode = MaterialQualityAreaType;

type MaterialQualityRiskTableState = {
  mode: MaterialQualityMode;
};

export class MaterialQualityRiskTable extends Component<
  MaterialQualityRiskTableProps,
  MaterialQualityRiskTableState
> {
  state: MaterialQualityRiskTableState = {
    mode: "province",
  };

  private setMode = (mode: MaterialQualityMode) => {
    this.setState({ mode });
  };

  private getVisibleRows() {
    if (this.state.mode === "region") {
      return this.props.regionData;
    }

    if (this.state.mode === "province") {
      return this.props.provinceData;
    }

    if (this.state.mode === "district") {
      return this.props.districtData;
    }

    if (this.state.mode === "subdistrict") {
      return this.props.subdistrictData;
    }

    return this.props.vendorData;
  }

  private renderModeButton(label: string, mode: MaterialQualityMode) {
    const isActive = this.state.mode === mode;

    return (
      <Button.Native
        key={mode}
        className={clsx(
          "rounded-md px-3 py-1.5 text-xs font-bold transition-colors sm:text-sm",
          isActive
            ? "bg-accent text-accent-foreground shadow-sm"
            : "text-muted hover:text-foreground",
        )}
        type="button"
        onClick={() => this.setMode(mode)}
      >
        {label}
      </Button.Native>
    );
  }

  render() {
    const { language } = this.props;
    const t = getDictionary(language);

    return (
      <Panel>
        <PanelHeader
          actions={
            <div className="inline-flex w-fit flex-wrap rounded-lg border border-separator bg-surface-secondary p-1">
              {this.renderModeButton(t.qualityMetrics.region, "region")}
              {this.renderModeButton(t.qualityMetrics.province, "province")}
              {this.renderModeButton(t.qualityMetrics.district, "district")}
              {this.renderModeButton(
                t.qualityMetrics.subdistrict,
                "subdistrict",
              )}
              {this.renderModeButton(t.qualityMetrics.vendor, "vendor")}
            </div>
          }
          description={
            this.props.description ?? t.qualityMetrics.riskTable.description
          }
          title={this.props.title ?? t.qualityMetrics.riskTable.title}
        />

        <QualityRiskTableView
          language={language}
          mode={this.state.mode}
          rows={this.getVisibleRows()}
        />
      </Panel>
    );
  }
}
