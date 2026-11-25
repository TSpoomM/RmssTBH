"use client";

import type {
  AnalysisCanvasTheme,
  AnalysisDataset,
  AnalysisFrame,
  AnalysisTextBox,
  AnalysisTextStyle,
  AnalysisWidgetModel,
} from "@/src/core/models/analysis";
import type { LanguageMode } from "@/src/lib/navigation";

import {
  Component,
  PureComponent,
  type CSSProperties,
  type PointerEvent,
} from "react";
import clsx from "clsx";

import { AnalysisChartView } from "@/src/components/pages/analysis/chartView";
import { getWidgetTitle } from "@/src/components/pages/analysis/metricPresentation";
import { ScaleToFit } from "@/src/components/pages/analysis/canvas/scaleToFit";
import {
  canvasPage,
  canvasPixels,
  canvasStep,
} from "@/src/core/domain/analysis/canvas";
import { resolveWidgetMetric } from "@/src/core/domain/analysis/widgets";
import { getDictionary } from "@/src/i18n/dictionary";
import { Input } from "@/src/components/ui/input";

// How each theme dresses a page: its background, the cards charts sit on,
// and each text style. Pages are paper: always light, whatever the app's
// theme, as they print and export.
type ThemeLook = {
  page: string;
  card: string;
  mark: string;
  cardTitle: string;
  texts: Record<AnalysisTextStyle, string>;
};

export const canvasThemeLooks: Record<AnalysisCanvasTheme, ThemeLook> = {
  forest: {
    page: "#eef4f0",
    card: "rounded-2xl border border-[#d9e5de] bg-white shadow-[0_2px_10px_rgba(23,42,34,0.07)]",
    mark: "#1a7a50",
    cardTitle: "text-[#172a22]",
    texts: {
      title:
        "rounded-2xl bg-gradient-to-r from-[#0c3b27] via-[#11593a] to-[#1a7a50] px-7 text-white shadow-[0_6px_18px_rgba(12,59,39,0.22)]",
      heading: "border-l-[6px] border-[#1a7a50] pl-4 text-[#11593a]",
      body: "text-[#2b3f35]",
      note: "text-[#5a7063] italic",
    },
  },
  clean: {
    page: "#ffffff",
    card: "rounded-xl border border-[#e5e7eb] bg-white",
    mark: "#126b45",
    cardTitle: "text-[#111827]",
    texts: {
      title: "border-b-[5px] border-[#126b45] pb-1 text-[#111827]",
      heading: "text-[#111827]",
      body: "text-[#374151]",
      note: "text-[#6b7280] italic",
    },
  },
  ocean: {
    page: "#edf2f9",
    card: "rounded-2xl border border-[#d6e2f0] bg-white shadow-[0_2px_10px_rgba(15,42,74,0.08)]",
    mark: "#1f5f99",
    cardTitle: "text-[#0f2a4a]",
    texts: {
      title:
        "rounded-2xl bg-gradient-to-r from-[#0f2a4a] via-[#163d6b] to-[#1f5f99] px-7 text-white shadow-[0_6px_18px_rgba(15,42,74,0.22)]",
      heading: "border-l-[6px] border-[#1f5f99] pl-4 text-[#163d6b]",
      body: "text-[#24364d]",
      note: "text-[#5b6b80] italic",
    },
  },
};

// Each text style's type, in pixels of the page.
const textType: Record<AnalysisTextStyle, string> = {
  title: "text-[32px] leading-tight font-extrabold",
  heading: "text-[24px] leading-snug font-extrabold",
  body: "text-[16px] leading-relaxed",
  note: "text-[13px] leading-snug",
};

const alignClass = {
  left: "text-left justify-start",
  center: "text-center justify-center",
  right: "text-right justify-end",
} as const;

// On a page, tables are compact and show in full, without scroll bars or
// sort arrows: the card shrinks them to fit instead; maps lose their
// buttons, which neither print nor fit a card.
// Header and total rows stay in place in the table: on a page nothing
// scrolls, and left sticky they cling to the card's clipped edge instead,
// so a shrunk table's total rows would float over its middle rows.
const canvasPageStyle = `
  .canvas-page table th, .canvas-page table td {
    padding: 5px 10px !important;
    font-size: 12px !important;
    line-height: 1.35 !important;
  }
  .canvas-page th svg, .canvas-page th [aria-hidden="true"],
  .canvas-page .maplibregl-ctrl-top-right { display: none !important; }
  .canvas-page .overflow-auto, .canvas-page .overflow-y-auto,
  .canvas-page .overflow-x-auto, .canvas-page .overflow-scroll {
    overflow: visible !important;
    max-height: none !important;
  }
  .canvas-page thead, .canvas-page tfoot, .canvas-page .sticky {
    position: static !important;
  }
`;

