"use client";

import type {
  AnalysisMetricModel,
  AnalysisReportDataset,
} from "@/src/core/models/analysis";
import type {
  IntakeReport,
  SourcingReport,
  VolumeDrc,
  YearMonths,
} from "@/src/core/models/report";
import type { LanguageMode } from "@/src/lib/navigation";
import type { ReportChartProps } from "@/src/components/pages/analysis/reportChartRenderer";

import { Component, type ReactNode } from "react";
import dynamic from "next/dynamic";
import clsx from "clsx";

import { thaiRegionLabel } from "@/src/core/domain/areas/regions";
import { getDictionary } from "@/src/i18n/dictionary";
import { integerFormatter } from "@/src/lib/formatters";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeaderCell,
  TableRow,
} from "@/src/components/ui/table";

const ReportChart = dynamic<ReportChartProps>(
  () =>
    import("@/src/components/pages/analysis/reportChartRenderer").then(
      (module) => module.ReportChartRenderer,
    ),
  { ssr: false },
);

// The parts of the Excel reports, drawn as the reports' own dashboards draw
// them: green-headed tables with totals, cards, and combined charts.

type ReportText = ReturnType<typeof getDictionary>["exports"]["excel"];

const tons = (value: number | null | undefined) =>
  value === null || value === undefined ? "" : integerFormatter.format(value);

const percent = (value: number | null | undefined, digits = 1) =>
  value === null || value === undefined || !Number.isFinite(value)
    ? "-"
    : `${(value * 100).toFixed(digits)}%`;

const ratio = (value: number | null, base: number | null) =>
  value === null || base === null || base === 0 ? null : value / base;

/** A table in the reports' style: a green header, banded rows, totals. */
const ReportTable = ({
  headers,
  rows,
  height,
}: {
  headers: ReactNode[];
  rows: {
    cells: ReactNode[];
    tone?: "total" | "current" | "muted";
  }[];
  height?: number;
}) => (
  <div
    className="min-w-0 overflow-auto rounded-lg border border-separator/70"
    style={height ? { maxHeight: height } : undefined}
  >
    <Table bare className="w-full border-collapse text-xs tabular-nums">
      <TableHead className="sticky top-0 z-10">
        <TableRow>
          {headers.map((header, index) => (
            <TableHeaderCell
              key={index}
              className={clsx(
                "bg-[var(--table-header)] px-2 py-1.5 font-bold whitespace-nowrap text-[var(--table-header-foreground)]",
                index === 0 ? "text-left" : "text-right",
              )}
              scope="col"
            >
              {header}
            </TableHeaderCell>
          ))}
        </TableRow>
      </TableHead>
      <TableBody>
        {rows.map((row, rowIndex) => (
          <TableRow
            key={rowIndex}
            className={clsx(
              "border-b border-separator/50",
              row.tone === "total" && "bg-accent-soft font-bold",
              row.tone === "current" && "bg-warning/15 font-semibold",
              row.tone === "muted" && "text-muted italic",
              !row.tone && rowIndex % 2 === 1 && "bg-surface-secondary/60",
            )}
          >
            {row.cells.map((cell, index) => (
              <TableCell
                key={index}
                className={clsx(
                  "px-2 py-1 whitespace-nowrap",
                  index === 0 ? "text-left" : "text-right",
                )}
              >
                {cell}
              </TableCell>
            ))}
          </TableRow>
        ))}
      </TableBody>
    </Table>
  </div>
);

/** A value with a green bar behind it, as Excel's data bars. */
const DataBar = ({
  value,
  max,
  label,
}: {
  value: number;
  max: number;
  label: string;
}) => (
  <span className="relative block min-w-16">
    <span
      aria-hidden
      className="absolute inset-y-0 left-0 rounded-sm bg-accent/35"
      style={{ width: `${max > 0 ? Math.max((value / max) * 100, 0) : 0}%` }}
    />
    <span className="relative px-1">{label}</span>
  </span>
);

type PartProps = {
  /** On a card of the export canvas: see ReportChartProps.compact. */
  compact?: boolean;
  height: number;
  language: LanguageMode;
  text: ReportText;
};

const monthHeaders = (text: ReportText) => text.months;

const yearLabel = (row: YearMonths) => String(row.year);

class IntakeChartPart extends Component<PartProps & { data: IntakeReport }> {
  render() {
    const { compact, data, height, text } = this.props;
    const current = data.currentYear;

    return (
      <ReportChart
        categories={monthHeaders(text)}
        compact={compact}
        height={height}
        leftFormat={(value) => integerFormatter.format(value)}
        series={[
          ...data.history.map((row) => ({
            name: yearLabel(row),
            data: row.months,
            type: "column" as const,
            faded: row.year !== current,
            ...(row.year === current ? { color: "var(--chart-1)" } : {}),
          })),
          ...(data.average
            ? [
                {
                  name: text.intake.average(data.averageYears.length),
                  data: data.average.months,
                  type: "line" as const,
                  color: "var(--chart-3)",
                  dashed: true,
                },
              ]
            : []),
        ]}
      />
    );
  }
}

