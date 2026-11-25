"use client";

import type {
  AnalysisMetricModel,
  AnalysisMetricUnit,
  AnalysisRankingDataset,
  AnalysisSeriesDataset,
  AnalysisWidgetModel,
} from "@/src/core/models/analysis";
import type { LanguageMode } from "@/src/lib/navigation";

import { Component, type ReactNode } from "react";
import clsx from "clsx";

import { getMetricUnitText } from "@/src/components/pages/analysis/metricPresentation";
import { isTimeDimension } from "@/src/core/domain/analysis/builder";
import { getDictionary } from "@/src/i18n/dictionary";
import {
  Table,
  TableBody,
  TableCell,
  TableFoot,
  TableHead,
  TableHeaderCell,
  TableRow,
} from "@/src/components/ui/table";

type AnalysisReportTableProps = {
  dataset: AnalysisRankingDataset | AnalysisSeriesDataset;
  /**
   * The most it is tall; longer tables scroll inside it, their header and
   * totals staying in view. On a canvas page it shows in full instead.
   */
  height?: number;
  language: LanguageMode;
  metric: AnalysisMetricModel;
  widget: AnalysisWidgetModel;
};

// Months across (at most a year and its total) read like the Excel reports;
// longer runs go down the page.
const maxAcross = 13;

const locales: Record<LanguageMode, string> = { th: "th-TH", en: "en-US" };

const formatValue = (
  value: number | null | undefined,
  unit: AnalysisMetricUnit,
  language: LanguageMode,
) => {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return "–";
  }
  const digits = unit === "percent" ? 2 : Math.abs(value) < 10 ? 2 : 0;

  return value.toLocaleString(locales[language], {
    maximumFractionDigits: digits,
    minimumFractionDigits: unit === "percent" ? 2 : 0,
  });
};

const numbers = (values: (number | null)[]) =>
  values.filter((value): value is number => value !== null);

const sum = (values: (number | null)[]) =>
  numbers(values).reduce((total, value) => total + value, 0);

const mean = (values: (number | null)[]) => {
  const list = numbers(values);

  return list.length ? sum(list) / list.length : null;
};

const median = (values: (number | null)[]) => {
  const list = numbers(values).sort((a, b) => a - b);

  if (!list.length) return null;
  const middle = Math.floor(list.length / 2);

  return list.length % 2 ? list[middle] : (list[middle - 1] + list[middle]) / 2;
};

const cellClassName = "px-3 py-1.5 text-right tabular-nums whitespace-nowrap";
// Numbers' headers sit right, over their numbers; names' headers left.
const headBase =
  "bg-[var(--table-header)] px-3 py-2 text-xs font-bold whitespace-nowrap text-[var(--table-header-foreground)]";
const headClassName = `${headBase} text-right`;
const nameHeadClassName = `${headBase} text-left`;

/**
 * Any chart's data as a table in the style of the Excel reports: a row per
 * item with its share of the total, or a grid (years down, months across)
 * with each row's and column's total, and the total, average and median
 * under it. Tons add up; averages such as %DRC are averaged instead.
 */
export class AnalysisReportTable extends Component<AnalysisReportTableProps> {
  private getText() {
    return getDictionary(this.props.language).analysis.reportTable;
  }

  // What the rows are: the X axis's name.
  private getItemLabel() {
    const { language, metric, widget } = this.props;
    const t = getDictionary(language).analysis;

    return widget.query
      ? t.builder.dimensions[widget.query.by]
      : t.dimensions[metric.dimension];
  }

  // A value's name with its unit, unless the name already says it.
  private unitLabel(name: string, unit: AnalysisMetricUnit) {
    const text = getMetricUnitText(unit, this.props.language);

    return text && !name.includes(text) ? `${name} (${text})` : name;
  }

  private renderTable(head: ReactNode, body: ReactNode, foot: ReactNode) {
    return (
      <div
        className="min-w-0 overflow-auto rounded-xl border border-separator/80"
        style={{ maxHeight: this.props.height }}
      >
        <Table bare className="w-full border-collapse text-sm">
          <TableHead sticky>{head}</TableHead>
          <TableBody>{body}</TableBody>
          <TableFoot className="sticky bottom-0 z-[1] bg-surface font-bold shadow-[0_-2px_0_color-mix(in_srgb,var(--accent)_50%,transparent)] [&_tr]:bg-accent-soft/70">
            {foot}
          </TableFoot>
        </Table>
      </div>
    );
  }

