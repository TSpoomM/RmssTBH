"use client";

import type {
  AnalysisCanvasModel,
  AnalysisCanvasTheme,
  AnalysisFrame,
  AnalysisTextAlign,
  AnalysisTextBox,
  AnalysisTextStyle,
  AnalysisWidgetModel,
  AnalysisWidgetView,
} from "@/src/core/models/analysis";
import type { LanguageMode } from "@/src/lib/navigation";

import {
  Component,
  createRef,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from "react";
import clsx from "clsx";
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  ArrowDown,
  ArrowUp,
  BringToFront,
  ChartColumn,
  ChevronDown,
  ChevronUp,
  Copy,
  Heading1,
  Heading2,
  LayoutGrid,
  MessageSquareText,
  PencilLine,
  Pilcrow,
  Plus,
  Settings2,
  Trash2,
  X,
  type LucideIcon,
} from "lucide-react";

import {
  CanvasPageView,
  canvasThemeLooks,
  contentMinFrame,
  type CanvasDragMode,
  type CanvasPageChart,
  type CanvasPageText,
  type CanvasSelection,
} from "@/src/components/pages/analysis/canvas/pageView";
import {
  arrangePage,
  canvasPage,
  canvasPixels,
  canvasStep,
  canvasThemes,
  clampFrame,
  countPages,
  fitResize,
  freeFrame,
  layoutCharts,
  maxCanvasPages,
  maxCanvasTexts,
  minChartSize,
  minTextSize,
  nearestFreeFrame,
  newTextSize,
  shiftAfterRemovedPage,
  swapPages,
} from "@/src/core/domain/analysis/canvas";
import { maxAnalysisWidgets } from "@/src/core/domain/analysis/widgets";
import { Button } from "@/src/components/ui/button";
import { SegmentedControl } from "@/src/components/ui/segmented";
import { Select } from "@/src/components/ui/select";
import { getDictionary } from "@/src/i18n/dictionary";

type AnalysisCanvasEditorProps = {
  items: AnalysisWidgetView[];
  canvas: AnalysisCanvasModel;
  language: LanguageMode;
  isPending: boolean;
  /** A layout change: where things are, the texts, pages and theme. */
  onLayout: (
    widgets: AnalysisWidgetModel[],
    canvas: AnalysisCanvasModel,
  ) => void;
  /** Adds a chart to a page; without it the canvas only arranges. */
  onAddChart?: (page: number) => void;
  onEditChart?: (index: number) => void;
};

type DragState = {
  selection: CanvasSelection;
  mode: CanvasDragMode;
  startX: number;
  startY: number;
  start: AnalysisFrame;
  frame: AnalysisFrame;
  moved: boolean;
  /** Where on the box it was grabbed, in steps from its top left. */
  grabX: number;
  grabY: number;
  /**
   * A card being moved: where it lands when let go (the nearest spot clear
   * of the other cards), or null when its page has no room — it then goes
   * back. Undefined for texts and resizes, which land where they are.
   */
  landing?: AnalysisFrame | null;
};

// How close to the top or bottom of the scrolling area a drag scrolls it,
// and how fast (pixels a frame) at the very edge.
const autoScrollEdge = 64;
const autoScrollSpeed = 20;

type AnalysisCanvasEditorState = {
  selected: CanvasSelection | null;
  editingText: number | null;
  drag: DragState | null;
  /** The page new elements go on: the one last clicked. */
  page: number;
  scale: number;
  /** A page whose delete button waits for a second click. */
  confirmRemove: number | null;
  /** The toolbar folded to one slim row, out of the way of the pages. */
  isToolbarFolded: boolean;
};

const textStyleIcons: Record<AnalysisTextStyle, LucideIcon> = {
  title: Heading1,
  heading: Heading2,
  body: Pilcrow,
  note: MessageSquareText,
};

const alignIcons: Record<AnalysisTextAlign, LucideIcon> = {
  left: AlignLeft,
  center: AlignCenter,
  right: AlignRight,
};

// Where the toolbar's folded state is kept between visits.
const toolbarFoldedKey = "rmss.analysisCanvas.toolbarFolded";

// A box moved or pulled by (dx, dy) steps, kept on the page and no smaller
// than `min`; an edge pulled past the page's stops at it.
const dragFrame = (
  start: AnalysisFrame,
  mode: CanvasDragMode,
  dx: number,
  dy: number,
  min: { w: number; h: number },
): AnalysisFrame => {
  if (mode === "move") {
    return clampFrame({ ...start, x: start.x + dx, y: start.y + dy }, min);
  }
  let { x, y, w, h } = start;

  if (mode.includes("e")) w = Math.min(start.w + dx, canvasPage.width - x);
  if (mode.includes("s")) h = Math.min(start.h + dy, canvasPage.height - y);
  if (mode.includes("w")) {
    x = Math.max(start.x + dx, 0);
    x = Math.min(x, start.x + start.w - min.w);
    w = start.x + start.w - x;
  }
  if (mode.includes("n")) {
    y = Math.max(start.y + dy, 0);
    y = Math.min(y, start.y + start.h - min.h);
    h = start.y + start.h - y;
  }

  return clampFrame({ page: start.page, x, y, w, h }, min);
};

