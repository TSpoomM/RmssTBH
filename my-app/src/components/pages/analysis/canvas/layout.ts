import type {
  AnalysisFrame,
  AnalysisTextBox,
  AnalysisWidgetModel,
} from "@/src/core/models/analysis";
import type {
  CanvasDragMode,
  CanvasSelection,
} from "@/src/components/pages/analysis/canvas/pageView";

import {
  arrangePage,
  canvasPage,
  clampFrame,
  maxCanvasTexts,
  minChartSize,
  minTextSize,
  nearestFreeFrame,
  shiftAfterRemovedPage,
  swapPages,
} from "@/src/core/domain/analysis/canvas";
import { maxAnalysisWidgets } from "@/src/core/domain/analysis/widgets";

/*
 * The canvas editor's changes to a layout, apart from the editor: each
 * takes the charts' boxes, the texts and the charts, and gives them back
 * changed. Pure, so they are tested on their own; the editor saves them.
 */

/** Every chart (with its box, by index) and every text of the canvas. */
export type CanvasLayout = {
  frames: AnalysisFrame[];
  texts: AnalysisTextBox[];
  widgets: AnalysisWidgetModel[];
};

/** A changed layout, and what is selected after the change. */
export type CanvasEdit = { layout: CanvasLayout; selected: CanvasSelection };

// A box moved or pulled by (dx, dy) steps, kept on the page and no smaller
// than `min`; an edge pulled past the page's stops at it.
export const dragFrame = (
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

export const sameFrame = (a: AnalysisFrame, b: AnalysisFrame) =>
  a.page === b.page && a.x === b.x && a.y === b.y && a.w === b.w && a.h === b.h;

const without = <T>(list: T[], index: number) =>
  list.filter((_, itemIndex) => itemIndex !== index);

/** The layout with one chart's or text's box replaced. */
export const withFrame = (
  layout: CanvasLayout,
  selection: CanvasSelection,
  frame: AnalysisFrame,
): CanvasLayout => {
  const frames = [...layout.frames];
  const texts = [...layout.texts];

  if (selection.kind === "chart") {
    frames[selection.index] = frame;
  } else {
    texts[selection.index] = { ...texts[selection.index], frame };
  }

  return { ...layout, frames, texts };
};

/**
 * A copy of a chart or text, a little down and right of it (a chart on the
 * nearest spot clear of the others), selected; null when there is no room
 * for another.
 */
export const duplicateIn = (
  layout: CanvasLayout,
  selection: CanvasSelection,
): CanvasEdit | null => {
  const { frames, texts, widgets } = layout;
  const offset = (frame: AnalysisFrame) =>
    clampFrame(
      { ...frame, x: frame.x + 3, y: frame.y + 3 },
      selection.kind === "chart" ? minChartSize : minTextSize,
    );

  if (selection.kind === "chart") {
    if (widgets.length >= maxAnalysisWidgets) return null;
    const copy = offset(frames[selection.index]);

    return {
      layout: {
        frames: [...frames, nearestFreeFrame(copy, frames) ?? copy],
        texts,
        widgets: [...widgets, structuredClone(widgets[selection.index])],
      },
      selected: { kind: "chart", index: widgets.length },
    };
  }
  if (texts.length >= maxCanvasTexts) return null;
  const text = texts[selection.index];

  return {
    layout: {
      ...layout,
      texts: [...texts, { ...text, frame: offset(text.frame) }],
    },
    selected: { kind: "text", index: texts.length },
  };
};

/** A chart or text moved to the end of its list, which is drawn on top. */
export const bringToFront = (
  layout: CanvasLayout,
  selection: CanvasSelection,
): CanvasEdit => {
  const last = <T>(list: T[]) => [
    ...without(list, selection.index),
    list[selection.index],
  ];

  if (selection.kind === "chart") {
    return {
      layout: {
        frames: last(layout.frames),
        texts: layout.texts,
        widgets: last(layout.widgets),
      },
      selected: { kind: "chart", index: layout.widgets.length - 1 },
    };
  }

  return {
    layout: { ...layout, texts: last(layout.texts) },
    selected: { kind: "text", index: layout.texts.length - 1 },
  };
};

/** The layout without one chart or text. */
export const removeFrom = (
  layout: CanvasLayout,
  selection: CanvasSelection,
): CanvasLayout =>
  selection.kind === "chart"
    ? {
        frames: without(layout.frames, selection.index),
        texts: layout.texts,
        widgets: without(layout.widgets, selection.index),
      }
    : { ...layout, texts: without(layout.texts, selection.index) };

/** The layout without a page and what is on it; later pages move up. */
export const removePageFrom = (
  layout: CanvasLayout,
  page: number,
): CanvasLayout => {
  const keep = layout.frames.map((frame) => shiftAfterRemovedPage(frame, page));

  return {
    frames: keep.filter((frame): frame is AnalysisFrame => frame !== null),
    texts: layout.texts.flatMap((text) => {
      const frame = shiftAfterRemovedPage(text.frame, page);

      return frame ? [{ ...text, frame }] : [];
    }),
    widgets: layout.widgets.filter((_, index) => keep[index] !== null),
  };
};

/** The layout with two pages' contents swapped. */
export const swapPagesIn = (
  layout: CanvasLayout,
  page: number,
  to: number,
): CanvasLayout => ({
  ...layout,
  frames: layout.frames.map((frame) => swapPages(frame, page, to)),
  texts: layout.texts.map((text) => ({
    ...text,
    frame: swapPages(text.frame, page, to),
  })),
});

/** The layout with each of `pages` laid out automatically. */
export const arrangePages = (
  layout: CanvasLayout,
  pages: number[],
): CanvasLayout => {
  let frames: (AnalysisFrame | undefined)[] = layout.frames;
  let texts = layout.texts;

  pages.forEach((page) => {
    const next = arrangePage(page, frames, texts);

    frames = next.chartFrames;
    texts = next.texts;
  });

  return { ...layout, frames: frames as AnalysisFrame[], texts };
};
