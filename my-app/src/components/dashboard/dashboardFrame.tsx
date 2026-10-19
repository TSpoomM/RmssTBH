"use client";

import { Component, type ReactNode } from "react";
import { DashboardFilterShell } from "@/src/components/dashboard/dashboardFilterShell";
import type { DashboardFilterOptions } from "@/src/core/models/dashboard/dashboardFilter.model";
import type { LanguageMode } from "@/src/lib/navigation";

type DashboardFrameProps = {
  children: ReactNode;
  language: LanguageMode;
  options: DashboardFilterOptions;
};

export class DashboardFrame extends Component<DashboardFrameProps> {
  render() {
    const { children, language, options } = this.props;

    return (
      <div className="flex w-full min-w-0 flex-col gap-5 py-6">
        <DashboardFilterShell language={language} options={options}>
          {children}
        </DashboardFilterShell>
      </div>
    );
  }
}
