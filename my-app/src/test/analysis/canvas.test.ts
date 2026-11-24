import type {
  AnalysisFrame,
  AnalysisTextBox,
} from "@/src/core/models/analysis";

import { describe, expect, it } from "vitest";

import {
  arrangePage,
  canvasPage,
  canvasTitle,
  clampFrame,
  countPages,
  crowds,
  fitResize,
  freeFrame,
  gridFrames,
  layoutCharts,
  nearestFreeFrame,
  orderByCanvas,
  parseFrame,
  serializeFrame,
  shiftAfterRemovedPage,
} from "@/src/core/domain/analysis/canvas";
import {
  createAnalysisWidget,
  mergeWidgetFilter,
} from "@/src/core/domain/analysis/widgets";
import { formatWeekLabel } from "@/src/core/domain/analysis/datasets";
import {
  buildAnalysisQuery,
  parseAnalysisCanvas,
  parseAnalysisWidgets,
} from "@/src/lib/analysisQuery";
import { searchParamsToRecord } from "@/src/lib/dashboard/filter";

const frame = (page: number, x: number, y: number, w = 40, h = 20) => ({
  page,
  x,
  y,
  w,
  h,
});

const text = (
  style: AnalysisTextBox["style"],
  page = 0,
  words = "x",
): AnalysisTextBox => ({
  frame: frame(page, 4, 4, 60, 6),
  text: words,
  style,
  align: "left",
});

const overlaps = (a: AnalysisFrame, b: AnalysisFrame) =>
  a.page === b.page &&
  a.x < b.x + b.w &&
  b.x < a.x + a.w &&
  a.y < b.y + b.h &&
  b.y < a.y + a.h;

const onPage = (box: AnalysisFrame) =>
  box.x >= 0 &&
  box.y >= 0 &&
  box.x + box.w <= canvasPage.width &&
  box.y + box.h <= canvasPage.height;

describe("canvas frames", () => {
  it("round-trips through the URL form and keeps boxes on the page", () => {
    const box = frame(2, 10, 20, 50, 30);

    expect(parseFrame(serializeFrame(box))).toEqual(box);
    expect(parseFrame("0-120-70-50-30")).toEqual(frame(0, 78, 42, 50, 30));
    expect(parseFrame("0-1-2-3")).toBeUndefined();
    expect(parseFrame("a-1-2-3-4")).toBeUndefined();
    // Too small grows to the smallest a chart may be.
    expect(clampFrame(frame(0, 0, 0, 2, 2)).w).toBeGreaterThanOrEqual(16);
  });
});

