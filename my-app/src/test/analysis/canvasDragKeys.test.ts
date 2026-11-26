import { describe, expect, it } from "vitest";

import {
  autoScrollBy,
  dropFrame,
  followDrag,
  startDrag,
  type CanvasSurfaceLookup,
} from "@/src/components/pages/analysis/canvas/drag";
import { canvasKeyCommand } from "@/src/components/pages/analysis/canvas/keys";
import { canvasStep, minChartSize } from "@/src/core/domain/analysis/canvas";

const key = (
  value: string,
  extra: Partial<Parameters<typeof canvasKeyCommand>[0]> = {},
) =>
  canvasKeyCommand({
    key: value,
    shiftKey: false,
    ctrlKey: false,
    metaKey: false,
    ...extra,
  });

describe("canvasKeyCommand", () => {
  it("nudges by one step, or five with Shift", () => {
    expect(key("ArrowLeft")).toEqual({ kind: "nudge", dx: -1, dy: 0 });
    expect(key("ArrowDown", { shiftKey: true })).toEqual({
      kind: "nudge",
      dx: 0,
      dy: 5,
    });
  });

  it("maps the other keys", () => {
    expect(key("PageUp")).toEqual({ kind: "page", step: -1 });
    expect(key("PageDown")).toEqual({ kind: "page", step: 1 });
    expect(key("Delete")).toEqual({ kind: "remove" });
    expect(key("Backspace")).toEqual({ kind: "remove" });
    expect(key("Escape")).toEqual({ kind: "deselect" });
    expect(key("Enter")).toEqual({ kind: "open" });
    expect(key("d", { ctrlKey: true })).toEqual({ kind: "duplicate" });
    expect(key("d", { metaKey: true })).toEqual({ kind: "duplicate" });
  });

  it("leaves Enter on a button, and other keys, alone", () => {
    expect(key("Enter", { targetTag: "BUTTON" })).toBeNull();
    expect(key("d")).toBeNull();
    expect(key("a")).toBeNull();
  });
});

// One page drawn at the top left of the screen, at scale 1.
const surfaces: CanvasSurfaceLookup = {
  rect: () => ({ left: 0, top: 0 }) as DOMRect,
  pageAt: () => 0,
};
const frame = { page: 0, x: 10, y: 10, w: 30, h: 20 };
const at = (x: number, y: number) => ({
  x: x * canvasStep,
  y: y * canvasStep,
});

describe("drag", () => {
  it("holds a moved box where it was grabbed", () => {
    const drag = startDrag(
      { kind: "text", index: 0 },
      "move",
      frame,
      at(12, 11),
      1,
      surfaces.rect(0),
    );
    const next = followDrag(drag, at(22, 16), 1, minChartSize, surfaces, []);

    expect(next?.frame).toMatchObject({ x: 20, y: 15 });
    expect(next?.moved).toBe(true);
    expect(next && dropFrame(next)).toMatchObject({ x: 20, y: 15 });
  });

  it("changes nothing for a pointer that has not moved", () => {
    const drag = startDrag(
      { kind: "text", index: 0 },
      "move",
      frame,
      at(12, 11),
      1,
      surfaces.rect(0),
    );

    expect(
      followDrag(drag, at(12, 11), 1, minChartSize, surfaces, []),
    ).toBeNull();
    expect(dropFrame(drag)).toBeNull();
  });

  it("sends a card with no room back where it was", () => {
    const drag = startDrag(
      { kind: "chart", index: 0 },
      "move",
      frame,
      at(12, 11),
      1,
      surfaces.rect(0),
    );

    expect(dropFrame({ ...drag, moved: true, landing: null })).toBeNull();
  });
});

describe("autoScrollBy", () => {
  it("scrolls near the edges, faster nearer them, and not between", () => {
    expect(autoScrollBy(500, 0, 1000)).toBe(0);
    expect(autoScrollBy(10, 0, 1000)).toBeLessThan(0);
    expect(autoScrollBy(990, 0, 1000)).toBeGreaterThan(0);
    expect(autoScrollBy(1, 0, 1000)).toBeLessThan(autoScrollBy(50, 0, 1000));
  });
});