/** A box in pixels of the page. */
export const frameStyle = ({ x, y, w, h }: AnalysisFrame): CSSProperties => ({
  left: x * canvasStep,
  top: y * canvasStep,
  width: w * canvasStep,
  height: h * canvasStep,
});

// A card's padding and title row around its chart, in pixels.
export const cardChrome = { width: 32, height: 56 };

// Parts drawn as content of their own size (tables, a summary number, a
// report's part): scaled to fill the card. Charts and maps are drawn at the
// card's size instead.
const isScaledContent = (
  widget: AnalysisWidgetModel,
  dataset: AnalysisDataset | null,
) =>
  dataset?.kind === "report" ||
  widget.chartType === "table" ||
  widget.chartType === "report" ||
  widget.chartType === "kpi";

/**
 * The smallest box (in steps) a card of content `width` × `height` pixels
 * may be made: its content at three-quarters size, still readable, and
 * never larger than the page.
 */
export const contentMinFrame = (width: number, height: number) => ({
  w: Math.min(
    Math.ceil((width * 0.75 + cardChrome.width) / canvasStep),
    canvasPage.width,
  ),
  h: Math.min(
    Math.ceil((height * 0.75 + cardChrome.height) / canvasStep),
    canvasPage.height,
  ),
});

type CanvasChartProps = {
  index: number;
  widget: AnalysisWidgetModel;
  dataset: AnalysisDataset | null;
  /** The chart's size; a box being resized keeps it until let go. */
  width: number;
  height: number;
  isPending: boolean;
  language: LanguageMode;
  theme: AnalysisCanvasTheme;
  /** Told a table's own size, so its card is never made too small for it. */
  onContentSize?: (index: number, width: number, height: number) => void;
};

/**
 * A chart on its card: its title, then the chart drawn to the card's size,
 * or a table (or summary number) scaled to fill the card, larger or
 * smaller with it and never cut off. Pure, so moving or resizing another
 * element never redraws it.
 */
export class CanvasChart extends PureComponent<CanvasChartProps> {
  private handleNaturalSize = (width: number, height: number) =>
    this.props.onContentSize?.(this.props.index, width, height);

  render() {
    const { dataset, height, isPending, language, theme, widget, width } =
      this.props;
    const metric = resolveWidgetMetric(widget);
    const look = canvasThemeLooks[theme];
    const t = getDictionary(language).analysis.canvas;

    if (!metric) return null;
    const chartHeight = Math.max(height - cardChrome.height, 60);
    const isScaled = isScaledContent(widget, dataset);

    return (
      <div className="flex h-full min-h-0 flex-col gap-1.5 px-4 pt-3 pb-2">
        <h2 className="flex min-w-0 shrink-0 items-center gap-2">
          <span
            className="h-4 w-1.5 shrink-0 rounded-full"
            style={{ background: look.mark }}
          />
          <span
            className={clsx("truncate text-[15px] font-bold", look.cardTitle)}
          >
            {getWidgetTitle(widget, metric, language)}
          </span>
        </h2>
        {!dataset ? (
          <p className="grid min-h-0 flex-1 place-items-center text-sm text-[#5a7063]">
            {isPending ? t.loading : t.loadFailed}
          </p>
        ) : isScaled ? (
          <ScaleToFit onNaturalSize={this.handleNaturalSize}>
            <AnalysisChartView
              compact
              dataset={dataset}
              height={chartHeight}
              language={language}
              metric={metric}
              widget={widget}
            />
          </ScaleToFit>
        ) : (
          // A new chart for each size, so it draws to the card exactly.
          <div key={`${width}x${height}`} className="min-h-0 flex-1">
            <AnalysisChartView
              compact
              dataset={dataset}
              height={
                widget.chartType === "pie" || widget.chartType === "donut"
                  ? chartHeight - 10
                  : chartHeight
              }
              language={language}
              metric={metric}
              widget={widget}
            />
          </div>
        )}
      </div>
    );
  }
}

export type CanvasSelection = { kind: "chart" | "text"; index: number };

/** Which edge or corner a resize handle pulls, or the whole box. */
export type CanvasDragMode =
  | "move"
  | "n"
  | "s"
  | "e"
  | "w"
  | "ne"
  | "nw"
  | "se"
  | "sw";

const handleModes: Exclude<CanvasDragMode, "move">[] = [
  "nw",
  "n",
  "ne",
  "e",
  "se",
  "s",
  "sw",
  "w",
];

// Where each handle sits on its box, and the cursor over it.
const handlePlace: Record<
  Exclude<CanvasDragMode, "move">,
  { left: string; top: string; cursor: string }
