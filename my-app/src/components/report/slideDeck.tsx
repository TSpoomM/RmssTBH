"use client";

import type {
  AnalysisCanvasModel,
  AnalysisWidgetView,
} from "@/src/core/models/analysis";
import type { LanguageMode } from "@/src/lib/navigation";

import { Component, PureComponent, createRef } from "react";
import { FileDown, ImageDown, X } from "lucide-react";

import { AnalysisChartView } from "@/src/components/analysis/chartView";
import { FitBox } from "@/src/components/report/fitBox";
import { CanvasPageView } from "@/src/components/analysis/canvas/pageView";
import { countPages, layoutCharts } from "@/src/core/domain/analysis/canvas";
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

type SlideDeckProps = {
  language: LanguageMode;
  name: string;
  items: AnalysisWidgetView[];
  /** The filter in words. */
  filterText: string;
  generatedAt: string;
  /** Opens the print window once the charts have drawn. */
  autoPrint: boolean;
  /** Downloads the slides as 16:9 images once the charts have drawn. */
  autoImages: boolean;
  /** Every chart together on one 16:9 frame, instead of a slide each. */
  board: boolean;
  /** The analysis page's own pages, as laid out there. */
  canvas?: AnalysisCanvasModel;
};

type SlideDeckState = {
  /** The slide being turned into an image ("3 / 9"), while exporting. */
  progress: string | null;
};

// Images one and a half times the slide's size: 1920 × 1080, Full
// HD 16:9, sharp on a PowerPoint slide or a projector.
const imageScale = 1.5;

type SlideStackProps = Pick<
  SlideDeckProps,
  | "language"
  | "name"
  | "items"
  | "filterText"
  | "generatedAt"
  | "board"
  | "canvas"
>;

// The board's grid: the columns (and so rows) whose cells come closest to
// a chart's own shape, about 16:10, for `count` charts in `width` × `height`.
const boardGrid = (count: number, width: number, height: number) => {
  let best = { columns: 1, rows: count, score: Infinity };

  for (let columns = 1; columns <= count; columns += 1) {
    const rows = Math.ceil(count / columns);
    const shape = width / columns / (height / rows);
    // Fewer empty cells and a shape near 1.6 are better.
    const score =
      Math.abs(Math.log(shape / 1.6)) + (columns * rows - count) * 0.15;

    if (score < best.score) best = { columns, rows, score };
  }

  return best;
};

// The board's room for charts: the frame less its padding, title and
// footer, and the gaps between cells.
const boardBody = { width: 1280 - 40, height: 720 - 40 - 76 - 14 };
const boardGap = 14;

/**
 * The slides themselves. Pure, so the toolbar's progress while exporting
 * images does not redraw the charts mid-export.
 */
class SlideStack extends PureComponent<SlideStackProps> {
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

