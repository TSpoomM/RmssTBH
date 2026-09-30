"use client";

import { Component, type ReactNode } from "react";
import { LayoutGrid, Plus, RotateCcw, Sparkles } from "lucide-react";

import { Panel } from "@/src/components/layout/panel";
import {
  analysisPresets,
  type AnalysisPresetModel,
} from "@/src/core/models/analysis/analysisWidget.model";

type AnalysisWorkspaceBarProps = {
  children: ReactNode;
  isPending: boolean;
  maxWidgets: number;
  onClearAll: () => void;
  widgetCount: number;
};

export class AnalysisWorkspaceBar extends Component<AnalysisWorkspaceBarProps> {
  private getSubtitle() {
    const { maxWidgets, widgetCount } = this.props;

    if (widgetCount === 0) {
      return "เลือกตัวชี้วัดที่ต้องการ แล้วจัดรูปแบบกราฟเองได้ทั้งหมด";
    }

    const limitHint = widgetCount >= maxWidgets ? " · ครบจำนวนแล้ว" : "";

    return `${widgetCount} จาก ${maxWidgets} กราฟ · เลือกตัวชี้วัดและรูปแบบกราฟได้เองในแต่ละใบ${limitHint}`;
  }

  render() {
    const { children, isPending, onClearAll, widgetCount } = this.props;

    return (
      <section
        aria-label="แถบเครื่องมือมุมมองวิเคราะห์"
        className="flex min-w-0 flex-col gap-4 rounded-2xl border border-separator/70 bg-surface p-4 shadow-[0_1px_2px_rgba(15,36,23,0.05)] sm:p-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent">
              <LayoutGrid size={20} strokeWidth={2.2} />
            </span>
            <div className="min-w-0">
              <p className="text-base font-bold leading-tight text-foreground">
                มุมมองวิเคราะห์ของคุณ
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
              ล้างทั้งหมด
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
  onApplyPreset: (preset: AnalysisPresetModel) => void;
};

export class AnalysisEmptyState extends Component<AnalysisEmptyStateProps> {
  private renderPresetButton(preset: AnalysisPresetModel) {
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
          {preset.label}
        </span>
        <span className="text-xs leading-5 text-muted">{preset.description}</span>
        <span className="text-xs font-semibold text-muted">
          {preset.widgets.length} กราฟ
        </span>
      </button>
    );
  }

  render() {
    return (
      <Panel>
        <div className="flex flex-col items-center gap-2 py-4 text-center">
          <span className="grid size-12 place-items-center rounded-2xl bg-accent-soft text-accent">
            <Sparkles size={24} strokeWidth={2.2} />
          </span>
          <h2 className="text-lg font-bold text-foreground">
            เริ่มสร้างมุมมองวิเคราะห์
          </h2>
          <p className="max-w-xl text-sm text-muted">
            เลือกชุดเริ่มต้นด้านล่างเพื่อวางกราฟให้ทันที หรือเพิ่มตัวชี้วัดเองจาก
            “เพิ่มกราฟ” ด้านบน แล้วสลับรูปแบบกราฟ ย่อ-ขยาย และบันทึกเป็นมุมมองไว้ใช้ครั้งต่อไปได้
          </p>
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          {analysisPresets.map((preset) => this.renderPresetButton(preset))}
        </div>
      </Panel>
    );
  }
}