> = {
  nw: { left: "0%", top: "0%", cursor: "nwse-resize" },
  n: { left: "50%", top: "0%", cursor: "ns-resize" },
  ne: { left: "100%", top: "0%", cursor: "nesw-resize" },
  e: { left: "100%", top: "50%", cursor: "ew-resize" },
  se: { left: "100%", top: "100%", cursor: "nwse-resize" },
  s: { left: "50%", top: "100%", cursor: "ns-resize" },
  sw: { left: "0%", top: "100%", cursor: "nesw-resize" },
  w: { left: "0%", top: "50%", cursor: "ew-resize" },
};

/** What the editor hooks into a page; absent, the page is only shown. */
export type CanvasPageEditor = {
  /** The page's scale on screen, so handles stay a usable size. */
  scale: number;
  selected: CanvasSelection | null;
  editingText: number | null;
  /**
   * While a card is moved: the outline of where it lands, if on this page,
   * or `blocked` when there is no room and it will go back.
   */
  landing?: {
    frame: AnalysisFrame | null;
    blocked: boolean;
    noRoom: string;
  };
  onPointerDown: (
    selection: CanvasSelection,
    mode: CanvasDragMode,
    event: PointerEvent<HTMLElement>,
  ) => void;
  onDoubleClick: (selection: CanvasSelection) => void;
  onTextCommit: (index: number, text: string) => void;
  onBackground: (page: number) => void;
  onContentSize?: (index: number, width: number, height: number) => void;
};

export type CanvasPageChart = {
  index: number;
  widget: AnalysisWidgetModel;
  dataset: AnalysisDataset | null;
  /** Where it is drawn now (while dragged, where it is being dragged). */
  frame: AnalysisFrame;
  /** Its size for the chart, which follows a resize when it is let go. */
  size: AnalysisFrame;
};

export type CanvasPageText = {
  index: number;
  text: AnalysisTextBox;
  frame: AnalysisFrame;
};

type CanvasPageViewProps = {
  page: number;
  theme: AnalysisCanvasTheme;
  language: LanguageMode;
  charts: CanvasPageChart[];
  texts: CanvasPageText[];
  isPending?: boolean;
  editor?: CanvasPageEditor;
  /** Shown on an empty page while editing. */
  emptyText?: string;
};

/**
 * One 16:9 page at its full size (1280 × 720): its background, then the
 * charts on their cards and the texts, each in its box. With `editor`, the
 * elements can be selected, dragged, resized and (texts) typed into.
 */
export class CanvasPageView extends Component<CanvasPageViewProps> {
  private isSelected(kind: CanvasSelection["kind"], index: number) {
    const selected = this.props.editor?.selected;

    return selected?.kind === kind && selected.index === index;
  }

  private renderHandles(selection: CanvasSelection) {
    const { editor } = this.props;

    if (!editor) return null;
    const size = Math.round(11 / editor.scale);

    return handleModes.map((mode) => (
      <span
        key={mode}
        aria-hidden
        className="absolute z-30 rounded-[3px] border-2 border-[#7c3aed] bg-white shadow"
        style={{
          left: handlePlace[mode].left,
          top: handlePlace[mode].top,
          width: size,
          height: size,
          marginLeft: -size / 2,
          marginTop: -size / 2,
          cursor: handlePlace[mode].cursor,
        }}
        onPointerDown={(event) => {
          event.stopPropagation();
          editor.onPointerDown(selection, mode, event);
        }}
      />
    ));
  }

  // The outline and grab area every element gets while editing.
  private renderEditFrame(selection: CanvasSelection, isEditing = false) {
    const { editor } = this.props;

    if (!editor) return null;
    const isSelected = this.isSelected(selection.kind, selection.index);
    const ring = Math.max(2, Math.round(2 / editor.scale));
    const isBlocked =
      isSelected && selection.kind === "chart" && !!editor.landing?.blocked;

    return (
      <>
        {isEditing ? null : (
          // Catches the pointer over the chart, so dragging anywhere on it
          // moves it instead of panning a map or hovering a tooltip.
          <span
            className={clsx(
              "absolute inset-0 z-20 cursor-move rounded-[inherit]",
              !isSelected && "hover:outline-dashed hover:outline-[#7c3aed]/60",
            )}
            style={{ outlineWidth: ring, outlineOffset: ring }}
            onDoubleClick={() => editor.onDoubleClick(selection)}
            onPointerDown={(event) =>
              editor.onPointerDown(selection, "move", event)
            }
          />
        )}
        {isSelected ? (
          <span
            aria-hidden
            className="pointer-events-none absolute z-20 rounded-[inherit]"
            style={{
              inset: -ring * 2,
              border: `${ring}px solid ${isBlocked ? "#dc2626" : "#7c3aed"}`,
            }}
          />
        ) : null}
        {isBlocked ? (
          <span className="pointer-events-none absolute inset-0 z-30 grid place-items-center rounded-[inherit] bg-[#dc2626]/10">
            <span className="rounded-full bg-[#dc2626] px-4 py-1.5 text-[14px] font-bold text-white shadow">
              {editor.landing?.noRoom}
            </span>
          </span>
        ) : null}
        {isSelected && !isEditing ? this.renderHandles(selection) : null}
      </>
    );
  }