  // The whole report on one 16:9 frame, like a screenshot of the page: a
  // dark green band with its name, filter and date, then every chart on a
  // numbered card, in a grid filling the frame.
  private renderBoard() {
    const { generatedAt, filterText, items, language, name } = this.props;
    const t = getDictionary(language).pages.reports.slides;
    const shown = items.flatMap((item) => {
      const metric = resolveWidgetMetric(item.widget);

      return metric ? [{ item, metric }] : [];
    });
    const { columns, rows } = boardGrid(
      Math.max(shown.length, 1),
      boardBody.width,
      boardBody.height,
    );
    const cellHeight = (boardBody.height - boardGap * (rows - 1)) / rows;
    // Under each card's title row and padding.
    const chartHeight = Math.max(cellHeight - 52, 80);

    return (
      <section className="slide board flex flex-col gap-[14px] bg-[#eaf1ed] p-[20px]">
        <header className="flex h-[76px] shrink-0 items-center justify-between gap-6 rounded-2xl bg-gradient-to-r from-[#0c3b27] via-[#11593a] to-[#1a7a50] px-6 text-white shadow-[0_6px_18px_rgba(12,59,39,0.25)]">
          <div className="flex min-w-0 items-center gap-4">
            <span className="h-11 w-1.5 shrink-0 rounded-full bg-[#7ee2a8]" />
            <div className="min-w-0">
              <p className="text-[11px] font-bold tracking-[0.18em] text-[#a7e9c3] uppercase">
                {t.boardEyebrow}
              </p>
              <h1 className="truncate text-[26px] leading-tight font-extrabold">
                {name}
              </h1>
            </div>
          </div>
          <div className="flex min-w-0 shrink flex-col items-end gap-1 text-right">
            <span className="max-w-[560px] truncate rounded-full bg-white/15 px-3 py-1 text-[12px] font-semibold">
              {filterText}
            </span>
            <span className="text-[12px] text-white/75">
              {t.generatedAt(generatedAt)}
            </span>
          </div>
        </header>
        <div
          className="grid min-h-0 flex-1"
          style={{
            gap: boardGap,
            gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`,
            gridTemplateRows: `repeat(${rows}, minmax(0, 1fr))`,
          }}
        >
          {shown.map(({ item, metric }, index) => (
            <div
              key={index}
              className="flex min-h-0 min-w-0 flex-col gap-2 overflow-hidden rounded-2xl border border-[#d9e5de] bg-white px-4 pt-3 pb-2 shadow-[0_2px_8px_rgba(23,42,34,0.06)]"
            >
              <h2 className="flex min-w-0 items-center gap-2">
                <span className="grid size-[22px] shrink-0 place-items-center rounded-md bg-[#e3f1e8] text-[12px] font-extrabold text-[#126b45]">
                  {index + 1}
                </span>
                <span className="truncate text-[15px] font-bold text-[#172a22]">
                  {getWidgetTitle(item.widget, metric, language)}
                </span>
              </h2>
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
                  <p className="grid h-full place-items-center text-sm text-[#5a7063]">
                    {getDictionary(language).pages.reports.excel.empty}
                  </p>
                )}
              </FitBox>
            </div>
          ))}
        </div>
      </section>
    );
  }

  // The pages designed on the analysis page, each exactly as it is there.
  private renderCanvas(canvas: AnalysisCanvasModel) {
    const { items, language } = this.props;
    const frames = layoutCharts(
      items.map((item) => item.widget.frame),
      canvas.texts,
    );
    const pages = countPages(canvas.pages, frames, canvas.texts);

    return Array.from({ length: pages }, (_, page) => (
      <section key={page} className="slide board">
        <CanvasPageView
          charts={items.flatMap((item, index) =>
            frames[index].page === page
              ? [
                  {
                    index,
                    widget: item.widget,
                    dataset: item.dataset,
                    frame: frames[index],
                    size: frames[index],
                  },
                ]
              : [],
          )}
          language={language}
          page={page}
          texts={canvas.texts.flatMap((text, index) =>
            text.frame.page === page
              ? [{ index, text, frame: text.frame }]
              : [],
          )}
          theme={canvas.theme}
        />
      </section>
    ));
  }

  render() {
    const { canvas, items, language } = this.props;
    const t = getDictionary(language).pages.reports.slides;
    const total = items.length + 1;

    if (canvas) return this.renderCanvas(canvas);
    if (this.props.board && items.length) return this.renderBoard();

    return (
      <>
        {this.renderCover(total)}
        {items.length ? (
          items.map((item, index) => this.renderSlide(item, index, total))
        ) : (
          <p className="py-20 text-center text-[#5a7063]">{t.empty}</p>
        )}
      </>
    );
  }
}

/**
 * A report as 16:9 slides to print to PDF for PowerPoint: a cover, then
 * each chart on a page of its own with its title, the report's name and
 * filter, and the page number. On screen it shows the slides as they will
 * print, under a bar to print them.
 */
export class SlideDeck extends Component<SlideDeckProps, SlideDeckState> {
  state: SlideDeckState = { progress: null };

  private printTimer?: number;
  private stackRef = createRef<HTMLDivElement>();

  componentDidMount() {
    if (!this.props.items.length && !this.props.canvas?.texts.length) return;
    if (this.props.autoImages) {
      this.printTimer = window.setTimeout(this.downloadImages, printDelay);
    } else if (this.props.autoPrint) {
      this.printTimer = window.setTimeout(() => window.print(), printDelay);
    }
  }

  // Every slide as a 1920 × 1080 PNG, numbered in order, in one zip file
  // named after the report.
  private downloadImages = async () => {
    const slides = [
      ...(this.stackRef.current?.querySelectorAll<HTMLElement>(".slide") ?? []),
    ];

    if (!slides.length || this.state.progress) return;
    const [{ toBlob }, { default: JSZip }] = await Promise.all([
      import("html-to-image"),
      import("jszip"),
    ]);
    const zip = new JSZip();
    const digits = String(slides.length).length;

    try {
      for (const [index, slide] of slides.entries()) {
        this.setState({ progress: `${index + 1} / ${slides.length}` });
        const blob = await toBlob(slide, {
          width: slideWidth,
          height: slideHeight,
          pixelRatio: imageScale,
          backgroundColor: "#ffffff",
          // The slide alone, without its on-screen margin and shadow.
          style: { margin: "0", boxShadow: "none" },
        });

        if (blob) {
          zip.file(
            `slide-${String(index + 1).padStart(digits, "0")}.png`,
            blob,
          );
        }
      }
      // One frame (the board) is one image; several slides, a zip of them.
      const single = slides.length === 1;
      const file = single
        ? await zip.file(Object.keys(zip.files)[0])?.async("blob")
        : await zip.generateAsync({ type: "blob" });

      if (!file) return;
      const link = document.createElement("a");
      const base = this.props.name.replace(/[\\/:*?"<>|]+/g, "-");

      link.href = URL.createObjectURL(file);
      link.download = `${base}-16x9.${single ? "png" : "zip"}`;
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(link.href), 10_000);
    } finally {
      this.setState({ progress: null });
    }
  };

  componentWillUnmount() {
    window.clearTimeout(this.printTimer);
  }

  render() {
    const { items, language } = this.props;
    const t = getDictionary(language).pages.reports.slides;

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
          /* On the one-frame board: compact tables, no sort arrows or map
             buttons, so every part reads at about the same text size. */
          .board table th, .board table td {
            padding-top: 4px !important;
            padding-bottom: 4px !important;
            font-size: 12px !important;
            line-height: 1.35 !important;
          }
          .board th svg, .board th [aria-hidden="true"],
          .board .maplibregl-ctrl-top-right { display: none !important; }
          /* Tables and lists show in full, without scroll bars: the frame
             shrinks them to fit instead. */
          .slide .overflow-auto, .slide .overflow-y-auto,
          .slide .overflow-x-auto, .slide .overflow-scroll {
            overflow: visible !important;
            max-height: none !important;
          }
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
              className="inline-flex h-10 items-center gap-2 rounded-xl border border-[#126b45] px-4 text-sm font-bold text-[#126b45] hover:bg-[#eef4f0] disabled:opacity-60"
              disabled={Boolean(this.state.progress) || !items.length}
              type="button"
              onClick={this.downloadImages}
            >
              <ImageDown size={16} />
              {this.state.progress
                ? t.imagesProgress(this.state.progress)
                : t.images}
            </button>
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
        <div
          ref={this.stackRef}
          className="slide-stack overflow-x-auto px-4 py-6"
        >
          <SlideStack
            board={this.props.board}
            canvas={this.props.canvas}
            filterText={this.props.filterText}
            generatedAt={this.props.generatedAt}
            items={items}
            language={language}
            name={this.props.name}
          />
        </div>
      </div>
    );
  }
}
