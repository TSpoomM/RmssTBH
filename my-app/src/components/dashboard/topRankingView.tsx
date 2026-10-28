"use client";

import { Component } from "react";
import clsx from "clsx";
import { MapPin, Store } from "lucide-react";

import { StackedBarChart } from "@/src/components/charts/stackedBarChart";
import { Panel, PanelHeader } from "@/src/components/layout/panel";
import { getDictionary } from "@/src/i18n/dictionary";
import type { LanguageMode } from "@/src/lib/navigation";
import type { StackedBarData } from "@/src/lib/chartData";

export type RankingMode = "vendor" | "province" | "district" | "subdistrict";

type TopRankingChartProps = {
  charts: Record<RankingMode, StackedBarData>;
  initialMode: RankingMode;
  language: LanguageMode;
  rank: number;
};

type TopRankingChartState = {
  mode: RankingMode;
};

// Both charts arrive precomputed from the server, so switching is instant.
// The mode is mirrored into the URL (?mode=) so a refresh or a new filter
// keeps it.
export class TopRankingChart extends Component<
  TopRankingChartProps,
  TopRankingChartState
> {
  state: TopRankingChartState = {
    mode: this.props.initialMode,
  };

  private setMode(mode: RankingMode) {
    this.setState({ mode });

    const url = new URL(window.location.href);

    if (mode === "vendor") {
      url.searchParams.delete("mode");
    } else {
      url.searchParams.set("mode", mode);
    }

    window.history.replaceState(null, "", url);
  }

  private getModeOptions() {
    const t = getDictionary(this.props.language).topRanking;

    return [
      { id: "vendor" as const, label: t.modeVendor, icon: Store, labelWidth: 320 },
      { id: "province" as const, label: t.modeProvince, icon: MapPin, labelWidth: 180 },
      { id: "district" as const, label: t.modeDistrict, icon: MapPin, labelWidth: 260 },
      { id: "subdistrict" as const, label: t.modeSubdistrict, icon: MapPin, labelWidth: 340 },
    ];
  }

  private renderModeSwitch() {
    const t = getDictionary(this.props.language).topRanking;

    return (
      <div
        aria-label={t.ariaLabel}
        className="inline-flex max-w-full flex-wrap justify-center rounded-xl border border-separator bg-surface-secondary p-1"
        role="group"
      >
        {this.getModeOptions().map((option) => {
          const isActive = this.state.mode === option.id;
          const Icon = option.icon;

          return (
            <button
              key={option.id}
              aria-pressed={isActive}
              className={clsx(
                "inline-flex h-9 items-center gap-2 rounded-lg px-4 text-sm font-bold transition-colors",
                isActive
                  ? "bg-accent text-accent-foreground shadow-sm"
                  : "text-muted hover:bg-accent-soft hover:text-accent",
              )}
              type="button"
              onClick={() => this.setMode(option.id)}
            >
              <Icon size={16} strokeWidth={2.3} />
              {option.label}
            </button>
          );
        })}
      </div>
    );
  }

  render() {
    const { mode } = this.state;
    const t = getDictionary(this.props.language).topRanking;
    const chartsT = getDictionary(this.props.language).charts;
    const options = this.getModeOptions();
    const option = options.find((item) => item.id === mode) ?? options[0];

    return (
      <Panel>
        <PanelHeader
          actions={this.renderModeSwitch()}
          description={t.description}
          title={t.title(option.label, this.props.rank)}
        />
        <StackedBarChart
          key={`${mode}-${this.props.rank}`}
          {...this.props.charts[mode]}
          labelWidth={option.labelWidth}
          language={this.props.language}
          valueSuffix={chartsT.tonSuffix}
          xAxisTitle={chartsT.tonUnit}
        />
      </Panel>
    );
  }
}