  private renderText({ index, text, frame }: CanvasPageText) {
    const { editor, language, theme } = this.props;
    const look = canvasThemeLooks[theme];
    const t = getDictionary(language).analysis.canvas;
    const isEditing = editor?.editingText === index;
    const className = clsx(
      "flex h-full w-full overflow-hidden whitespace-pre-wrap break-words",
      text.style === "title" || text.style === "heading"
        ? "items-center"
        : "items-start",
      textType[text.style],
      look.texts[text.style],
      alignClass[text.align],
    );

    return (
      <div
        key={`text-${index}`}
        className="absolute"
        // Texts sit over the charts.
        style={{
          ...frameStyle(frame),
          zIndex: this.isSelected("text", index) ? 190 : 100 + index,
        }}
      >
        {isEditing ? (
          <Input.NativeTextArea
            // Typing starts at once in a text just added or opened.
            // eslint-disable-next-line jsx-a11y/no-autofocus
            autoFocus
            aria-label={t.textStyles[text.style]}
            className={clsx(
              className,
              "resize-none bg-white/0 outline-none placeholder:text-current placeholder:opacity-45",
            )}
            defaultValue={text.text}
            maxLength={400}
            placeholder={t.placeholders[text.style]}
            onBlur={(event) =>
              editor?.onTextCommit(index, event.currentTarget.value)
            }
            onKeyDown={(event) => {
              if (event.key === "Escape") event.currentTarget.blur();
            }}
            onPointerDown={(event) => event.stopPropagation()}
          />
        ) : (
          <div className={className}>
            {text.text ? (
              <span className="min-w-0">{text.text}</span>
            ) : (
              <span className="min-w-0 opacity-45">
                {t.placeholders[text.style]}
              </span>
            )}
          </div>
        )}
        {this.renderEditFrame({ kind: "text", index }, isEditing)}
      </div>
    );
  }

  private renderChart({
    index,
    widget,
    dataset,
    frame,
    size,
  }: CanvasPageChart) {
    const { isPending = false, language, theme } = this.props;
    const look = canvasThemeLooks[theme];

    return (
      <div
        key={`chart-${index}`}
        className={clsx("absolute overflow-visible", look.card)}
        // The selected chart over the others, so it can be seen whole.
        style={{
          ...frameStyle(frame),
          zIndex: this.isSelected("chart", index) ? 90 : 1 + index,
        }}
      >
        <div className="h-full w-full overflow-hidden rounded-[inherit]">
          <CanvasChart
            dataset={dataset}
            height={size.h * canvasStep}
            index={index}
            isPending={isPending}
            language={language}
            theme={theme}
            widget={widget}
            width={size.w * canvasStep}
            onContentSize={this.props.editor?.onContentSize}
          />
        </div>
        {this.renderEditFrame({ kind: "chart", index })}
      </div>
    );
  }

  render() {
    const { charts, editor, emptyText, page, texts, theme } = this.props;

    return (
      <div
        // Pages are paper, light whatever the app's theme.
        // While editing, dragging moves boxes and never selects their text.
        className={clsx(
          "canvas-page light relative overflow-hidden text-[#172a22]",
          editor && "select-none",
        )}
        data-theme="light"
        style={{
          width: canvasPixels.width,
          height: canvasPixels.height,
          background: canvasThemeLooks[theme].page,
        }}
        onPointerDown={
          editor
            ? (event) => {
                if (event.target === event.currentTarget) {
                  editor.onBackground(page);
                }
              }
            : undefined
        }
      >
        <style>{canvasPageStyle}</style>
        {editor?.landing?.frame ? (
          // Where the card being moved lands when let go.
          <div
            aria-hidden
            className="pointer-events-none absolute rounded-2xl border-[3px] border-dashed border-[#7c3aed] bg-[#7c3aed]/10"
            style={{ ...frameStyle(editor.landing.frame), zIndex: 80 }}
          />
        ) : null}
        {charts.map((chart) => this.renderChart(chart))}
        {texts.map((text) => this.renderText(text))}
        {editor && !charts.length && !texts.length && emptyText ? (
          <p className="pointer-events-none absolute inset-0 grid place-items-center text-[20px] font-semibold text-[#5a7063]/70">
            {emptyText}
          </p>
        ) : null}
      </div>
    );
  }
}