class IntakeHistoryPart extends Component<PartProps & { data: IntakeReport }> {
  render() {
    const { data, height, text } = this.props;
    const row = (label: string, values: YearMonths) => [
      label,
      ...values.months.map(tons),
      tons(values.total),
    ];

    return (
      <ReportTable
        headers={["", ...monthHeaders(text), text.total]}
        height={height}
        rows={[
          ...data.history.map((year) => ({
            cells: row(yearLabel(year), year),
            tone:
              year.year === data.currentYear ? ("current" as const) : undefined,
          })),
          ...(data.average
            ? [
                {
                  cells: row(
                    text.intake.average(data.averageYears.length),
                    data.average,
                  ),
                  tone: "total" as const,
                },
              ]
            : []),
          ...(data.median
            ? [
                {
                  cells: row(text.intake.median, data.median),
                  tone: "muted" as const,
                },
              ]
            : []),
        ]}
      />
    );
  }
}

class IntakeTypesPart extends Component<PartProps & { data: IntakeReport }> {
  render() {
    const { data, height, text } = this.props;
    const current = data.history.find((row) => row.year === data.currentYear);
    const lastYear = data.history.find(
      (row) => row.year === (data.currentYear ?? 0) - 1,
    );
    const compare = (label: string, base: YearMonths | null | undefined) => ({
      cells: [
        label,
        ...Array.from({ length: 12 }, (_, month) =>
          percent(
            ratio(current?.months[month] ?? null, base?.months[month] ?? null),
            0,
          ),
        ),
        percent(ratio(current?.total ?? null, base?.total ?? null), 0),
      ],
      tone: "muted" as const,
    });

    return (
      <ReportTable
        headers={[
          data.currentYear ? String(data.currentYear) : "",
          ...monthHeaders(text),
          text.total,
        ]}
        height={height}
        rows={[
          ...data.types.map((type) => ({
            cells: [
              text.intake.typeNames[type.type],
              ...type.months.map(tons),
              tons(type.total),
            ],
          })),
          ...(current
            ? [
                {
                  cells: [
                    text.total,
                    ...current.months.map(tons),
                    tons(current.total),
                  ],
                  tone: "total" as const,
                },
              ]
            : []),
          compare(text.intake.fromAverage, data.average),
          compare(text.intake.fromLastYear, lastYear),
        ]}
      />
    );
  }
}

class IntakeWeeksPart extends Component<PartProps & { data: IntakeReport }> {
  render() {
    const { data, height, text } = this.props;
    const t = text.intake;
    const perDay = data.weeks.map((week) =>
      week.days ? week.tons / week.days : 0,
    );
    const max = Math.max(...perDay, 0);
    const day = (value: string) => {
      const date = new Date(`${value}T00:00:00`);

      return `${date.getDate()} ${text.months[date.getMonth()]}`;
    };

    return (
      <ReportTable
        headers={[t.from, t.to, t.perDay, t.weekTons, t.days]}
        height={height}
        rows={data.weeks.map((week, index) => ({
          cells: [
            day(week.from),
            day(week.to),
            <DataBar
              key="bar"
              label={integerFormatter.format(perDay[index])}
              max={max}
              value={perDay[index]}
            />,
            tons(week.tons),
            week.days,
          ],
        }))}
      />
    );
  }
}

const regionName = (
  region: string | null,
  language: LanguageMode,
  text: ReportText,
) => (region ? thaiRegionLabel(region, language) : text.notAvailable);

class SourcingSummaryPart extends Component<
  PartProps & { data: SourcingReport }