const sameFrame = (a: AnalysisFrame, b: AnalysisFrame) =>
  a.page === b.page && a.x === b.x && a.y === b.y && a.w === b.w && a.h === b.h;

/**
 * The analysis page as 16:9 pages, laid out like a slide editor: charts
 * and texts placed anywhere, moved and resized by dragging, texts typed in
 * place, pages added, reordered and laid out automatically, and a theme for
 * all of them. What is here is what the images, PDF and Excel export.
 */
export class AnalysisCanvasEditor extends Component<
  AnalysisCanvasEditorProps,
  AnalysisCanvasEditorState
> {
  state: AnalysisCanvasEditorState = {
    selected: null,
    editingText: null,
    drag: null,
    page: 0,
    scale: 1,
    confirmRemove: null,
    isToolbarFolded: false,
  };

  // Each table card's smallest readable size, by its chart, as its
  // content reports it.
  private contentMins = new Map<string, { w: number; h: number }>();
  private rootRef = createRef<HTMLDivElement>();
  private pagesRef = createRef<HTMLDivElement>();
  private observer?: ResizeObserver;
  private confirmTimer?: number;
  // The pointer during a drag, and the loop scrolling the pages while it
  // rests near an edge.
  private pointer = { x: 0, y: 0 };
  private scrollFrame?: number;
  private framesCache?: {
    items: AnalysisWidgetView[];
    texts: AnalysisTextBox[];
    frames: AnalysisFrame[];
  };

  componentDidMount() {
    // How the toolbar was left last time, in this browser.
    try {
      if (window.localStorage.getItem(toolbarFoldedKey) === "1") {
        this.setState({ isToolbarFolded: true });
      }
    } catch {
      // Storage may be blocked; the toolbar starts open.
    }
    const pages = this.pagesRef.current;

    if (pages) {
      this.observer = new ResizeObserver(() => this.measure());
      this.observer.observe(pages);
      this.measure();
    }
    window.addEventListener("keydown", this.handleKeyDown);
  }

  componentDidUpdate(prevProps: AnalysisCanvasEditorProps) {
    // A selection pointing past the end (after a removal elsewhere) goes.
    const { selected } = this.state;

    if (
      selected &&
      (prevProps.items !== this.props.items ||
        prevProps.canvas !== this.props.canvas) &&
      (selected.kind === "chart"
        ? selected.index >= this.props.items.length
        : selected.index >= this.props.canvas.texts.length)
    ) {
      this.setState({ selected: null, editingText: null });
    }
  }

  componentWillUnmount() {
    this.observer?.disconnect();
    window.removeEventListener("keydown", this.handleKeyDown);
    this.stopDragging();
    window.clearTimeout(this.confirmTimer);
  }

  private measure() {
    const width = this.pagesRef.current?.clientWidth ?? canvasPixels.width;
    const scale = Math.min(1, width / canvasPixels.width);

    if (Math.abs(scale - this.state.scale) > 0.001) this.setState({ scale });
  }

  // Every chart's box, laid out where it has none (cached per render data).
  private getFrames() {
    const { items, canvas } = this.props;
    const cache = this.framesCache;

    if (cache && cache.items === items && cache.texts === canvas.texts) {
      return cache.frames;
    }
    const frames = layoutCharts(
      items.map((item) => item.widget.frame),
      canvas.texts,
    );

    this.framesCache = { items, texts: canvas.texts, frames };

    return frames;
  }

  private getPageCount() {
    return countPages(
      this.props.canvas.pages,
      this.getFrames(),
      this.props.canvas.texts,
    );
  }

  // Every chart card but this one: what a card must keep clear of.
  private otherCards(selection: CanvasSelection) {
    return this.getFrames().filter(
      (_, index) => !(selection.kind === "chart" && index === selection.index),
    );
  }

  // Where a box goes when put at `frame`: a card lands on the nearest spot
  // clear of the other cards (or `fallback` when its page has none); a text
  // goes where it is put, as texts may sit over the cards.
  private placeClear(
    selection: CanvasSelection,
    frame: AnalysisFrame,
    fallback: AnalysisFrame,
  ) {
    if (selection.kind !== "chart") return frame;

    return nearestFreeFrame(frame, this.otherCards(selection)) ?? fallback;
  }

  private frameOf(selection: CanvasSelection) {
    return selection.kind === "chart"
      ? this.getFrames()[selection.index]
      : this.props.canvas.texts[selection.index]?.frame;
  }

  // Saves a layout: every chart with its box (so charts laid out for you
  // stay put from now on), and the canvas.
  private commit(
    frames: AnalysisFrame[],
    texts: AnalysisTextBox[],
    changes: Partial<AnalysisCanvasModel> = {},
    widgets: AnalysisWidgetModel[] = this.props.items.map(
      (item) => item.widget,
    ),
  ) {
    const canvas = { ...this.props.canvas, ...changes, texts };

    this.props.onLayout(
      widgets.map((widget, index) => ({ ...widget, frame: frames[index] })),
      { ...canvas, pages: countPages(canvas.pages, frames, texts) },
    );
  }

  private setFrame(selection: CanvasSelection, frame: AnalysisFrame) {
    const frames = [...this.getFrames()];
    const texts = [...this.props.canvas.texts];

    if (selection.kind === "chart") {
      frames[selection.index] = frame;
    } else {
      texts[selection.index] = { ...texts[selection.index], frame };
    }
    this.commit(frames, texts);
  }

  // Saves a text being typed before anything else is picked: it is saved as
  // its field loses the focus, which removing the field would skip.
  private finishTyping() {
    const active = document.activeElement;

    if (
      this.state.editingText !== null &&
      active instanceof HTMLTextAreaElement &&
      this.rootRef.current?.contains(active)
    ) {
      active.blur();
    }
  }

  private selectPage(page: number) {
    this.setState({ page });
  }

  private contentKey(index: number) {
    const widget = this.props.items[index]?.widget;

    return widget ? JSON.stringify({ ...widget, frame: undefined }) : "";
  }

  private handleContentSize = (
    index: number,
    width: number,
    height: number,
  ) => {
    this.contentMins.set(
      this.contentKey(index),
      contentMinFrame(width, height),
    );
  };

  // How small a box may be pulled: a chart's least size, a table's
  // readable size (or its size now, if already smaller, so it never jumps).
  private minSize(selection: CanvasSelection, start: AnalysisFrame) {
    if (selection.kind === "text") return minTextSize;
    const content = this.contentMins.get(this.contentKey(selection.index));

    return content
      ? {
          w: Math.max(minChartSize.w, Math.min(content.w, start.w)),
          h: Math.max(minChartSize.h, Math.min(content.h, start.h)),
        }
      : minChartSize;
  }

  // ---- Dragging ----------------------------------------------------------

  private handlePointerDown = (
    selection: CanvasSelection,
    mode: CanvasDragMode,
    event: ReactPointerEvent<HTMLElement>,
  ) => {
    if (event.button !== 0) return;
    const frame = this.frameOf(selection);

    if (!frame) return;
    event.preventDefault();
    if (
      !(selection.kind === "text" && this.state.editingText === selection.index)
    ) {
      this.finishTyping();
    }
    const unit = canvasStep * this.state.scale;
    const surface = this.surfaceRect(frame.page);

    this.pointer = { x: event.clientX, y: event.clientY };
    this.setState({
      selected: selection,
      page: frame.page,
      editingText:
        this.state.editingText === selection.index && selection.kind === "text"
          ? this.state.editingText
          : null,
      drag: {
        selection,
        mode,
        startX: event.clientX,
        startY: event.clientY,
        start: frame,
        frame,
        moved: false,
        grabX: surface ? (event.clientX - surface.left) / unit - frame.x : 0,
        grabY: surface ? (event.clientY - surface.top) / unit - frame.y : 0,
      },
    });
    window.addEventListener("pointermove", this.handlePointerMove);
    window.addEventListener("pointerup", this.handlePointerUp);
    window.addEventListener("pointercancel", this.handlePointerUp);
  };

  private handlePointerMove = (event: PointerEvent) => {
    if (!this.state.drag) return;
    this.pointer = { x: event.clientX, y: event.clientY };
    this.followPointer();
    if (this.state.drag?.mode === "move" && this.scrollFrame === undefined) {
      this.scrollFrame = window.requestAnimationFrame(this.autoScroll);
    }
  };

  // The dragged box under the pointer. Moving, it goes onto whichever page
  // the pointer is over (staying where it is while the pointer crosses the
  // gap between pages), held where it was grabbed; resizing, it stays on
  // its page.
  private followPointer() {
    const { drag, scale } = this.state;

    if (!drag) return;
    const { x: clientX, y: clientY } = this.pointer;
    const moved =
      drag.moved ||
      Math.hypot(clientX - drag.startX, clientY - drag.startY) > 3;
    const unit = canvasStep * scale;
    const min = this.minSize(drag.selection, drag.start);
    let frame: AnalysisFrame;

    if (drag.mode === "move") {
      const page = this.pageAt(clientY) ?? drag.frame.page;
      const surface = this.surfaceRect(page);

      // The box follows the pointer freely; a card's landing spot (shown
      // as an outline) is the nearest one clear of the other cards.
      frame = surface
        ? clampFrame(
            {
              page,
              x: Math.round((clientX - surface.left) / unit - drag.grabX),
              y: Math.round((clientY - surface.top) / unit - drag.grabY),
              w: drag.start.w,
              h: drag.start.h,
            },
            min,
          )
        : drag.frame;
    } else {
      frame = dragFrame(
        drag.start,
        drag.mode,
        Math.round((clientX - drag.startX) / unit),
        Math.round((clientY - drag.startY) / unit),
        min,
      );
      // A card's pulled edge stops at the card next to it.
      if (drag.selection.kind === "chart") {
        frame = fitResize(
          drag.start,
          frame,
          drag.mode,
          this.otherCards(drag.selection),
          min,
        );
      }
    }

    if (moved !== drag.moved || !sameFrame(frame, drag.frame)) {
      const landing =
        drag.mode === "move" && drag.selection.kind === "chart"
          ? nearestFreeFrame(frame, this.otherCards(drag.selection))
          : undefined;

      // The page it is over becomes the current one (highlighted).
      this.setState({
        drag: { ...drag, frame, moved, landing },
        page: frame.page,
      });
    }
  }

  // A page's box on screen, as drawn now (scrolled and scaled).
  private surfaceRect(page: number) {
    return this.pagesRef.current
      ?.querySelector(`[data-canvas-surface="${page}"]`)
      ?.getBoundingClientRect();
  }

  // The page whose box spans this height on screen, if any.
  private pageAt(clientY: number) {
    const surfaces = this.pagesRef.current?.querySelectorAll<HTMLElement>(
      "[data-canvas-surface]",
    );

    for (const surface of surfaces ?? []) {
      const rect = surface.getBoundingClientRect();

      if (clientY >= rect.top && clientY <= rect.bottom) {
        return Number(surface.dataset.canvasSurface);
      }
    }

    return null;
  }

  // What scrolls the pages: the nearest scrolling box around them (the
  // export preview's), or else the window.
  private scrollArea(): HTMLElement | null {
    for (
      let element = this.rootRef.current?.parentElement ?? null;
      element;
      element = element.parentElement
    ) {
      const { overflowY } = window.getComputedStyle(element);

      if (
        /(auto|scroll)/.test(overflowY) &&
        element.scrollHeight > element.clientHeight
      ) {
        return element;
      }
    }

    return null;
  }

  // While a box is dragged near the top or bottom of the scrolling area,
  // scroll it — faster nearer the edge — so a page out of sight can be
  // reached, and keep the box under the pointer.
  private autoScroll = () => {
    this.scrollFrame = undefined;
    if (this.state.drag?.mode !== "move") return;
    const area = this.scrollArea();
    const top = area ? area.getBoundingClientRect().top : 0;
    const bottom = area
      ? area.getBoundingClientRect().bottom
      : window.innerHeight;
    const { y } = this.pointer;
    const speed = (distance: number) =>
      Math.ceil(autoScrollSpeed * (1 - Math.max(distance, 0) / autoScrollEdge));
    const by =
      y < top + autoScrollEdge
        ? -speed(y - top)
        : y > bottom - autoScrollEdge
          ? speed(bottom - y)
          : 0;

    if (by !== 0) {
      if (area) area.scrollTop += by;
      else window.scrollBy(0, by);
      this.followPointer();
    }
    this.scrollFrame = window.requestAnimationFrame(this.autoScroll);
  };

  private handlePointerUp = () => {
    const { drag } = this.state;

    this.stopDragging();
    if (!drag) return;
    this.setState({ drag: null });
    // A moved card goes to its landing spot, or back where it was.
    const target =
      drag.landing === undefined ? drag.frame : (drag.landing ?? drag.start);

    if (drag.moved && !sameFrame(target, drag.start)) {
      this.setFrame(drag.selection, target);
    }
  };

  private stopDragging() {
    if (this.scrollFrame !== undefined) {
      window.cancelAnimationFrame(this.scrollFrame);
      this.scrollFrame = undefined;
    }
    window.removeEventListener("pointermove", this.handlePointerMove);
    window.removeEventListener("pointerup", this.handlePointerUp);
    window.removeEventListener("pointercancel", this.handlePointerUp);
  }

  // ---- Keys --------------------------------------------------------------

  private handleKeyDown = (event: KeyboardEvent) => {
    const { selected, editingText, drag } = this.state;
    const target = event.target as HTMLElement | null;
    const root = this.rootRef.current;

    if (!selected || editingText !== null || drag) return;
    // Only while the canvas has the focus, not a field or a dialog.
    const inCanvas =
      !target || target === document.body || !!root?.contains(target);

    if (!inCanvas || /^(INPUT|TEXTAREA|SELECT)$/.test(target?.tagName ?? "")) {
      return;
    }
    const step = event.shiftKey ? 5 : 1;
    const nudge = {
      ArrowLeft: [-step, 0],
      ArrowRight: [step, 0],
      ArrowUp: [0, -step],
      ArrowDown: [0, step],
    }[event.key];

    const pageStep = { PageUp: -1, PageDown: 1 }[event.key];

    if (pageStep) {
      const frame = this.frameOf(selected);
      const to = (frame?.page ?? 0) + pageStep;

      event.preventDefault();
      if (frame && to >= 0 && to < this.getPageCount()) {
        this.moveToPage(selected, to);
      }

      return;
    }

    if (nudge) {
      const frame = this.frameOf(selected);

      event.preventDefault();
      if (frame) {
        const next = dragFrame(
          frame,
          "move",
          nudge[0],
          nudge[1],
          selected.kind === "chart" ? minChartSize : minTextSize,
        );

        // A card nudged into another stays put.
        if (
          selected.kind !== "chart" ||
          nearestFreeFrame(next, this.otherCards(selected)) === next
        ) {
          this.setFrame(selected, next);
        }
      }
    } else if (event.key === "Delete" || event.key === "Backspace") {
      event.preventDefault();
      this.remove(selected);
    } else if (event.key === "Escape") {
      this.setState({ selected: null });
    } else if (event.key === "Enter" && target?.tagName !== "BUTTON") {
      event.preventDefault();
      this.open(selected);
    } else if ((event.ctrlKey || event.metaKey) && event.key === "d") {
      event.preventDefault();
      this.duplicate(selected);
    }
  };

  // ---- Element actions ---------------------------------------------------

  private open = (selection: CanvasSelection) => {
    if (selection.kind === "chart") {
      this.props.onEditChart?.(selection.index);
    } else {
      this.setState({ selected: selection, editingText: selection.index });
    }
  };

  private handleTextCommit = (index: number, value: string) => {
    const texts = [...this.props.canvas.texts];
    const text = texts[index];

    this.setState({ editingText: null });
    if (!text) return;
    if (!value.trim()) {
      this.commit(
        this.getFrames(),
        texts.filter((_, itemIndex) => itemIndex !== index),
      );
      this.setState({ selected: null });

      return;
    }
    if (value !== text.text) {
      texts[index] = { ...text, text: value };
      this.commit(this.getFrames(), texts);
    }
  };

  private addText(style: AnalysisTextStyle) {
    const { texts } = this.props.canvas;

    if (texts.length >= maxCanvasTexts) return;
    const page = Math.min(this.state.page, this.getPageCount() - 1);
    const frame = freeFrame(page, newTextSize(style), [
      ...this.getFrames(),
      ...texts.map((text) => text.frame),
    ]);
    const next = [
      ...texts,
      {
        frame: clampFrame(frame, minTextSize),
        text: "",
        style,
        align: "left" as const,
      },
    ];

    // An empty text is not saved; it waits in the canvas until typed into.
    this.commit(this.getFrames(), next);
    this.setState({
      selected: { kind: "text", index: next.length - 1 },
      editingText: next.length - 1,
    });
  }

  private changeText(index: number, changes: Partial<AnalysisTextBox>) {
    const texts = [...this.props.canvas.texts];

    texts[index] = { ...texts[index], ...changes };
    this.commit(this.getFrames(), texts);
  }

  private duplicate(selection: CanvasSelection) {
    const frames = this.getFrames();
    const { texts } = this.props.canvas;
    const offset = (frame: AnalysisFrame) =>
      clampFrame(
        { ...frame, x: frame.x + 3, y: frame.y + 3 },
        selection.kind === "chart" ? minChartSize : minTextSize,
      );

    if (selection.kind === "chart") {
      const widgets = this.props.items.map((item) => item.widget);

      if (widgets.length >= maxAnalysisWidgets) return;
      const copy = offset(frames[selection.index]);

      this.commit(
        [...frames, nearestFreeFrame(copy, frames) ?? copy],
        texts,
        {},
        [...widgets, structuredClone(widgets[selection.index])],
      );
      this.setState({ selected: { kind: "chart", index: widgets.length } });
    } else {
      if (texts.length >= maxCanvasTexts) return;
      const text = texts[selection.index];

      this.commit(frames, [...texts, { ...text, frame: offset(text.frame) }]);
      this.setState({ selected: { kind: "text", index: texts.length } });
    }
  }

  // Last in the list is drawn on top.
  private toFront(selection: CanvasSelection) {
    const frames = this.getFrames();
    const { texts } = this.props.canvas;
    const last = <T,>(list: T[]) => [
      ...list.filter((_, index) => index !== selection.index),
      list[selection.index],
    ];

    if (selection.kind === "chart") {
      this.commit(
        last(frames),
        texts,
        {},
        last(this.props.items.map((item) => item.widget)),
      );
      this.setState({
        selected: { kind: "chart", index: this.props.items.length - 1 },
      });
    } else {
      this.commit(frames, last(texts));
      this.setState({ selected: { kind: "text", index: texts.length - 1 } });
    }
  }

  private moveToPage(selection: CanvasSelection, page: number) {
    const frame = this.frameOf(selection);

    if (!frame) return;
    const moved = { ...frame, page };

    // On a full page a card lands on top as before rather than not moving.
    this.setFrame(selection, this.placeClear(selection, moved, moved));
    this.setState({ page });
    this.scrollToPage(page);
  }

  private remove(selection: CanvasSelection) {
    const frames = this.getFrames();
    const { texts } = this.props.canvas;

    if (selection.kind === "chart") {
      this.commit(
        frames.filter((_, index) => index !== selection.index),
        texts,
        {},
        this.props.items
          .map((item) => item.widget)
          .filter((_, index) => index !== selection.index),
      );
    } else {
      this.commit(
        frames,
        texts.filter((_, index) => index !== selection.index),
      );
    }
    this.setState({ selected: null, editingText: null });
  }

  // ---- Page actions ------------------------------------------------------

  private scrollToPage(page: number) {
    window.requestAnimationFrame(() =>
      this.pagesRef.current
        ?.querySelector(`[data-canvas-page="${page}"]`)
        ?.scrollIntoView({ behavior: "smooth", block: "center" }),
    );
  }

  private arrange(pages: number[]) {
    let frames: (AnalysisFrame | undefined)[] = this.getFrames();
    let texts = this.props.canvas.texts;

    pages.forEach((page) => {
      const next = arrangePage(page, frames, texts);

      frames = next.chartFrames;
      texts = next.texts;
    });
    this.commit(frames as AnalysisFrame[], texts);
  }

  private addPage() {
    const pages = this.getPageCount();

    if (pages >= maxCanvasPages) return;
    this.commit(this.getFrames(), this.props.canvas.texts, {
      pages: pages + 1,
    });
    this.setState({ page: pages, selected: null });
    this.scrollToPage(pages);
  }

  private removePage(page: number) {
    if (this.state.confirmRemove !== page) {
      window.clearTimeout(this.confirmTimer);
      this.setState({ confirmRemove: page });
      this.confirmTimer = window.setTimeout(
        () => this.setState({ confirmRemove: null }),
        4000,
      );

      return;
    }
    const frames = this.getFrames();
    const keep = frames.map((frame) => shiftAfterRemovedPage(frame, page));
    const widgets = this.props.items.map((item) => item.widget);

    this.commit(
      keep.filter((frame): frame is AnalysisFrame => frame !== null),
      this.props.canvas.texts.flatMap((text) => {
        const frame = shiftAfterRemovedPage(text.frame, page);

        return frame ? [{ ...text, frame }] : [];
      }),
      { pages: Math.max(this.getPageCount() - 1, 1) },
      widgets.filter((_, index) => keep[index] !== null),
    );
    this.setState({
      confirmRemove: null,
      selected: null,
      page: Math.max(page - 1, 0),
    });
  }

  private movePage(page: number, to: number) {
    this.commit(
      this.getFrames().map((frame) => swapPages(frame, page, to)),
      this.props.canvas.texts.map((text) => ({
        ...text,
        frame: swapPages(text.frame, page, to),
      })),
    );
    this.setState({ page: to });
    this.scrollToPage(to);
  }

  private setTheme(theme: AnalysisCanvasTheme) {
    this.commit(this.getFrames(), this.props.canvas.texts, { theme });
  }

  // ---- Rendering ---------------------------------------------------------

  // A toolbar button, the app's own (small, outlined, icon first).
  private renderTool(
    label: string,
    Icon: LucideIcon,
    onPress: () => void,
    options: { disabled?: boolean; title?: string; danger?: boolean } = {},
  ) {
    return (
      <Button
        aria-label={options.title ?? label}
        borderRadius="lg"
        className="h-9 gap-1.5 px-3 text-sm font-semibold"
        isDisabled={options.disabled}
        size="sm"
        startContent={<Icon size={15} strokeWidth={2.2} />}
        variant={options.danger ? "danger-soft" : "outline"}
        onPress={onPress}
      >
        {label}
      </Button>
    );
  }

  // An icon-only toolbar button with its label as the tooltip.
  private renderIconTool(
    label: string,
    Icon: LucideIcon,
    onPress: () => void,
    disabled = false,
  ) {
    return (
      <Button
        isIconOnly
        aria-label={label}
        borderRadius="lg"
        className="size-9 min-w-9"
        isDisabled={disabled}
        size="sm"
        variant="ghost"
        onPress={onPress}
      >
        <Icon size={16} />
      </Button>
    );
  }

  // A labelled group of controls; the label stays above them.
  private renderGroup(label: string, children: ReactNode) {
    return (
      <div className="flex min-w-0 flex-col items-center gap-1.5">
        <span className="text-[0.6111rem] font-bold tracking-wide text-muted uppercase">
          {label}
        </span>
        <div className="flex flex-wrap items-center justify-center gap-1.5">
          {children}
        </div>
      </div>
    );
  }

  private renderPagePicker(selection: CanvasSelection) {
    const t = getDictionary(this.props.language).analysis.canvas;
    const frame = this.frameOf(selection);
    const pages = this.getPageCount();

    return (
      <Select
        bordered
        aria-label={t.moveToPage}
        borderColor="separator"
        borderRadius="lg"
        className="w-36"
        options={Array.from({ length: pages }, (_, page) => ({
          id: String(page),
          label: t.page(page + 1, pages),
        }))}
        selectedKey={String(frame?.page ?? 0)}
        triggerClassName="h-9 bg-field-background text-sm font-semibold"
        onSelectionChange={(key) => this.moveToPage(selection, Number(key))}
      />
    );
  }

  private renderSelectionTools() {
    const { language } = this.props;
    const t = getDictionary(language).analysis.canvas;
    const { selected } = this.state;

    if (!selected) {
      return <p className="text-center text-xs text-muted">{t.hint}</p>;
    }
    const common = (
      <>
        {this.renderTool(t.duplicate, Copy, () => this.duplicate(selected))}
        {this.renderTool(t.toFront, BringToFront, () => this.toFront(selected))}
        {this.renderPagePicker(selected)}
        {this.renderTool(t.remove, Trash2, () => this.remove(selected), {
          danger: true,
        })}
        {this.renderIconTool(t.deselect, X, () =>
          this.setState({ selected: null, editingText: null }),
        )}
      </>
    );

    if (selected.kind === "chart") {
      return (
        <div className="flex flex-wrap items-center justify-center gap-2">
          <span className="text-xs font-bold text-muted">{t.chart}</span>
          {this.props.onEditChart
            ? this.renderTool(t.editChart, Settings2, () =>
                this.props.onEditChart?.(selected.index),
              )
            : null}
          {common}
        </div>
      );
    }
    const text = this.props.canvas.texts[selected.index];

    if (!text) return null;

    return (
      <div className="flex flex-wrap items-center justify-center gap-2">
        <span className="text-xs font-bold text-muted">{t.text}</span>
        <SegmentedControl
          aria-label={t.text}
          options={(Object.keys(textStyleIcons) as AnalysisTextStyle[]).map(
            (style) => ({
              id: style,
              label: t.textStyles[style],
              icon: textStyleIcons[style],
            }),
          )}
          size="sm"
          value={text.style}
          onChange={(style) => this.changeText(selected.index, { style })}
        />
        <SegmentedControl
          iconOnly
          aria-label={t.aligns.left}
          options={(Object.keys(alignIcons) as AnalysisTextAlign[]).map(
            (align) => ({
              id: align,
              label: t.aligns[align],
              icon: alignIcons[align],
            }),
          )}
          size="sm"
          value={text.align}
          onChange={(align) => this.changeText(selected.index, { align })}
        />
        {this.renderTool(t.editText, PencilLine, () => this.open(selected))}
        {common}
      </div>
    );
  }

  // Three groups side by side, centred: what can be added, the look, and
  // the layout; under them, what can be done to the selection.
  private setToolbarFolded(isToolbarFolded: boolean) {
    this.setState({ isToolbarFolded });
    try {
      window.localStorage.setItem(
        toolbarFoldedKey,
        isToolbarFolded ? "1" : "0",
      );
    } catch {
      // Not remembered; it still folds now.
    }
  }

  // Folded: one slim row with what is selected and a button to open it.
  private renderFoldedToolbar() {
    const t = getDictionary(this.props.language).analysis.canvas;
    const { selected } = this.state;

    return (
      <div className="sticky top-2 z-30 flex items-center justify-between gap-3 rounded-xl border border-separator/80 bg-surface/95 py-1.5 pr-1.5 pl-4 shadow-[0_4px_14px_rgba(15,36,23,0.08)] backdrop-blur">
        <p className="min-w-0 truncate text-xs text-muted">
          {selected
            ? `${selected.kind === "chart" ? t.chart : t.text} · ${t.foldedSelected}`
            : t.hint}
        </p>
        <Button
          borderRadius="lg"
          className="h-8 shrink-0 gap-1.5 px-3 text-sm font-semibold"
          endContent={<ChevronDown size={15} />}
          size="sm"
          variant="outline"
          onPress={() => this.setToolbarFolded(false)}
        >
          {t.showToolbar}
        </Button>
      </div>
    );
  }

  private renderToolbar() {
    if (this.state.isToolbarFolded) return this.renderFoldedToolbar();
    const { canvas, items, language } = this.props;
    const t = getDictionary(language).analysis.canvas;
    const pages = this.getPageCount();
    const page = Math.min(this.state.page, pages - 1);
    const textsFull = canvas.texts.length >= maxCanvasTexts;

    return (
      <div className="sticky top-2 z-30 flex flex-col gap-3 rounded-2xl border border-separator/80 bg-surface/95 px-4 py-3 shadow-[0_6px_20px_rgba(15,36,23,0.08)] backdrop-blur">
        <div className="absolute top-2 right-2">
          {this.renderIconTool(t.hideToolbar, ChevronUp, () =>
            this.setToolbarFolded(true),
          )}
        </div>
        <div className="flex flex-wrap items-start justify-center gap-x-8 gap-y-3">
          {this.renderGroup(
            t.insertOn(page + 1),
            <>
              {this.props.onAddChart
                ? this.renderTool(
                    t.addChart,
                    ChartColumn,
                    () => this.props.onAddChart?.(page),
                    { disabled: items.length >= maxAnalysisWidgets },
                  )
                : null}
              {(Object.keys(textStyleIcons) as AnalysisTextStyle[]).map(
                (style) => (
                  <span key={style}>
                    {this.renderTool(
                      t.textStyles[style],
                      textStyleIcons[style],
                      () => this.addText(style),
                      { disabled: textsFull },
                    )}
                  </span>
                ),
              )}
            </>,
          )}
          {this.renderGroup(
            t.theme,
            <SegmentedControl
              aria-label={t.theme}
              options={canvasThemes.map((theme) => ({
                id: theme,
                label: t.themes[theme],
                swatch: `linear-gradient(135deg, ${canvasThemeLooks[theme].mark} 50%, ${canvasThemeLooks[theme].page} 50%)`,
              }))}
              value={canvas.theme}
              onChange={(theme) => this.setTheme(theme)}
            />,
          )}
          {this.renderGroup(
            t.layout,
            this.renderTool(
              t.arrangeAll,
              LayoutGrid,
              () =>
                this.arrange(
                  Array.from({ length: pages }, (_, index) => index),
                ),
              { title: t.arrangeHint },
            ),
          )}
        </div>
        <div className="flex min-h-9 items-center justify-center border-t border-separator/60 pt-3">
          {this.renderSelectionTools()}
        </div>
      </div>
    );
  }

  private renderPage(page: number, pages: number) {
    const { canvas, isPending, items, language } = this.props;
    const { confirmRemove, drag, editingText, scale, selected } = this.state;
    const t = getDictionary(language).analysis.canvas;
    const frames = this.getFrames();
    const live = (selection: CanvasSelection, frame: AnalysisFrame) =>
      drag &&
      drag.selection.kind === selection.kind &&
      drag.selection.index === selection.index
        ? drag.frame
        : frame;
    // A box being dragged is drawn on the page it is over now.
    const charts: CanvasPageChart[] = items.flatMap((item, index) => {
      const frame = frames[index]
        ? live({ kind: "chart", index }, frames[index])
        : undefined;

      return frame?.page === page
        ? [
            {
              index,
              widget: item.widget,
              dataset: item.dataset,
              frame,
              size: frames[index],
            },
          ]
        : [];
    });
    const texts: CanvasPageText[] = canvas.texts.flatMap((text, index) => {
      const frame = live({ kind: "text", index }, text.frame);

      return frame.page === page ? [{ index, text, frame }] : [];
    });
    const isCurrent = Math.min(this.state.page, pages - 1) === page;

    return (
      <section
        key={page}
        aria-label={t.page(page + 1, pages)}
        className="flex flex-col gap-2"
        data-canvas-page={page}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <button
            className={clsx(
              "rounded-full px-3 py-1 text-xs font-bold transition-colors",
              isCurrent
                ? "bg-accent text-accent-foreground"
                : "bg-surface-secondary text-muted hover:text-foreground",
            )}
            type="button"
            onClick={() => this.selectPage(page)}
          >
            {t.page(page + 1, pages)}
          </button>
          <div className="flex flex-wrap items-center gap-1">
            {this.renderTool(
              t.arrange,
              LayoutGrid,
              () => this.arrange([page]),
              {
                title: t.arrangeHint,
                disabled: !charts.length && !texts.length,
              },
            )}
            {this.renderIconTool(
              t.pageUp,
              ArrowUp,
              () => this.movePage(page, page - 1),
              page === 0,
            )}
            {this.renderIconTool(
              t.pageDown,
              ArrowDown,
              () => this.movePage(page, page + 1),
              page === pages - 1,
            )}
            {pages > 1
              ? this.renderTool(
                  confirmRemove === page ? t.removePageConfirm : t.removePage,
                  Trash2,
                  () => this.removePage(page),
                  { danger: true, title: t.removePageHint },
                )
              : null}
          </div>
        </div>
        <div
          className={clsx(
            "relative overflow-hidden rounded-xl shadow-[0_8px_28px_rgba(15,36,23,0.14)] transition-shadow",
            isCurrent ? "ring-2 ring-accent/70" : "ring-1 ring-separator",
          )}
          data-canvas-surface={page}
          style={{
            width: canvasPixels.width * scale,
            height: canvasPixels.height * scale,
          }}
          onPointerDownCapture={() => {
            if (this.state.page !== page) this.selectPage(page);
          }}
        >
          <div
            className="origin-top-left"
            style={{ transform: `scale(${scale})` }}
          >
            <CanvasPageView
              charts={charts}
              editor={{
                scale,
                selected,
                editingText,
                landing:
                  drag?.moved && drag.landing !== undefined
                    ? {
                        // Drawn on its own page, and only when it is not
                        // where the card is drawn already.
                        frame:
                          drag.landing &&
                          drag.landing.page === page &&
                          !sameFrame(drag.landing, drag.frame)
                            ? drag.landing
                            : null,
                        blocked: drag.landing === null,
                        noRoom: t.noRoom,
                      }
                    : undefined,
                onPointerDown: this.handlePointerDown,
                onDoubleClick: this.open,
                onTextCommit: this.handleTextCommit,
                onContentSize: this.handleContentSize,
                onBackground: (onPage) => {
                  this.finishTyping();
                  this.setState({
                    selected: null,
                    editingText: null,
                    page: onPage,
                  });
                },
              }}
              emptyText={t.emptyPage}
              isPending={isPending}
              language={language}
              page={page}
              texts={texts}
              theme={canvas.theme}
            />
          </div>
        </div>
      </section>
    );
  }

  render() {
    const t = getDictionary(this.props.language).analysis.canvas;
    const pages = this.getPageCount();

    return (
      <div
        ref={this.rootRef}
        aria-busy={this.props.isPending}
        aria-label={t.label}
        className="mx-auto flex w-full max-w-[71.1111rem] min-w-0 flex-col gap-4"
        role="region"
      >
        {this.renderToolbar()}
        <div ref={this.pagesRef} className="flex min-w-0 flex-col gap-6">
          {Array.from({ length: pages }, (_, page) =>
            this.renderPage(page, pages),
          )}
        </div>
        {pages < maxCanvasPages ? (
          <Button
            fullWidth
            borderRadius="xl"
            className="h-14 border-2 border-dashed border-accent/40 font-bold text-accent hover:border-accent"
            startContent={<Plus size={17} />}
            variant="ghost"
            onPress={() => this.addPage()}
          >
            {t.addPage}
          </Button>
        ) : null}
      </div>
    );
  }
}
