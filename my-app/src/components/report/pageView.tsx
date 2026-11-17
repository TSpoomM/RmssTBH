"use client";

import type { LanguageMode } from "@/src/lib/navigation";

import { Component } from "react";
import {
  CalendarRange,
  Download,
  Droplets,
  FlaskConical,
  Map as MapIcon,
  Sheet,
  Store,
  type LucideIcon,
} from "lucide-react";

import { reportKeys, type ReportKey } from "@/src/core/models/report";
import { Panel } from "@/src/components/layout/panel";
import { PageHeader } from "@/src/components/layout/pageHeader";
import { getDictionary } from "@/src/i18n/dictionary";

const icons: Record<ReportKey, LucideIcon> = {
  intake: CalendarRange,
  sourcing: MapIcon,
  branches: Store,
  drc: Droplets,
  quality: FlaskConical,
  lines: Sheet,
};

// Reports comparing years ignore the date range.
const allYearReports: ReportKey[] = ["intake", "branches"];

type ReportsPageViewProps = {
  language: LanguageMode;
  /** The dashboard filter as a query string ("?factory=…"), or "". */
  filterQuery: string;
};

export class ReportsPageView extends Component<ReportsPageViewProps> {
  render() {
    const { language, filterQuery } = this.props;
    const t = getDictionary(language).pages.reports;

    return (
      <div className="flex flex-col gap-5">
        <PageHeader language={language} pageKey="reports" />
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {reportKeys.map((key) => {
            const Icon = icons[key];
            const report = t.reports[key];

            return (
              <Panel key={key} className="justify-between">
                <div className="flex gap-3">
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-accent-soft text-accent">
                    <Icon aria-hidden size={20} />
                  </span>
                  <div className="min-w-0">
                    <h2 className="text-base font-bold leading-tight text-foreground">
                      {report.title}
                    </h2>
                    <p className="mt-1 text-sm text-muted">
                      {report.description}
                    </p>
                  </div>
                </div>
                <div className="flex flex-col gap-2">
                  <p className="text-xs text-muted">
                    {allYearReports.includes(key) ? t.allYears : t.allFilters}
                    {key === "lines" ? ` · ${t.largeFile}` : ""}
                  </p>
                  <a
                    download
                    className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-accent px-4 text-sm font-bold text-accent-foreground transition-opacity hover:opacity-90"
                    href={`/api/export/${key}${filterQuery}`}
                  >
                    <Download aria-hidden size={16} />
                    {t.download}
                  </a>
                </div>
              </Panel>
            );
          })}
        </div>
      </div>
    );
  }
}