  private renderRanking(dataset: AnalysisRankingDataset) {
    const { language, metric } = this.props;
    const t = this.getText();
    const values = dataset.items.map((item) => item.value);
    const total = metric.additive ? dataset.summary : null;
    const largest = Math.max(...values, 0);
    const format = (value: number | null) =>
      formatValue(value, metric.unit, language);
    const names = getDictionary(language).analysis;
    const valueName = this.unitLabel(
      this.props.widget.query
        ? names.builder.measures[this.props.widget.query.values[0].measure]
        : names.measures[metric.measure],
      metric.unit,
    );
    const footRow = (label: string, value: number | null, share?: string) => (
      <TableRow key={label}>
        <TableCell className="px-3 py-1.5" colSpan={2}>
          {label}
        </TableCell>
        <TableCell className={cellClassName}>{format(value)}</TableCell>
        {total ? (
          <TableCell className={cellClassName}>{share ?? ""}</TableCell>
        ) : null}
      </TableRow>
    );

    return this.renderTable(
      <TableRow>
        <TableHeaderCell className={clsx(headBase, "w-10 text-center")}>
          #
        </TableHeaderCell>
        <TableHeaderCell className={nameHeadClassName}>
          {this.getItemLabel()}
        </TableHeaderCell>
        <TableHeaderCell className={headClassName}>{valueName}</TableHeaderCell>
        {total ? (
          <TableHeaderCell className={headClassName}>{t.share}</TableHeaderCell>
        ) : null}
      </TableRow>,
      dataset.items.map((item, index) => {
        const share = total ? item.value / total : null;

        return (
          <TableRow
            key={`${item.name}-${index}`}
            className="border-t border-separator/60 even:bg-surface-secondary/50"
          >
            <TableCell className="px-3 py-1.5 text-center text-xs text-muted tabular-nums">
              {index + 1}
            </TableCell>
            <TableCell className="max-w-[18rem] truncate px-3 py-1.5 font-semibold">
              {item.name}
            </TableCell>
            <TableCell className={clsx(cellClassName, "relative")}>
              {/* A bar behind the number, as long as its share of the largest. */}
              <span
                aria-hidden
                className="absolute inset-y-1 right-0 rounded-l bg-accent/12"
                style={{
                  width: `${largest > 0 ? (Math.max(item.value, 0) / largest) * 100 : 0}%`,
                }}
              />
              <span className="relative">{format(item.value)}</span>
            </TableCell>
            {total ? (
              <TableCell className={cellClassName}>
                {share === null
                  ? "–"
                  : `${(share * 100).toLocaleString(locales[language], {
                      maximumFractionDigits: 1,
                      minimumFractionDigits: 1,
                    })}%`}
              </TableCell>
            ) : null}
          </TableRow>
        );
      }),
      <>
        {footRow(
          metric.additive ? t.grandTotal : t.overall,
          dataset.summary,
          total ? "100%" : undefined,
        )}
        {footRow(t.average, mean(values))}
        {footRow(t.median, median(values))}
      </>,
    );
  }

  // Each series' values in a column (several values, or many periods).
  private renderColumns(dataset: AnalysisSeriesDataset) {
    const { language, metric } = this.props;
    const t = this.getText();
    const isSplit = dataset.series.length > 1 && !dataset.series[0].unit;
    const unitOf = (entry: AnalysisSeriesDataset["series"][number]) =>
      entry.unit ?? metric.unit;
    const addsUp = (entry: AnalysisSeriesDataset["series"][number]) =>
      entry.additive ?? (entry.unit ? entry.unit === "ton" : metric.additive);
    // A split's rows also get their total (or average) at the end.
    const rowTotal = isSplit
      ? (index: number) => {
          const row = dataset.series.map((entry) => entry.data[index]);

          return metric.additive ? sum(row) : mean(row);
        }
      : null;
    const footRow = (
      label: string,
      pick: (values: (number | null)[], adds: boolean) => number | null,
    ) => (
      <TableRow key={label}>
        <TableCell className="px-3 py-1.5">{label}</TableCell>
        {dataset.series.map((entry) => (
          <TableCell key={entry.name} className={cellClassName}>
            {formatValue(
              pick(entry.data, addsUp(entry)),
              unitOf(entry),
              language,
            )}
          </TableCell>
        ))}
        {rowTotal ? (
          <TableCell className={cellClassName}>
            {formatValue(
              pick(
                dataset.categories.map((_, index) => rowTotal(index)),
                metric.additive,
              ),
              metric.unit,
              language,
            )}
          </TableCell>
        ) : null}
      </TableRow>
    );

    return this.renderTable(
      <TableRow>
        <TableHeaderCell className={nameHeadClassName}>
          {this.getItemLabel()}
        </TableHeaderCell>
        {dataset.series.map((entry) => (
          <TableHeaderCell key={entry.name} className={headClassName}>
            {isSplit ? entry.name : this.unitLabel(entry.name, unitOf(entry))}
          </TableHeaderCell>
        ))}
        {rowTotal ? (
          <TableHeaderCell className={headClassName}>
            {metric.additive ? t.total : t.average}
          </TableHeaderCell>
        ) : null}
      </TableRow>,
      dataset.categories.map((category, index) => (
        <TableRow
          key={`${category}-${index}`}
          className="border-t border-separator/60 even:bg-surface-secondary/50"
        >
          <TableCell className="px-3 py-1.5 font-semibold whitespace-nowrap">
            {category}
          </TableCell>
          {dataset.series.map((entry) => (
            <TableCell key={entry.name} className={cellClassName}>
              {formatValue(entry.data[index], unitOf(entry), language)}
            </TableCell>
          ))}
          {rowTotal ? (
            <TableCell className={clsx(cellClassName, "font-bold")}>
              {formatValue(rowTotal(index), metric.unit, language)}
            </TableCell>
          ) : null}
        </TableRow>
      )),
      <>
        {dataset.series.some(addsUp)
          ? footRow(t.total, (values, adds) => (adds ? sum(values) : null))
          : null}
        {footRow(t.average, (values) => mean(values))}
      </>,
    );
  }