describe("laying charts out", () => {
  it("fills the page with a grid of boxes that never overlap", () => {
    for (let count = 1; count <= 8; count += 1) {
      const boxes = gridFrames(0, count);

      expect(boxes).toHaveLength(count);
      boxes.forEach((box, index) => {
        expect(onPage(box)).toBe(true);
        boxes
          .slice(index + 1)
          .forEach((other) => expect(overlaps(box, other)).toBe(false));
      });
    }
  });

  it("widens a short last row to the page's width", () => {
    for (let count = 2; count <= 7; count += 1) {
      const rowEnds = new Map<number, number>();

      gridFrames(0, count).forEach((box) =>
        rowEnds.set(box.y, Math.max(rowEnds.get(box.y) ?? 0, box.x + box.w)),
      );
      // Whatever the grid, every row ends at the same right edge.
      expect(new Set(rowEnds.values()).size).toBe(1);
    }
  });

  it("lays unplaced charts four a page, after the ones placed", () => {
    const placed = frame(1, 4, 4);
    const frames = layoutCharts(
      [placed, undefined, undefined, undefined, undefined, undefined],
      [],
    );

    expect(frames[0]).toEqual(placed);
    expect(frames.slice(1, 5).every((box) => box.page === 2)).toBe(true);
    expect(frames[5].page).toBe(3);
  });

  it("starts on the first page under its title when nothing is placed", () => {
    const title = text("title");
    const frames = layoutCharts([undefined, undefined], [title]);

    expect(frames.every((box) => box.page === 0)).toBe(true);
    frames.forEach((box) =>
      expect(box.y).toBeGreaterThanOrEqual(title.frame.y + title.frame.h),
    );
  });

  it("arranges one page: texts on top, charts below, other pages kept", () => {
    const other = frame(1, 30, 30);
    const result = arrangePage(
      0,
      [frame(0, 70, 40), frame(0, 0, 0), other],
      [text("note"), text("title"), text("body", 1)],
    );
    // The chart at the top left reads first, so it takes the first cell.
    const [second, first] = result.chartFrames as AnalysisFrame[];
    const title = result.texts[1].frame;
    const note = result.texts[0].frame;

    expect(result.chartFrames[2]).toEqual(other);
    expect(result.texts[2]).toEqual(text("body", 1));
    expect(title.y).toBeLessThan(first.y);
    expect(note.y).toBeGreaterThan(first.y + first.h - 1);
    expect(overlaps(first, second)).toBe(false);
    expect(first.y < second.y || first.x < second.x).toBe(true);
  });

  it("finds free room on a page, or the middle when it is full", () => {
    const taken = [frame(0, 4, 4, 60, 30)];
    const free = freeFrame(0, { w: 40, h: 20 }, taken);

    expect(overlaps(free, taken[0])).toBe(false);
    expect(onPage(free)).toBe(true);
    const full = freeFrame(0, { w: 40, h: 20 }, [frame(0, 0, 0, 128, 72)]);

    expect(onPage(full)).toBe(true);
  });

  it("counts pages and drops a removed page's elements", () => {
    expect(countPages(1, [frame(2, 0, 0)], [])).toBe(3);
    expect(countPages(4, [], [])).toBe(4);
    expect(shiftAfterRemovedPage(frame(1, 0, 0), 1)).toBeNull();
    expect(shiftAfterRemovedPage(frame(3, 0, 0), 1)?.page).toBe(2);
    expect(shiftAfterRemovedPage(frame(0, 0, 0), 1)?.page).toBe(0);
  });

  it("orders charts as they read on the canvas, and finds the title", () => {
    const items = [frame(1, 0, 0), frame(0, 60, 0), frame(0, 0, 30)].map(
      (box, index) => ({ widget: { frame: box }, index }),
    );

    expect(orderByCanvas(items, []).map((item) => item.index)).toEqual([
      1, 2, 0,
    ]);
    expect(
      canvasTitle([text("heading", 0, "Sub"), text("title", 0, " Report ")]),
    ).toBe("Report");
  });
});

describe("the canvas in the URL", () => {
  it("keeps every chart's box, the texts, pages and theme", () => {
    const widget = createAnalysisWidget("custom", {
      query: {
        values: [{ measure: "tons", kind: "column", axis: "left" }],
        by: "week",
      },
      chartType: "report",
    })!;
    const canvas = {
      pages: 3,
      theme: "ocean" as const,
      texts: [
        {
          frame: frame(0, 4, 4, 120, 7),
          text: "รายงาน ~ ;=|& 100%",
          style: "title" as const,
          align: "center" as const,
        },
      ],
    };
    const query = buildAnalysisQuery(
      [{ ...widget, frame: frame(1, 10, 12, 60, 30) }],
      new URLSearchParams("factory=H7"),
      canvas,
    );
    const params = new URLSearchParams(query.slice(1));
    const [parsed] = parseAnalysisWidgets(params.getAll("w"));

    expect(params.get("factory")).toBe("H7");
    expect(parsed.frame).toEqual(frame(1, 10, 12, 60, 30));
    expect(parsed.chartType).toBe("report");
    expect(parsed.query?.by).toBe("week");
    expect(parseAnalysisCanvas(searchParamsToRecord(params))).toEqual(canvas);
  });

  it("falls back to one plain page when the canvas is missing or broken", () => {
    expect(
      parseAnalysisCanvas({ pages: "x", theme: "neon", tx: "1-2~zz~a" }),
    ).toEqual({ pages: 1, theme: "forest", texts: [] });
  });
});

