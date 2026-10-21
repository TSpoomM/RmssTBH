"use client";

import { Component, createContext, useContext, type ReactNode } from "react";
import { useSearchParams } from "next/navigation";
import clsx from "clsx";
import { CalendarDays } from "lucide-react";
import type { DashboardFilterOptions } from "@/src/core/models/dashboard/dashboardFilter.model";
import type { DashboardStatTone } from "@/src/core/models/dashboard/dashboardStat.model";
import { getDictionary } from "@/src/i18n/dictionary";
import { parseFilterRecord, searchParamsToRecord } from "@/src/lib/dashboardFilter";
import type { LanguageMode } from "@/src/lib/navigation";

export type KpiTileProps = {
  label: string;
  value: string;
  unit?: string;
  detail?: string;
  hint?: string;
  tone?: DashboardStatTone;
};

const toneBarClass: Record<DashboardStatTone, string> = {
  accent: "bg-accent",
  success: "bg-success",
  warning: "bg-warning",
  danger: "bg-danger",
};

const toneTextClass: Record<DashboardStatTone, string> = {
  accent: "text-accent",
  success: "text-success",
  warning: "text-warning",
  danger: "text-danger",
};

export class KpiTile extends Component<KpiTileProps> {
  render() {
    const { label, value, unit, detail, hint, tone = "accent" } = this.props;

    return (
      <div className="relative flex min-w-0 flex-col gap-1 overflow-hidden rounded-2xl border border-separator/70 bg-surface py-4 pl-5 pr-4">
        <span
          aria-hidden
          className={clsx(
            "absolute inset-y-0 left-0 w-1.5",
            toneBarClass[tone],
          )}
        />
        <p className="truncate text-xs font-semibold text-muted">{label}</p>
        <p className="flex min-w-0 items-baseline gap-1.5">
          <span
            className={clsx(
              "truncate text-2xl font-extrabold tabular-nums leading-tight sm:text-3xl",
              toneTextClass[tone],
            )}
            title={value}
          >
            {value}
          </span>
          {unit ? (
            <span className="shrink-0 text-sm font-bold text-muted">
              {unit}
            </span>
          ) : null}
        </p>
        {detail ? (
          <p className="text-sm font-semibold leading-snug tabular-nums text-foreground" title={detail}>
            {detail}
          </p>
        ) : null}
        {hint ? (
          <p className="truncate text-xs text-muted" title={hint}>
            {hint}
          </p>
        ) : null}
      </div>
    );
  }
}

type SummaryContextValue = {
  dateRange: DashboardFilterOptions["dateRange"];
  language: LanguageMode;
};

const DashboardSummaryContext = createContext<SummaryContextValue | null>(null);

export function DashboardSummaryProvider({
  children,
  dateRange,
  language,
}: SummaryContextValue & { children: ReactNode }) {
  return (
    <DashboardSummaryContext.Provider value={{ dateRange, language }}>
      {children}
    </DashboardSummaryContext.Provider>
  );
}

const lastDayOfMonth = (month: string) => {
  const [year, monthNumber] = month.split("-").map(Number);

  return new Date(Date.UTC(year, monthNumber, 0)).toISOString().slice(0, 10);
};

const formatDate = (date: string, language: LanguageMode) =>
  new Intl.DateTimeFormat(language === "th" ? "th-TH" : "en-US", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(`${date}T00:00:00Z`));

function SummaryDateRange() {
  const summary = useContext(DashboardSummaryContext);
  const searchParams = useSearchParams();

  if (!summary) {
    return null;
  }

  const filter = parseFilterRecord(
    searchParamsToRecord(new URLSearchParams(searchParams)),
  );
  const firstDate = filter.fromMonth
    ? `${filter.fromMonth}-01`
    : summary.dateRange.firstDate;
  const lastDate = filter.toMonth
    ? lastDayOfMonth(filter.toMonth)
    : summary.dateRange.lastDate;
  const t = getDictionary(summary.language).filterShell;
  const dateRange = firstDate && lastDate
    ? `${formatDate(firstDate, summary.language)} – ${formatDate(lastDate, summary.language)}`
    : t.dateRangeEmpty;

  return (
    <div className="flex flex-wrap items-center gap-2 rounded-xl border border-separator/70 bg-surface-secondary px-4 py-2.5 text-sm">
      <CalendarDays aria-hidden className="shrink-0 text-accent" size={17} />
      <span className="font-semibold text-muted">{t.dateRangeLabel}</span>
      <span className="font-bold tabular-nums text-foreground">{dateRange}</span>
    </div>
  );
}

export class KpiRow extends Component<{ children: ReactNode }> {
  render() {
    return (
      <div className="flex min-w-0 flex-col gap-3">
        <SummaryDateRange />
        <section className="grid grid-cols-2 gap-3 xl:grid-cols-4">
          {this.props.children}
        </section>
      </div>
    );
  }
}
