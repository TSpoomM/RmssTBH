import type {
  AnalysisFrame,
  AnalysisTextBox,
  AnalysisWidgetView,
} from "@/src/core/models/analysis";
import type {
  CanvasDragMode,
  CanvasPageChart,
  CanvasPageText,
  CanvasSelection,
} from "@/src/components/pages/analysis/canvas/pageView";
import type { RefObject } from "react";

import {
  dragFrame,
  sameFrame,
} from "@/src/components/pages/analysis/canvas/layout";
import {
  canvasStep,
  clampFrame,
  fitResize,
  nearestFreeFrame,
} from "@/src/core/domain/analysis/canvas";

/*
 * Dragging a box on the canvas: where it is as the pointer moves, where it
 * lands, and scrolling the pages while it nears an edge. The steps are pure;
 * `CanvasSurfaces` reads where the pages are drawn on screen.
 */

/** A box being moved or resized. */
export type DragState = {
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

export type Point = { x: number; y: number };

/** Where the pages are drawn on screen, to place a drag on them. */
export type CanvasSurfaceLookup = {
  /** A page's box on screen, as drawn now (scrolled and scaled). */
  rect: (page: number) => DOMRect | undefined;
  /** The page whose box spans this height on screen, if any. */
  pageAt: (clientY: number) => number | null;
};

/** A drag starting at `pointer` on `frame`, held where it was grabbed. */
export const startDrag = (
  selection: CanvasSelection,
  mode: CanvasDragMode,
  frame: AnalysisFrame,
  pointer: Point,
  scale: number,
  surface: DOMRect | undefined,
): DragState => {
  const unit = canvasStep * scale;

  return {
    selection,
    mode,
    startX: pointer.x,
    startY: pointer.y,
    start: frame,
    frame,
    moved: false,
    grabX: surface ? (pointer.x - surface.left) / unit - frame.x : 0,
    grabY: surface ? (pointer.y - surface.top) / unit - frame.y : 0,
  };
};

/**
 * The dragged box under the pointer, or null when nothing changed. Moving,
 * it goes onto whichever page the pointer is over (staying where it is
 * while the pointer crosses the gap between pages), held where it was
 * grabbed; a card's landing spot is the nearest one clear of `others`.
 * Resizing, it stays on its page, and a card's pulled edge stops at the
 * card next to it.
 */
export const followDrag = (
  drag: DragState,
  pointer: Point,
  scale: number,
  min: { w: number; h: number },
  surfaces: CanvasSurfaceLookup,
  others: AnalysisFrame[],
): DragState | null => {
  const moved =
    drag.moved ||
    Math.hypot(pointer.x - drag.startX, pointer.y - drag.startY) > 3;
  const unit = canvasStep * scale;
  let frame: AnalysisFrame;

  if (drag.mode === "move") {
    const page = surfaces.pageAt(pointer.y) ?? drag.frame.page;
    const surface = surfaces.rect(page);

    frame = surface
      ? clampFrame(
          {
            page,
            x: Math.round((pointer.x - surface.left) / unit - drag.grabX),
            y: Math.round((pointer.y - surface.top) / unit - drag.grabY),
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
      Math.round((pointer.x - drag.startX) / unit),
      Math.round((pointer.y - drag.startY) / unit),
      min,
    );
    if (drag.selection.kind === "chart") {
      frame = fitResize(drag.start, frame, drag.mode, others, min);
    }
  }

  if (moved === drag.moved && sameFrame(frame, drag.frame)) return null;

  return {
    ...drag,
    frame,
    moved,
    landing:
      drag.mode === "move" && drag.selection.kind === "chart"
        ? nearestFreeFrame(frame, others)
        : undefined,
  };
};

/**
 * Where a let-go box goes: a moved card to its landing spot (or back where
 * it was when there is none), anything else where it is; null when it ends
 * where it started.
 */
export const dropFrame = (drag: DragState): AnalysisFrame | null => {
  const target =
    drag.landing === undefined ? drag.frame : (drag.landing ?? drag.start);

  return drag.moved && !sameFrame(target, drag.start) ? target : null;
};

// How close to the top or bottom of the scrolling area a drag scrolls it,
// and how fast (pixels a frame) at the very edge.
const autoScrollEdge = 64;
const autoScrollSpeed = 20;

/**
 * How far to scroll this frame with the pointer at `y` in an area from
 * `top` to `bottom`: up or down near an edge, faster nearer it; 0 between.
 */
export const autoScrollBy = (y: number, top: number, bottom: number) => {
  const speed = (distance: number) =>
    Math.ceil(autoScrollSpeed * (1 - Math.max(distance, 0) / autoScrollEdge));

  return y < top + autoScrollEdge
    ? -speed(y - top)
    : y > bottom - autoScrollEdge
      ? speed(bottom - y)
      : 0;
};

/** The canvas's pages as drawn on screen, and what scrolls them. */
export class CanvasSurfaces implements CanvasSurfaceLookup {
  constructor(
    private readonly pages: RefObject<HTMLDivElement | null>,
    private readonly root: RefObject<HTMLDivElement | null>,
  ) {}

  rect = (page: number) =>
    this.pages.current
      ?.querySelector(`[data-canvas-surface="${page}"]`)
      ?.getBoundingClientRect();

  pageAt = (clientY: number) => {
    const surfaces = this.pages.current?.querySelectorAll<HTMLElement>(
      "[data-canvas-surface]",
    );

    for (const surface of surfaces ?? []) {
      const rect = surface.getBoundingClientRect();

      if (clientY >= rect.top && clientY <= rect.bottom) {
        return Number(surface.dataset.canvasSurface);
      }
    }

    return null;
  };

  /**
   * What scrolls the pages: the nearest scrolling box around them (the
   * export preview's), or else the window (null).
   */
  scrollArea(): HTMLElement | null {
    for (
      let element = this.root.current?.parentElement ?? null;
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

  /** Scrolls by `by` pixels; true when it scrolled. */
  scrollBy(by: number) {
    if (by === 0) return false;
    const area = this.scrollArea();

    if (area) area.scrollTop += by;
    else window.scrollBy(0, by);

    return true;
  }

  /** The scrolling area's top and bottom on screen. */
  scrollBounds() {
    const area = this.scrollArea()?.getBoundingClientRect();

    return {
      top: area ? area.top : 0,
      bottom: area ? area.bottom : window.innerHeight,
    };
  }

  /** Scrolls a page into the middle of view, once it is drawn. */
  scrollToPage(page: number) {
    window.requestAnimationFrame(() =>
      this.pages.current
        ?.querySelector(`[data-canvas-page="${page}"]`)
        ?.scrollIntoView({ behavior: "smooth", block: "center" }),
    );
  }
}

/**
 * The charts and texts on `page` as drawn now: a box being dragged is drawn
 * on the page it is over.
 */
export const pageContents = (
  page: number,
  items: AnalysisWidgetView[],
  frames: AnalysisFrame[],
  texts: AnalysisTextBox[],
  drag: DragState | null,
) => {
  const live = (selection: CanvasSelection, frame: AnalysisFrame) =>
    drag &&
    drag.selection.kind === selection.kind &&
    drag.selection.index === selection.index
      ? drag.frame
      : frame;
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
  const pageTexts: CanvasPageText[] = texts.flatMap((text, index) => {
    const frame = live({ kind: "text", index }, text.frame);

    return frame.page === page ? [{ index, text, frame }] : [];
  });

  return { charts, texts: pageTexts };
};
