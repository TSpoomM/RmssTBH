"use client";

import { Component, type ReactNode } from "react";
import { LayoutGrid, Plus, RotateCcw, Sparkles } from "lucide-react";

import { Panel } from "@/src/components/layout/panel";
import { getPresetDescription, getPresetLabel } from "@/src/components/analysis/presetPresentation";
import { analysisPresets } from "@/src/core/domain/analysisPresets";
import {
  type AnalysisPresetModel,
} from "@/src/core/models/analysis/analysisWidget.model";
import { getDictionary } from "@/src/i18n/dictionary";
import type { LanguageMode } from "@/src/lib/navigation";

type AnalysisWorkspaceBarProps = {
  children: ReactNode;
  isPending: boolean;
  language: LanguageMode;
  maxWidgets: number;
  onClearAll: () => void;
  widgetCount: number;
};

export class AnalysisWorkspaceBar extends Component<AnalysisWorkspaceBarProps> {
  private getSubtitle() {
    const { language, maxWidgets, widgetCount } = this.props;
    const t = getDictionary(language).analysis.workspaceBar;

    if (widgetCount === 0) {
      return t.subtitleEmpty;
    }

    const limitHint = widgetCount >= maxWidgets ? t.subtitleFull : "";

    return `${t.subtitle(widgetCount, maxWidgets)}${limitHint}`;
  }

  render() {
    const { children, isPending, language, onClearAll, widgetCount } =
      this.props;
    const t = getDictionary(language).analysis.workspaceBar;

    return (
      <section
        aria-label={t.title}
        className="flex min-w-0 flex-col gap-4 rounded-2xl border border-separator/70 bg-surface p-4 shadow-[0_1px_2px_rgba(15,36,23,0.05)] sm:p-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent">
              <LayoutGrid size={20} strokeWidth={2.2} />
            </span>
            <div className="min-w-0">
              <p className="text-base font-bold leading-tight text-foreground">
                {t.title}
              </p>
              <p className="text-xs text-muted sm:text-sm">{this.getSubtitle()}</p>
            </div>
          </div>
          {widgetCount > 0 ? (
            <button
              className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg border border-separator px-3 text-sm font-semibold text-muted transition-colors hover:border-danger hover:text-danger disabled:opacity-40"
              disabled={isPending}
              type="button"
              onClick={onClearAll}
            >
              <RotateCcw size={15} />
              {t.clearAll}
            </button>
          ) : null}
        </div>

        <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
          {children}
        </div>
      </section>
    );
  }
}

type AnalysisEmptyStateProps = {
  isPending: boolean;
  language: LanguageMode;
  onApplyPreset: (preset: AnalysisPresetModel) => void;
};

export class AnalysisEmptyState extends Component<AnalysisEmptyStateProps> {
  private renderPresetButton(preset: AnalysisPresetModel) {
    const { language } = this.props;
    const t = getDictionary(language).analysis.emptyState;

    return (
      <button
        key={preset.id}
        className="flex min-w-0 flex-col gap-1.5 rounded-xl border border-separator bg-surface-secondary/50 p-4 text-left transition-colors hover:border-accent hover:bg-accent-soft/40 disabled:opacity-40"
        disabled={this.props.isPending}
        type="button"
        onClick={() => this.props.onApplyPreset(preset)}
      >
        <span className="flex items-center gap-1.5 text-sm font-bold text-accent">
          <Plus size={15} strokeWidth={2.6} />
          {getPresetLabel(preset, language)}
        </span>
        <span className="text-xs leading-5 text-muted">
          {getPresetDescription(preset, language)}
        </span>
        <span className="text-xs font-semibold text-muted">
          {t.chartsCount(preset.widgets.length)}
        </span>
      </button>
    );
  }

  render() {
    const { language } = this.props;
    const t = getDictionary(language).analysis.emptyState;

    return (
      <Panel>
        <div className="flex flex-col items-center gap-2 py-4 text-center">
          <span className="grid size-12 place-items-center rounded-2xl bg-accent-soft text-accent">
            <Sparkles size={24} strokeWidth={2.2} />
          </span>
          <h2 className="text-lg font-bold text-foreground">{t.title}</h2>
          <p className="max-w-xl text-sm text-muted">{t.description}</p>
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          {analysisPresets.map((preset) => this.renderPresetButton(preset))}
        </div>
      </Panel>
    );
  }
}
