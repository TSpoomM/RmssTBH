import type {
  AnalysisFrame,
  AnalysisTextBox,
  AnalysisWidgetModel,
} from "@/src/core/models/analysis";

import { describe, expect, it } from "vitest";

import {
  arrangePages,
  bringToFront,
  dragFrame,
  duplicateIn,
  removeFrom,
  removePageFrom,
  sameFrame,
  swapPagesIn,
  withFrame,
  type CanvasLayout,
} from "@/src/components/pages/analysis/canvas/layout";
import { minChartSize } from "@/src/core/domain/analysis/canvas";

const frame = (page: number, x: number, y = 0): AnalysisFrame => ({
  page,
  x,
  y,
  w: 30,
  h: 20,
});
const widget = (id: string) => ({ metricId: id }) as AnalysisWidgetModel;
const text = (page: number, words: string): AnalysisTextBox => ({
  frame: { page, x: 0, y: 50, w: 20, h: 4 },
  text: words,
  style: "body",
  align: "left",
});

const layout = (): CanvasLayout => ({
  frames: [frame(0, 0), frame(0, 40), frame(1, 0)],
  texts: [text(0, "a"), text(1, "b")],
  widgets: [widget("one"), widget("two"), widget("three")],
});

describe("dragFrame", () => {
  it("moves a box, kept on the page", () => {
    expect(dragFrame(frame(0, 10, 10), "move", 5, -3, minChartSize)).toEqual({
      page: 0,
      x: 15,
      y: 7,
      w: 30,
      h: 20,
    });
    expect(dragFrame(frame(0, 10, 10), "move", -50, 0, minChartSize).x).toBe(0);
  });

  it("pulls the left edge no further than the least width", () => {
    const pulled = dragFrame(frame(0, 10, 10), "w", 20, 0, minChartSize);

    expect(pulled.w).toBe(minChartSize.w);
    expect(pulled.x + pulled.w).toBe(40);
  });

  it("stops a pulled right edge at the page's", () => {
    const pulled = dragFrame(frame(0, 100, 0), "e", 50, 0, minChartSize);

    expect(pulled.x + pulled.w).toBe(128);
  });
});

describe("sameFrame", () => {
  it("compares every side", () => {
    expect(sameFrame(frame(0, 1), frame(0, 1))).toBe(true);
    expect(sameFrame(frame(0, 1), frame(1, 1))).toBe(false);
  });
});

describe("layout changes", () => {
  it("replaces one box", () => {
    const next = withFrame(layout(), { kind: "text", index: 1 }, frame(0, 5));

    expect(next.texts[1].frame).toEqual(frame(0, 5));
    expect(next.texts[1].text).toBe("b");
    expect(next.frames).toEqual(layout().frames);
  });

  it("duplicates a chart onto a free spot and selects the copy", () => {
    const edit = duplicateIn(layout(), { kind: "chart", index: 0 });

    expect(edit?.selected).toEqual({ kind: "chart", index: 3 });
    expect(edit?.layout.widgets.map((item) => item.metricId)).toEqual([
      "one",
      "two",
      "three",
      "one",
    ]);
    expect(edit?.layout.widgets[3]).not.toBe(layout().widgets[0]);
    expect(edit?.layout.frames).toHaveLength(4);
  });

  it("duplicates a text a little down and right", () => {
    const edit = duplicateIn(layout(), { kind: "text", index: 0 });

    expect(edit?.layout.texts[2].frame).toMatchObject({ x: 3, y: 53 });
    expect(edit?.selected).toEqual({ kind: "text", index: 2 });
  });

  it("brings a chart to the front with its box", () => {
    const edit = bringToFront(layout(), { kind: "chart", index: 0 });

    expect(edit.layout.widgets.map((item) => item.metricId)).toEqual([
      "two",
      "three",
      "one",
    ]);
    expect(edit.layout.frames[2]).toEqual(frame(0, 0));
    expect(edit.selected).toEqual({ kind: "chart", index: 2 });
  });

  it("removes a chart with its box", () => {
    const next = removeFrom(layout(), { kind: "chart", index: 1 });

    expect(next.widgets.map((item) => item.metricId)).toEqual(["one", "three"]);
    expect(next.frames).toEqual([frame(0, 0), frame(1, 0)]);
  });

  it("removes a page and moves the later ones up", () => {
    const next = removePageFrom(layout(), 0);

    expect(next.widgets.map((item) => item.metricId)).toEqual(["three"]);
    expect(next.frames).toEqual([frame(0, 0)]);
    expect(next.texts.map((item) => [item.text, item.frame.page])).toEqual([
      ["b", 0],
    ]);
  });

  it("swaps two pages' contents", () => {
    const next = swapPagesIn(layout(), 0, 1);

    expect(next.frames.map((item) => item.page)).toEqual([1, 1, 0]);
    expect(next.texts.map((item) => item.frame.page)).toEqual([1, 0]);
  });

  it("lays out a page without losing anything", () => {
    const next = arrangePages(layout(), [0, 1]);

    expect(next.frames).toHaveLength(3);
    expect(next.texts).toHaveLength(2);
    expect(next.widgets.map((item) => item.metricId)).toEqual([
      "one",
      "two",
      "three",
    ]);
    // Each card keeps its page.
    expect(next.frames.map((item) => item.page)).toEqual([0, 0, 1]);
  });
});