> {
  render() {
    const { data, language, text } = this.props;
    const unit = getDictionary(language).charts.tonUnit;
    const regions = data.regions.filter((region) => region.tons > 0);

    return (
      <div className="flex flex-col gap-3">
        <div className="rounded-xl bg-accent p-4 text-accent-foreground shadow-sm">
          <p className="text-sm font-bold opacity-90">{text.tons}</p>
          <p className="text-right text-3xl font-extrabold tabular-nums">
            {tons(data.total.tons)}{" "}
            <span className="text-base font-bold">{unit}</span>
          </p>
          <p className="mt-1 text-sm font-bold opacity-90">{text.drc}</p>
          <p className="text-right text-3xl font-extrabold tabular-nums">
            {percent(data.total.drc)}
          </p>
        </div>
        <div className="grid grid-cols-2 gap-2">
          {regions.map((region) => (
            <div
              key={region.region ?? "none"}
              className="rounded-lg border border-accent/50 bg-surface px-3 py-2"
            >
              <p className="text-sm font-bold text-accent">
                {regionName(region.region, language, text)}
              </p>
              <div className="mt-1 flex justify-between gap-2 text-[0.6111rem] text-muted">
                <span>{text.tons}</span>
                <span>{text.drc}</span>
              </div>
              <div className="flex justify-between gap-2 text-lg font-extrabold tabular-nums text-foreground">
                <span>{tons(region.tons)}</span>
                <span>{percent(region.drc)}</span>
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }
}

class SourcingRegionsPart extends Component<
  PartProps & { data: SourcingReport }
> {
  render() {
    const { compact, data, height, language, text } = this.props;
    const regions = data.regions;

    return (
      <ReportChart
        categories={regions.map((region) =>
          regionName(region.region, language, text),
        )}
        compact={compact}
        height={height}
        leftFormat={(value) => integerFormatter.format(value)}
        rightFormat={(value) => percent(value)}
        series={[
          {
            name: text.tons,
            data: regions.map((region) => region.tons),
            type: "column",
            color: "var(--chart-1)",
            dataLabels: true,
          },
          {
            name: text.drc,
            data: regions.map((region) => region.drc),
            type: "line",
            color: "var(--chart-7)",
            right: true,
            dataLabels: true,
          },
        ]}
      />
    );
  }
}

const topCount = 10;

// Tons and quantity-weighted %DRC of several rows together.
const combine = (rows: VolumeDrc[]): VolumeDrc => {
  const total = rows.reduce((sum, row) => sum + row.tons, 0);
  const weighted = rows.filter((row) => row.drc !== null);
  const drcTons = weighted.reduce((sum, row) => sum + row.tons, 0);

  return {
    tons: total,
    drc: drcTons
      ? weighted.reduce((sum, row) => sum + row.drc! * row.tons, 0) / drcTons
      : null,
  };
};

class TopPart extends Component<
  PartProps & {
    nameHeader: string;
    rows: (VolumeDrc & { name: string })[];
    total: VolumeDrc;
  }
> {
  render() {
    const { height, nameHeader, rows, text, total } = this.props;
    const top = rows.slice(0, topCount);
    const rest = rows.slice(topCount);
    const max = Math.max(...top.map((row) => row.tons), 0);
    const line = (row: VolumeDrc & { name: string }, bar = false) => [
      row.name,
      bar ? (
        <DataBar
          key="bar"
          label={integerFormatter.format(row.tons * 1000)}
          max={max}
          value={row.tons}
        />
      ) : (
        integerFormatter.format(row.tons * 1000)
      ),
      percent(row.drc),
    ];

    return (
      <ReportTable
        headers={[nameHeader, text.kg, text.drc]}
        height={height}
        rows={[
          ...top.map((row) => ({ cells: line(row, true) })),
          ...(rest.length
            ? [{ cells: line({ name: text.others, ...combine(rest) }) }]
            : []),
          {
            cells: line({ name: text.grandTotal, ...total }),
            tone: "total" as const,
          },
        ]}
      />
    );
  }
}

/** One part of a report, by the part the widget's metric is. */
export class AnalysisReportPart extends Component<{
  compact?: boolean;
  dataset: AnalysisReportDataset;
  height: number;
  language: LanguageMode;
  metric: AnalysisMetricModel;
}> {
  render() {
    const { compact, dataset, height, language, metric } = this.props;
    const text = getDictionary(language).exports.excel;
    const props = { compact, height, language, text };
    const { report } = dataset;

    if (report.type === "intake") {
      const data = report.data;

      switch (metric.dimension) {
        case "intakeChart":
          return <IntakeChartPart {...props} data={data} />;
        case "intakeTypes":
          return <IntakeTypesPart {...props} data={data} />;
        case "intakeWeeks":
          return <IntakeWeeksPart {...props} data={data} />;
        default:
          return <IntakeHistoryPart {...props} data={data} />;
      }
    }
    const data = report.data;

    switch (metric.dimension) {
      case "sourcingSummary":
        return <SourcingSummaryPart {...props} data={data} />;
      case "sourcingRegions":
        return <SourcingRegionsPart {...props} data={data} />;
      case "sourcingProvinces":
        return (
          <TopPart
            {...props}
            nameHeader={text.sourcing.province}
            rows={data.provinces.map((row) => ({
              ...row,
              name:
                (language === "th" ? row.provinceLocal : null) ??
                row.province ??
                text.notAvailable,
            }))}
            total={data.total}
          />
        );
      default:
        return (
          <TopPart
            {...props}
            nameHeader={text.sourcing.supplier}
            rows={data.vendors.map((row) => ({
              ...row,
              name: row.vendor ?? row.vendorKey ?? text.notAvailable,
            }))}
            total={data.total}
          />
        );
    }
  }
}