describe("the weeks of the current year", () => {
  it("names a week by its Monday-to-Sunday dates", () => {
    expect(formatWeekLabel("2025-W01", "en")).toBe("W1 · 30 Dec–5 Jan 2025");
    expect(formatWeekLabel("2025-W07", "th")).toBe("สัปดาห์ 7 · 10–16 ก.พ. 68");
  });

  it("starts a current-year chart on 1 January of the latest year", () => {
    expect(
      mergeWidgetFilter(
        { factoryCodes: ["H7"] },
        { currentYear: true },
        "2026-11-08",
      ),
    ).toEqual({ factoryCodes: ["H7"], fromDate: "2026-01-01" });
    // A later start on the page is kept.
    expect(
      mergeWidgetFilter(
        { fromDate: "2026-03-01" },
        { currentYear: true },
        "2026-11-08",
      ).fromDate,
    ).toBe("2026-03-01");
    expect(mergeWidgetFilter({}, { currentYear: true }, null)).toEqual({});
  });

  it("counts the latest months back from the latest data's month", () => {
    // Six months: November and the five before it.
    expect(
      mergeWidgetFilter({}, { lastMonths: 6 }, "2026-11-08").fromDate,
    ).toBe("2026-06-01");
    // Across a new year.
    expect(
      mergeWidgetFilter({}, { lastMonths: 3 }, "2026-02-14").fromDate,
    ).toBe("2025-12-01");
  });

  it("keeps the current year in the URL", () => {
    const widget = createAnalysisWidget("custom", {
      query: {
        values: [
          { measure: "tonsPerDay", kind: "column", axis: "left" },
          { measure: "days", kind: "line", axis: "right" },
        ],
        by: "week",
      },
      chartType: "report",
    })!;
    const [parsed] = parseAnalysisWidgets(
      new URLSearchParams(
        buildAnalysisQuery([
          {
            ...widget,
            settings: { ...widget.settings, filter: { currentYear: true } },
          },
        ]).slice(1),
      ).getAll("w"),
    );

    expect(parsed.settings.filter).toEqual({ currentYear: true });
    const [weekly] = parseAnalysisWidgets(
      new URLSearchParams(
        buildAnalysisQuery([
          {
            ...widget,
            settings: { ...widget.settings, filter: { lastMonths: 6 } },
          },
        ]).slice(1),
      ).getAll("w"),
    );

    expect(weekly.settings.filter).toEqual({ lastMonths: 6 });
    expect(parsed.query?.values.map((value) => value.measure)).toEqual([
      "tonsPerDay",
      "days",
    ]);
  });
});

describe("cards never cover each other", () => {
  const frame = (x: number, y: number, w: number, h: number, page = 0) => ({
    page,
    x,
    y,
    w,
    h,
  });
  const min = { w: 24, h: 16 };

  it("keeps a move that lands clear", () => {
    const moved = frame(70, 0, 40, 30);

    expect(nearestFreeFrame(moved, [frame(0, 0, 40, 30)])).toBe(moved);
  });

  it("slides a card dropped on another to the nearest clear spot", () => {
    const other = frame(0, 0, 40, 30);
    const placed = nearestFreeFrame(frame(30, 5, 40, 30), [other]);

    expect(placed).not.toBeNull();
    expect(crowds(placed!, other, 1)).toBe(false);
    // Just past the other card's right edge, at the same height.
    expect(placed).toEqual(frame(41, 5, 40, 30));
  });

  it("ignores cards on other pages", () => {
    const moved = frame(0, 0, 40, 30, 1);

    expect(nearestFreeFrame(moved, [frame(0, 0, 40, 30, 0)])).toBe(moved);
  });

  it("finds no spot on a full page", () => {
    expect(
      nearestFreeFrame(frame(0, 0, 40, 30), [frame(0, 0, 128, 72)]),
    ).toBeNull();
  });

  it("stops a pulled edge at the card next to it", () => {
    const start = frame(0, 0, 40, 30);
    const neighbour = frame(60, 0, 40, 30);

    expect(
      fitResize(start, frame(0, 0, 80, 30), "e", [neighbour], min),
    ).toEqual(frame(0, 0, 59, 30));
  });

  it("stops the bottom edge at a card below", () => {
    const start = frame(0, 0, 40, 30);

    expect(
      fitResize(start, frame(0, 0, 40, 60), "se", [frame(0, 40, 40, 30)], min),
    ).toEqual(frame(0, 0, 40, 39));
  });

  it("leaves a resize alone when nothing is in the way", () => {
    const pulled = frame(0, 0, 60, 40);

    expect(
      fitResize(
        frame(0, 0, 40, 30),
        pulled,
        "se",
        [frame(90, 50, 30, 20)],
        min,
      ),
    ).toBe(pulled);
  });
});
