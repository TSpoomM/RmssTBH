"use client";

import { Component } from "react";
import clsx from "clsx";
import { MapPin, Store } from "lucide-react";

import { StackedBarChart } from "@/src/components/charts/stackedBarChart";
import { Panel, PanelHeader } from "@/src/components/layout/panel";
import type { StackedBarData } from "@/src/lib/chartData";

export type RankingMode = "vendor" | "province";

type TopRankingChartProps = {
  initialMode: RankingMode;
  charts: Record<RankingMode, StackedBarData>;
};

type TopRankingChartState = {
  mode: RankingMode;
};

const modeOptions: {
  id: RankingMode;
  label: string;
  icon: typeof Store;
  labelWidth: number;
}[] = [
  { id: "vendor", label: "ผู้ขาย", icon: Store, labelWidth: 320 },
  { id: "province", label: "จังหวัด", icon: MapPin, labelWidth: 180 },
];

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

  private renderModeSwitch() {
    return (
      <div
        aria-label="โหมดการจัดอันดับ"
        className="inline-flex w-fit rounded-xl border border-separator bg-surface-secondary p-1"
        role="group"
      >
        {modeOptions.map((option) => {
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
    const option =
      modeOptions.find((item) => item.id === mode) ?? modeOptions[0];

    return (
      <Panel>
        <PanelHeader
          actions={this.renderModeSwitch()}
          description="เรียงตามปริมาณรับซื้อรวม แยกสีตามประเภทยาง (ตัน)"
          title={`10 อันดับ${option.label}สูงสุด`}
        />
        <StackedBarChart
          key={mode}
          {...this.props.charts[mode]}
          labelWidth={option.labelWidth}
          valueSuffix=" ตัน"
        />
      </Panel>
    );
  }
}
