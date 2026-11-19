"use client";

import type { ReactNode } from "react";
import type { AnalysisWidgetView } from "@/src/core/models/analysis";
import type { LanguageMode } from "@/src/lib/navigation";

import { Component, createRef } from "react";
import { FileDown, X } from "lucide-react";

import { AnalysisChartView } from "@/src/components/analysis/chartView";
import {
  getMetricDescription,
  getWidgetTitle,
} from "@/src/components/analysis/metricPresentation";
import { resolveWidgetMetric } from "@/src/core/domain/analysis/widgets";
import { getDictionary } from "@/src/i18n/dictionary";

// A PowerPoint widescreen slide (13.333 × 7.5 in) at 96 pixels an inch, so
// a page of the PDF is exactly one slide.
const slideWidth = 1280;
const slideHeight = 720;
// The chart's height on a slide, under its title and above the footer.
const chartHeight = 520;
// How long the charts take to draw before the print window opens (ms).
const printDelay = 1800;

type FitBoxProps = { children: ReactNode };

/**
 * Shrinks what it holds to fit its box, for the parts of a report taller
 * than a slide (long tables, a bar per province); what fits is untouched.
 */
class FitBox extends Component<FitBoxProps> {
  private boxRef = createRef<HTMLDivElement>();
  private innerRef = createRef<HTMLDivElement>();
  private observer?: ResizeObserver;

  componentDidMount() {
    const inner = this.innerRef.current;

    if (!inner) return;
    this.observer = new ResizeObserver(() => this.fit());
    this.observer.observe(inner);
    this.fit();
  }

  componentWillUnmount() {
    this.observer?.disconnect();
  }

  private fit() {
    const box = this.boxRef.current;
    const inner = this.innerRef.current;

    if (!box || !inner) return;
    // Sizes before the transform, which offset sizes ignore.
    const scale = Math.min(
      1,
      // A few pixels to spare, so borders at the edge are not cut.
      (box.clientHeight - 6) / Math.max(inner.offsetHeight, 1),
      box.clientWidth / Math.max(inner.offsetWidth, 1),
    );

    inner.style.transform = scale < 1 ? `scale(${scale})` : "";
  }

  render() {
    return (
      <div
        ref={this.boxRef}
        className="relative min-h-0 flex-1 overflow-hidden"
      >
        <div ref={this.innerRef} className="w-full origin-top">
          {this.props.children}
        </div>
      </div>
    );
  }
}

type SlideDeckProps = {
  language: LanguageMode;
  name: string;
  items: AnalysisWidgetView[];
  /** The filter in words. */
  filterText: string;
  generatedAt: string;
  /** Opens the print window once the charts have drawn. */
  autoPrint: boolean;
};

/**
 * A report as 16:9 slides to print to PDF for PowerPoint: a cover, then
 * each chart on a page of its own with its title, the report's name and
 * filter, and the page number. On screen it shows the slides as they will
 * print, under a bar to print them.
 */
export class SlideDeck extends Component<SlideDeckProps> {
  private printTimer?: number;

  componentDidMount() {
    if (this.props.autoPrint && this.props.items.length) {
      this.printTimer = window.setTimeout(() => window.print(), printDelay);
    }
  }

  componentWillUnmount() {
    window.clearTimeout(this.printTimer);
  }

  private renderFooter(page: number, total: number) {
    const { filterText, generatedAt, language, name } = this.props;
    const t = getDictionary(language).pages.reports.slides;

    return (
      <footer className="flex items-center justify-between gap-6 border-t border-[#d5e2da] pt-3 text-[13px] text-[#5a7063]">
        <span className="min-w-0 truncate">
          <b className="text-[#172a22]">{name}</b> · {filterText} ·{" "}
          {t.generatedAt(generatedAt)}
        </span>
        <span className="shrink-0 font-bold tabular-nums">
          {t.page(page, total)}
        </span>
      </footer>
    );
  }

