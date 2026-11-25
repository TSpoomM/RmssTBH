"use client";

import type { LanguageMode } from "@/src/lib/navigation";
import type {
  AnalysisWidgetSpan,
  AnalysisWidgetView,
} from "@/src/core/models/analysis";

import { Component } from "react";
import Link from "next/link";
import {
  CalendarRange,
  Download,
  Eye,
  X,
  Droplets,
  FilePlus2,
  FlaskConical,
  ImageDown,
  LayoutTemplate,
  Map as MapIcon,
  Pencil,
  Presentation,
  Sheet,
  Store,
  type LucideIcon,
} from "lucide-react";

import { reportKeys, type ReportKey } from "@/src/core/models/report";
import { Panel } from "@/src/components/layout/panel";
import { PageHeader } from "@/src/components/layout/pageHeader";
import { getDictionary } from "@/src/i18n/dictionary";
import { AnalysisChartView } from "@/src/components/pages/analysis/chartView";
import { getWidgetTitle } from "@/src/components/pages/analysis/metricPresentation";
import { resolveWidgetMetric } from "@/src/core/domain/analysis/widgets";

// The width a chart takes in the preview, as on the analysis page.
const spanClassNames: Record<AnalysisWidgetSpan, string> = {
  2: "xl:col-span-2",
  3: "xl:col-span-3",
  4: "xl:col-span-4",
  6: "xl:col-span-6",
};
const chartHeights = { sm: 260, md: 340, lg: 460 } as const;

/** A report looked at on the page before it is downloaded. */
export type ReportPreview = {
  name: string;
  /** One of the system's reports, shown by the charts of the same contents. */
  isStandard: boolean;
  items: AnalysisWidgetView[];
  downloadHref: string;
  closeHref: string;
  /** The report as 16:9 slides, to save as a PDF for PowerPoint. */
  slidesHref: string;
  /** The same slides as 16:9 PNG images, in a zip file. */
  imagesHref: string;
};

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

/** A report template built on the analysis page, ready to download. */
export type ReportTemplateCard = {
  id: number;
  name: string;
  updatedAt: string;
  chartTitles: string[];
  /** The Excel file of its charts under this page's filter. */
  downloadHref: string;
  /** The template open on the analysis page, to change it. */
  editHref: string;
  /** The template looked at on this page. */
  previewHref: string;
};

type ReportsPageViewProps = {
  language: LanguageMode;
  /** The dashboard filter as a query string ("?factory=…"), or "". */
  filterQuery: string;
  templates: ReportTemplateCard[];
  preview: ReportPreview | null;
  /** The standard reports that can be looked at on the page, by key. */
  previewHrefs: Partial<Record<ReportKey, string>>;
};

const downloadClassName =
  "inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-xl bg-accent px-4 text-sm font-bold text-accent-foreground transition-opacity hover:opacity-90";
const editClassName =
  "inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-separator px-4 text-sm font-bold text-muted transition-colors hover:border-accent hover:text-accent";

const previewClassName =
  "inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-accent px-4 text-sm font-bold text-accent transition-colors hover:bg-accent-soft";

export class ReportsPageView extends Component<ReportsPageViewProps> {
  // The report being looked at: its charts as the download will hold them,
  // with the download beside them.
  private renderPreview() {
    const { language, preview } = this.props;

    if (!preview) return null;
    const t = getDictionary(language).pages.reports;

    return (
      <section
        aria-label={t.preview.title(preview.name)}
        className="flex flex-col gap-4 rounded-2xl border-2 border-accent/50 bg-accent-soft/30 p-4 sm:p-5"
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex min-w-0 gap-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-accent text-accent-foreground">
              <Eye aria-hidden size={20} />
            </span>
            <div className="min-w-0">
              <h2 className="text-lg font-bold text-foreground">
                {t.preview.title(preview.name)}
              </h2>
              <p className="text-sm text-muted">
                {preview.isStandard
                  ? t.preview.standardHint
                  : t.preview.templateHint}
              </p>
            </div>
          </div>
          <div className="flex gap-2">
            <a
              download
              className={downloadClassName}
              href={preview.downloadHref}
            >
              <Download aria-hidden size={16} />
              {t.download}
            </a>
            <a
              className={previewClassName}
              href={preview.slidesHref}
              rel="noopener noreferrer"
              target="_blank"
              title={t.pdfHint}
            >
              <Presentation aria-hidden size={16} />
              {t.pdf}
            </a>
            <a
              className={previewClassName}
              href={preview.imagesHref}
              rel="noopener noreferrer"
              target="_blank"
              title={t.imagesHint}
            >
              <ImageDown aria-hidden size={16} />
              {t.images}
            </a>
            <Link
              className={editClassName}
              href={preview.closeHref}
              scroll={false}
            >
              <X aria-hidden size={16} />
              {t.preview.close}
            </Link>
          </div>
        </div>
        <div className="grid min-w-0 grid-cols-1 gap-4 xl:grid-cols-6">
          {preview.items.map(({ widget, dataset }, index) => {
            const metric = resolveWidgetMetric(widget);

            if (!metric) return null;

            return (
              <Panel key={index} className={spanClassNames[widget.span]}>
                <h3 className="text-base font-bold text-foreground">
                  {getWidgetTitle(widget, metric, language)}
                </h3>
                {dataset ? (
                  <AnalysisChartView
                    dataset={dataset}
                    height={chartHeights[widget.settings.height]}
                    language={language}
                    metric={metric}
                    widget={widget}
                  />
                ) : (
                  <p className="grid min-h-40 place-items-center text-sm text-muted">
                    {t.excel.empty}
                  </p>
                )}
              </Panel>
            );
          })}
        </div>
      </section>
    );
  }

