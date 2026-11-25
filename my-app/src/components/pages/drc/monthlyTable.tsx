"use client";

import type { EntitySummary } from "@/src/core/domain/drc";
import type {
  DrcEntityMonthModel,
  DrcEntityTripModel,
} from "@/src/core/models/drc";
import type { LanguageMode } from "@/src/lib/navigation";

import { Component } from "react";
import clsx from "clsx";
import { ChartLine, Table2 } from "lucide-react";

import { signedFormatter } from "@/src/components/pages/drc/format";
import { getDictionary } from "@/src/i18n/dictionary";
import { formatMonthLabel } from "@/src/lib/chartData";
import { integerFormatter, percentFormatter } from "@/src/lib/formatters";
import { Button } from "@/src/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableFoot,
  TableHead,
  TableHeaderCell,
  TableRow,
} from "@/src/components/ui/table";

/** The monthly %DRC as a line chart, or as a table with volumes and deliveries. */
export type MonthlyView = "chart" | "table";

type MonthlyViewSwitchProps = {
  language: LanguageMode;
  value: MonthlyView;
  onChange: (view: MonthlyView) => void;
};

/** Chart or table, as two icon buttons. */
export class MonthlyViewSwitch extends Component<MonthlyViewSwitchProps> {
  render() {
    const t = getDictionary(this.props.language).pages.drc.monthlyView;
    const options = [
      { id: "chart" as const, Icon: ChartLine, label: t.chart },
      { id: "table" as const, Icon: Table2, label: t.table },
    ];

    return (
      <div
        aria-label={t.label}
        className="inline-flex shrink-0 rounded-lg border border-separator bg-surface-secondary/60 p-0.5"
        role="radiogroup"
      >
        {options.map(({ id, Icon, label }) => {
          const isActive = this.props.value === id;

          return (
            <Button.Native
              key={id}
              aria-checked={isActive}
              aria-label={label}
              className={clsx(
                "grid size-7 place-items-center rounded-md transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent",
                isActive
                  ? "bg-surface text-accent shadow-sm"
                  : "text-muted hover:text-foreground",
              )}
              role="radio"
              title={label}
              type="button"
              onClick={() => this.props.onChange(id)}
            >
              <Icon aria-hidden size={15} />
            </Button.Native>
          );
        })}
      </div>
    );
  }
}

type DrcMonthlyTableProps = {
  language: LanguageMode;
  months: string[];
  selected: EntitySummary;
  // The selected entity's months and deliveries.
  monthly: DrcEntityMonthModel[];
  trips: DrcEntityTripModel[];
};

/**
 * Each month's %DRC and how far it sits from the period's average, with the
 * volume and the deliveries behind it, and the whole period last.
 */
export class DrcMonthlyTable extends Component<DrcMonthlyTableProps> {
  render() {
    const { language, months, selected } = this.props;
    const t = getDictionary(language).pages.drc;
    const monthly = new Map(this.props.monthly.map((row) => [row.month, row]));
    const trips = new Map(
      this.props.trips.map((row) => [row.month, row.trips]),
    );
    const rows = months.filter(
      (month) => monthly.has(month) || trips.has(month),
    );
    const totalTrips = [...trips.values()].reduce(
      (sum, value) => sum + value,
      0,
    );
    const diffCell = (value: number | undefined) => {
      if (value === undefined) return "-";
      const diff = value - selected.averageDrc;

      return (
        <span className={diff < 0 ? "text-warning" : "text-success"}>
          {signedFormatter.format(diff)}
        </span>
      );
    };
    const cell = "px-3 py-2 text-right tabular-nums";
    const head = "px-3 py-2 text-right font-semibold";

    return (
      <div className="max-h-[18.8889rem] overflow-auto rounded-lg border border-separator/70">
        <Table bare className="w-full min-w-[31.1111rem] text-sm">
          <TableHead className="sticky top-0 bg-surface-secondary text-xs text-muted">
            <TableRow>
              <TableHeaderCell className="px-3 py-2 text-left font-semibold">
                {t.tableMonth}
              </TableHeaderCell>
              <TableHeaderCell className={head}>%DRC</TableHeaderCell>
              <TableHeaderCell className={head}>{t.tableDiff}</TableHeaderCell>
              <TableHeaderCell className={head}>
                {t.tableVolume}
              </TableHeaderCell>
              <TableHeaderCell className={head}>{t.tableTrips}</TableHeaderCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {rows.map((month) => {
              const row = monthly.get(month);

              return (
                <TableRow key={month} className="border-t border-separator/60">
                  <TableCell className="px-3 py-2 text-left font-medium">
                    {formatMonthLabel(month, language)}
                  </TableCell>
                  <TableCell className={clsx(cell, "font-semibold")}>
                    {row ? percentFormatter.format(row.averageDrc) : "-"}
                  </TableCell>
                  <TableCell className={cell}>
                    {diffCell(row?.averageDrc)}
                  </TableCell>
                  <TableCell className={cell}>
                    {row ? integerFormatter.format(row.totalVolumeTon) : "-"}
                  </TableCell>
                  <TableCell className={cell}>
                    {integerFormatter.format(trips.get(month) ?? 0)}
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
          <TableFoot className="sticky bottom-0 bg-surface-secondary font-bold">
            <TableRow className="border-t border-separator">
              <TableCell className="px-3 py-2 text-left">
                {t.tableTotal}
              </TableCell>
              <TableCell className={cell}>
                {percentFormatter.format(selected.averageDrc)}
              </TableCell>
              <TableCell className={cell}>-</TableCell>
              <TableCell className={cell}>
                {integerFormatter.format(selected.totalVolumeTon)}
              </TableCell>
              <TableCell className={cell}>
                {integerFormatter.format(totalTrips)}
              </TableCell>
            </TableRow>
          </TableFoot>
        </Table>
      </div>
    );
  }
}