  private renderCover(total: number) {
    const { filterText, generatedAt, items, language, name } = this.props;
    const t = getDictionary(language).pages.reports.slides;

    return (
      <section className="slide flex flex-col justify-between bg-[#f4f7f5] px-[72px] py-[64px]">
        <div className="h-2 w-28 rounded-full bg-[#126b45]" />
        <div className="flex flex-col gap-5">
          <h1 className="text-[52px] leading-tight font-extrabold text-[#172a22]">
            {name}
          </h1>
          <p className="max-w-[1000px] text-[20px] leading-relaxed text-[#3d5247]">
            {filterText}
          </p>
        </div>
        <div className="flex items-end justify-between text-[16px] text-[#5a7063]">
          <span>
            {t.charts(items.length)} · {t.generatedAt(generatedAt)}
          </span>
          <span className="font-bold tabular-nums">{t.page(1, total)}</span>
        </div>
      </section>
    );
  }

  private renderSlide(item: AnalysisWidgetView, index: number, total: number) {
    const { language } = this.props;
    const metric = resolveWidgetMetric(item.widget);

    if (!metric) return null;
    const description = getMetricDescription(metric, language);

    return (
      <section
        key={index}
        className="slide flex flex-col gap-4 bg-white px-[56px] pt-[40px] pb-[28px]"
      >
        <header className="flex flex-col gap-1">
          <h2 className="truncate text-[30px] leading-tight font-extrabold text-[#172a22]">
            {getWidgetTitle(item.widget, metric, language)}
          </h2>
          {description ? (
            <p className="truncate text-[15px] text-[#5a7063]">{description}</p>
          ) : null}
        </header>
        <FitBox>
          {item.dataset ? (
            <AnalysisChartView
              dataset={item.dataset}
              height={chartHeight}
              language={language}
              metric={metric}
              widget={item.widget}
            />
          ) : (
            <p className="grid h-[520px] place-items-center text-lg text-[#5a7063]">
              {getDictionary(language).pages.reports.excel.empty}
            </p>
          )}
        </FitBox>
        {this.renderFooter(index + 2, total)}
      </section>
    );
  }

  render() {
    const { items, language } = this.props;
    const t = getDictionary(language).pages.reports.slides;
    const total = items.length + 1;

    return (
      // Slides print in the light theme whatever the page's theme is.
      <div
        className="light min-h-screen bg-[#dfe7e2] text-[#172a22]"
        data-theme="light"
      >
        <style>{`
          @page { size: ${slideWidth}px ${slideHeight}px; margin: 0; }
          .slide {
            width: ${slideWidth}px;
            height: ${slideHeight}px;
            overflow: hidden;
            box-sizing: border-box;
            break-after: page;
            -webkit-print-color-adjust: exact;
            print-color-adjust: exact;
          }
          .slide:last-child { break-after: auto; }
          @media screen {
            .slide { margin: 0 auto 24px; box-shadow: 0 6px 24px rgba(15,23,42,.18); }
          }
          @media print {
            html, body { background: #fff !important; margin: 0; }
            .slide-toolbar { display: none !important; }
            .slide-stack { padding: 0 !important; }
          }
        `}</style>
        <div className="slide-toolbar sticky top-0 z-10 flex flex-wrap items-center justify-between gap-3 border-b border-[#c9d8cf] bg-white/95 px-6 py-3 backdrop-blur">
          <p className="max-w-[760px] text-sm text-[#3d5247]">{t.hint}</p>
          <div className="flex gap-2">
            <button
              className="inline-flex h-10 items-center gap-2 rounded-xl bg-[#126b45] px-4 text-sm font-bold text-white hover:opacity-90"
              type="button"
              onClick={() => window.print()}
            >
              <FileDown size={16} />
              {t.print}
            </button>
            <button
              className="inline-flex h-10 items-center gap-2 rounded-xl border border-[#c9d8cf] px-4 text-sm font-bold text-[#3d5247] hover:bg-[#eef4f0]"
              type="button"
              onClick={() => window.close()}
            >
              <X size={16} />
              {t.close}
            </button>
          </div>
        </div>
        <div className="slide-stack overflow-x-auto px-4 py-6">
          {this.renderCover(total)}
          {items.length ? (
            items.map((item, index) => this.renderSlide(item, index, total))
          ) : (
            <p className="py-20 text-center text-[#5a7063]">{t.empty}</p>
          )}
        </div>
      </div>
    );
  }
}