  private renderTemplates() {
    const { language, templates } = this.props;
    const t = getDictionary(language).pages.reports;
    const date = new Intl.DateTimeFormat(
      language === "th" ? "th-TH" : "en-GB",
      {
        dateStyle: "medium",
      },
    );

    return (
      <section className="flex flex-col gap-3">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-foreground">
              {t.templates.title}
            </h2>
            <p className="text-sm text-muted">{t.templates.description}</p>
          </div>
        </div>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {templates.map((template) => (
            <Panel key={template.id} className="justify-between">
              <div className="flex gap-3">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-accent-soft text-accent">
                  <LayoutTemplate aria-hidden size={20} />
                </span>
                <div className="min-w-0">
                  <h3 className="text-base leading-tight font-bold text-foreground">
                    {template.name}
                  </h3>
                  <p className="mt-1 text-xs text-muted">
                    {t.templates.meta(
                      template.chartTitles.length,
                      date.format(new Date(template.updatedAt)),
                    )}
                  </p>
                  <ul className="mt-2 flex flex-col gap-0.5 text-sm text-muted">
                    {template.chartTitles.slice(0, 4).map((title, index) => (
                      <li key={index} className="truncate">
                        • {title}
                      </li>
                    ))}
                    {template.chartTitles.length > 4 ? (
                      <li>
                        {t.templates.more(template.chartTitles.length - 4)}
                      </li>
                    ) : null}
                  </ul>
                </div>
              </div>
              <div className="flex flex-col gap-2">
                <p className="text-xs text-muted">{t.allFilters}</p>
                <div className="flex flex-wrap gap-2">
                  <Link
                    className={previewClassName}
                    href={template.previewHref}
                  >
                    <Eye aria-hidden size={16} />
                    {t.preview.open}
                  </Link>
                  <a
                    download
                    className={`${downloadClassName} flex-1`}
                    href={template.downloadHref}
                  >
                    <Download aria-hidden size={16} />
                    {t.download}
                  </a>
                  <Link className={editClassName} href={template.editHref}>
                    <Pencil aria-hidden size={15} />
                    {t.templates.edit}
                  </Link>
                </div>
              </div>
            </Panel>
          ))}
          <Link
            className="flex min-h-48 flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-accent/40 p-5 text-center transition-colors hover:border-accent hover:bg-accent-soft/40"
            href={`/analysis${this.props.filterQuery}`}
          >
            <span className="grid size-11 place-items-center rounded-xl bg-accent-soft text-accent">
              <FilePlus2 aria-hidden size={22} />
            </span>
            <span className="text-base font-bold text-accent">
              {t.templates.create}
            </span>
            <span className="max-w-xs text-xs text-muted">
              {t.templates.createHint}
            </span>
          </Link>
        </div>
      </section>
    );
  }

  render() {
    const { language, filterQuery } = this.props;
    const t = getDictionary(language).pages.reports;

    return (
      <div className="flex flex-col gap-5">
        <PageHeader language={language} pageKey="reports" />
        {this.renderPreview()}
        {this.renderTemplates()}
        <section className="flex flex-col gap-3">
          <div>
            <h2 className="text-lg font-bold text-foreground">
              {t.standardTitle}
            </h2>
            <p className="text-sm text-muted">{t.standardDescription}</p>
          </div>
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
                      <h3 className="text-base leading-tight font-bold text-foreground">
                        {report.title}
                      </h3>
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
                    <div className="flex flex-wrap gap-2">
                      {this.props.previewHrefs[key] ? (
                        <Link
                          className={previewClassName}
                          href={this.props.previewHrefs[key]}
                        >
                          <Eye aria-hidden size={16} />
                          {t.preview.open}
                        </Link>
                      ) : null}
                      <a
                        download
                        className={`${downloadClassName} flex-1`}
                        href={`/api/export/${key}${filterQuery}`}
                      >
                        <Download aria-hidden size={16} />
                        {t.download}
                      </a>
                    </div>
                  </div>
                </Panel>
              );
            })}
          </div>
        </section>
      </div>
    );
  }
}
