"use client";

import { Button } from "@/src/components/ui/button";

import { Component } from "react";
import clsx from "clsx";
import { Panel, PanelHeader } from "@/src/components/layout/panel";
import {
  FactoryTable,
  OverviewTable,
  VendorTable,
} from "@/src/components/dashboard/testingOverviewTables";
import type {
  MaterialQualityOverviewModel,
  MaterialTestingFactoryOverviewModel,
  MaterialTestingVendorOverviewModel,
} from "@/src/core/models/dashboard/qualityRisk.model";
import { getDictionary } from "@/src/i18n/dictionary";
import type { LanguageMode } from "@/src/lib/navigation";

type MaterialTestingOverviewProps = {
  description?: string;
  factoryData: MaterialTestingFactoryOverviewModel[];
  language: LanguageMode;
  overviewData: MaterialQualityOverviewModel[];
  title?: string;
  vendorData: MaterialTestingVendorOverviewModel[];
};

type MaterialTestingMode = "overview" | "factory" | "vendor";

type MaterialTestingOverviewState = {
  mode: MaterialTestingMode;
};

export class MaterialTestingOverview extends Component<
  MaterialTestingOverviewProps,
  MaterialTestingOverviewState
> {
  state: MaterialTestingOverviewState = {
    mode: "overview",
  };

  private setMode = (mode: MaterialTestingMode) => {
    this.setState({ mode });
  };

  private renderModeButton(label: string, mode: MaterialTestingMode) {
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
    const t = getDictionary(language).testingOverview;

    return (
      <Panel>
        <PanelHeader
          actions={
            <div className="inline-flex w-fit flex-wrap rounded-lg border border-separator bg-surface-secondary p-1">
              {this.renderModeButton(t.modeOverview, "overview")}
              {this.renderModeButton(t.modeFactory, "factory")}
              {this.renderModeButton(t.modeVendor, "vendor")}
            </div>
          }
          description={this.props.description ?? t.description}
          title={this.props.title ?? t.title}
        />

        {this.state.mode === "overview" ? (
          <OverviewTable
            language={language}
            overviewData={this.props.overviewData}
          />
        ) : null}
        {this.state.mode === "factory" ? (
          <FactoryTable
            factoryData={this.props.factoryData}
            language={language}
            overviewData={this.props.overviewData}
          />
        ) : null}
        {this.state.mode === "vendor" ? (
          <VendorTable
            language={language}
            overviewData={this.props.overviewData}
            vendorData={this.props.vendorData}
          />
        ) : null}
      </Panel>
    );
  }
}