  // A split over a year's months or so: a row per line (a year, a branch)
  // and the periods across, like the RM Intake report, shaded by size.
  private renderAcross(dataset: AnalysisSeriesDataset) {
    const { language, metric } = this.props;
    const t = this.getText();
    const format = (value: number | null) =>
      formatValue(value, metric.unit, language);
    const rowTotal = (data: (number | null)[]) =>
      metric.additive ? sum(data) : mean(data);
    const largest = Math.max(
      ...dataset.series.flatMap((entry) => numbers(entry.data)),
      0,
    );
    const columnValues = (index: number) =>
      dataset.series.map((entry) => entry.data[index]);
    const footRow = (
      label: string,
      pick: (values: (number | null)[]) => number | null,
    ) => (
      <TableRow key={label}>
        <TableCell className="px-3 py-1.5">{label}</TableCell>
        {dataset.categories.map((category, index) => (
          <TableCell key={category} className={cellClassName}>
            {format(pick(columnValues(index)))}
          </TableCell>
        ))}
        <TableCell className={cellClassName}>
          {format(pick(dataset.series.map((entry) => rowTotal(entry.data))))}
        </TableCell>
      </TableRow>
    );

    return this.renderTable(
      <TableRow>
        <TableHeaderCell className={nameHeadClassName} />
        {dataset.categories.map((category) => (
          <TableHeaderCell key={category} className={headClassName}>
            {category}
          </TableHeaderCell>
        ))}
        <TableHeaderCell className={headClassName}>
          {metric.additive ? t.total : t.average}
        </TableHeaderCell>
      </TableRow>,
      dataset.series.map((entry) => (
        <TableRow
          key={entry.name}
          className="border-t border-separator/60 even:bg-surface-secondary/50"
        >
          <TableCell className="px-3 py-1.5 font-semibold whitespace-nowrap">
            {entry.name}
          </TableCell>
          {entry.data.map((value, index) => (
            <TableCell
              key={index}
              className={cellClassName}
              style={
                value !== null && largest > 0
                  ? {
                      background: `color-mix(in srgb, var(--accent) ${Math.round(
                        (Math.max(value, 0) / largest) * 22,
                      )}%, transparent)`,
                    }
                  : undefined
              }
            >
              {format(value)}
            </TableCell>
          ))}
          <TableCell className={clsx(cellClassName, "font-bold")}>
            {format(rowTotal(entry.data))}
          </TableCell>
        </TableRow>
      )),
      <>
        {metric.additive ? footRow(t.total, (values) => sum(values)) : null}
        {footRow(t.average, mean)}
        {footRow(t.median, median)}
      </>,
    );
  }

  render() {
    const { dataset, widget } = this.props;

    if (dataset.kind === "ranking") return this.renderRanking(dataset);
    const isSplit = dataset.series.length > 1 && !dataset.series[0].unit;
    const isAcross =
      isSplit &&
      isTimeDimension(widget.query?.by ?? "month") &&
      dataset.categories.length <= maxAcross;

    return isAcross ? this.renderAcross(dataset) : this.renderColumns(dataset);
  }
}
