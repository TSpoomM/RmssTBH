"use client";

import type { LanguageMode } from "@/src/lib/navigation";
import type { StackedBarData } from "@/src/lib/chartData";

import { Component } from "react";
import Link from "next/link";
import clsx from "clsx";
import { MapPin, Store } from "lucide-react";

import { StackedBarChart } from "@/src/components/charts/stackedBarChart";
import { Panel, PanelHeader } from "@/src/components/layout/panel";
import { getDictionary } from "@/src/i18n/dictionary";
import {
  buildDashboardModeHref,
  type RankingMode,
} from "@/src/lib/dashboardMode";

type TopRankingChartProps = {
  charts: Record<RankingMode, StackedBarData>;
  mode: RankingMode;
  language: LanguageMode;
  rank: number;
  searchParams: Record<string, string | string[] | undefined>;
};

// Mode changes request only the selected ranking data from the server.
export class TopRankingChart extends Component<TopRankingChartProps> {
  private getModeOptions() {
    const t = getDictionary(this.props.language).topRanking;

    return [
      {
        id: "vendor" as const,
        label: t.modeVendor,
        icon: Store,
        labelWidth: 320,
      },
      {
        id: "region" as const,
        label: t.modeRegion,
        icon: MapPin,
        labelWidth: 200,
      },
      {
        id: "province" as const,
        label: t.modeProvince,
        icon: MapPin,
        labelWidth: 180,
      },
      {
        id: "district" as const,
        label: t.modeDistrict,
        icon: MapPin,
        labelWidth: 260,
      },
      {
        id: "subdistrict" as const,
        label: t.modeSubdistrict,
        icon: MapPin,
        labelWidth: 340,
      },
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
          const isActive = this.props.mode === option.id;
          const Icon = option.icon;

          return (
            <Link
              key={option.id}
              aria-pressed={isActive}
              className={clsx(
                "inline-flex h-9 items-center gap-2 rounded-lg px-4 text-sm font-bold transition-colors",
                isActive
                  ? "bg-accent text-accent-foreground shadow-sm"
                  : "text-muted hover:bg-accent-soft hover:text-accent",
              )}
              href={buildDashboardModeHref(
                "/top-vendors",
                this.props.searchParams,
                option.id,
                "vendor",
              )}
              prefetch={false}
              scroll={false}
            >
              <Icon size={16} strokeWidth={2.3} />
              {option.label}
            </Link>
          );
        })}
      </div>
    );
  }

  render() {
    const { mode } = this.props;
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
