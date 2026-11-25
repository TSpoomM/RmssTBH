import type {
  AnalysisCanvasModel,
  AnalysisCanvasTheme,
  AnalysisFrame,
  AnalysisTextAlign,
  AnalysisTextBox,
  AnalysisTextStyle,
} from "@/src/core/models/analysis";

// The canvas of the analysis page: 16:9 pages (a PowerPoint slide, 1280 ×
// 720 pixels) on which charts and words are placed freely, in steps of 10
// pixels. Laying elements out, keeping them on the page, and the order they
// read in (for Excel) are here; drawing them is in components/pages/analysis/canvas.

/** One step of the canvas, in pixels of a page. */
export const canvasStep = 10;
/** A page, in steps. */
export const canvasPage = { width: 128, height: 72 } as const;
/** A page, in pixels. */
export const canvasPixels = {
  width: canvasPage.width * canvasStep,
  height: canvasPage.height * canvasStep,
} as const;

export const maxCanvasPages = 12;
export const maxCanvasTexts = 16;
export const maxCanvasTextLength = 400;
/** The most charts a page gets when they are laid out for you. */
export const chartsPerPage = 4;

export const canvasThemes: AnalysisCanvasTheme[] = ["forest", "clean", "ocean"];
export const canvasTextStyles: AnalysisTextStyle[] = [
  "title",
  "heading",
  "body",
  "note",
];
export const canvasTextAligns: AnalysisTextAlign[] = [
  "left",
  "center",
  "right",
];

export const defaultCanvas: AnalysisCanvasModel = {
  pages: 1,
  theme: "forest",
  texts: [],
};

// Room around the page's edge and between elements, in steps.
const margin = 4;
const gap = 2;

/** The smallest a chart and a text may be, in steps. */
export const minChartSize = { w: 24, h: 16 } as const;
export const minTextSize = { w: 8, h: 3 } as const;

// How tall each text style is when laid out, in steps.
const textHeights: Record<AnalysisTextStyle, number> = {
  title: 7,
  heading: 5,
  body: 6,
  note: 4,
};

/** A new chart's size: about half a page across, two-thirds down. */
export const newChartSize = { w: 62, h: 30 } as const;

const clamp = (value: number, low: number, high: number) =>
  Math.min(Math.max(value, low), high);

/** Keeps a box whole, on its page, and at least `min` big. */
export const clampFrame = (
  frame: AnalysisFrame,
  min: { w: number; h: number } = minChartSize,
): AnalysisFrame => {
  const w = clamp(Math.round(frame.w), min.w, canvasPage.width);
  const h = clamp(Math.round(frame.h), min.h, canvasPage.height);

  return {
    page: clamp(Math.round(frame.page), 0, maxCanvasPages - 1),
    x: clamp(Math.round(frame.x), 0, canvasPage.width - w),
    y: clamp(Math.round(frame.y), 0, canvasPage.height - h),
    w,
    h,
  };
};

/** `page-x-y-w-h`, as the URL carries it. */
export const serializeFrame = ({ page, x, y, w, h }: AnalysisFrame) =>
  [page, x, y, w, h].join("-");

export const parseFrame = (
  text: string | undefined,
  min: { w: number; h: number } = minChartSize,
): AnalysisFrame | undefined => {
  const parts = (text ?? "").split("-");

  if (parts.length !== 5 || parts.some((part) => !/^\d{1,3}$/.test(part))) {
    return undefined;
  }
  const [page, x, y, w, h] = parts.map(Number);

  return clampFrame({ page, x, y, w, h }, min);
};

/** Page by page, then top to bottom, then left to right. */
export const compareFrames = (a: AnalysisFrame, b: AnalysisFrame) =>
  a.page - b.page || a.y - b.y || a.x - b.x;

const overlaps = (a: AnalysisFrame, b: AnalysisFrame) =>
  a.page === b.page &&
  a.x < b.x + b.w &&
  b.x < a.x + a.w &&
  a.y < b.y + b.h &&
  b.y < a.y + a.h;

/** The least space, in steps, kept between two chart cards. */
export const cardSpace = 1;

/** Whether two boxes on one page come closer than `space` steps apart. */
export const crowds = (a: AnalysisFrame, b: AnalysisFrame, space = 0) =>
  a.page === b.page &&
  a.x < b.x + b.w + space &&
  b.x < a.x + a.w + space &&
  a.y < b.y + b.h + space &&
  b.y < a.y + a.h + space;

/**
 * Where a card moved to `frame` lands without covering another: `frame`
 * itself when it is clear of every other card on its page, else the clear
 * spot of the same size nearest to it, or null when the page has none.
 */
export const nearestFreeFrame = (
  frame: AnalysisFrame,
  others: AnalysisFrame[],
  space = cardSpace,
): AnalysisFrame | null => {
  const onPage = others.filter((other) => other.page === frame.page);
  const isClear = (candidate: AnalysisFrame) =>
    !onPage.some((other) => crowds(candidate, other, space));

  if (isClear(frame)) return frame;
  let best: AnalysisFrame | null = null;
  let bestDistance = Infinity;

  for (let y = 0; y + frame.h <= canvasPage.height; y += 1) {
    for (let x = 0; x + frame.w <= canvasPage.width; x += 1) {
      const distance = (x - frame.x) ** 2 + (y - frame.y) ** 2;

      if (distance < bestDistance) {
        const candidate = { ...frame, x, y };

        if (isClear(candidate)) {
          best = candidate;
          bestDistance = distance;
        }
      }
    }
  }

  return best;
};

/**
 * A card resized from `start` to `frame` by pulling the edges in `edges`
 * ("n", "e", "s", "w"): each pulled edge stops short of a card it would run
 * into, so a resize never covers another. Cards it already covered at the
 * start are left to it. Back to `start` if it cannot stay `min` big.
 */
export const fitResize = (
  start: AnalysisFrame,
  frame: AnalysisFrame,
  edges: string,
  others: AnalysisFrame[],
  min: { w: number; h: number },
  space = cardSpace,
): AnalysisFrame => {
  const blockers = others.filter(
    (other) => other.page === start.page && !crowds(start, other, space),
  );
  let fitted = frame;

  // Each round clears one card in the way; a handful of rounds settles it.
  for (let round = 0; round < blockers.length + 1; round += 1) {
    const hit = blockers.find((other) => crowds(fitted, other, space));

    if (!hit) return fitted;
    const current = fitted;
    const options: AnalysisFrame[] = [];

    if (edges.includes("e") && hit.x >= start.x + start.w) {
      options.push({ ...current, w: hit.x - space - current.x });
    }
    if (edges.includes("w") && hit.x + hit.w <= start.x) {
      const x = hit.x + hit.w + space;

      options.push({ ...current, x, w: current.x + current.w - x });
    }
    if (edges.includes("s") && hit.y >= start.y + start.h) {
      options.push({ ...current, h: hit.y - space - current.y });
    }
    if (edges.includes("n") && hit.y + hit.h <= start.y) {
      const y = hit.y + hit.h + space;

      options.push({ ...current, y, h: current.y + current.h - y });
    }
    const usable = options
      .filter((option) => option.w >= min.w && option.h >= min.h)
      .sort((a, b) => b.w * b.h - a.w * a.h);

    if (!usable.length) return start;
    fitted = usable[0];
  }

  return blockers.some((other) => crowds(fitted, other, space))
    ? start
    : fitted;
};

// The grid of columns and rows whose cells come closest to a chart's own
// shape (about 16:10) for `count` charts in `width` × `height` steps.
const bestGrid = (count: number, width: number, height: number) => {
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

// `count` equal parts of `length` steps from `start`, `gap` apart, in whole
// steps that add up exactly.
const split = (start: number, length: number, count: number) =>
  Array.from({ length: count }, (_, index) => {
    const from = Math.round((index * (length + gap)) / count);
    const to = Math.round(((index + 1) * (length + gap)) / count) - gap;

    return { at: start + from, size: to - from };
  });

/**
 * `count` charts in rows filling the box from `top` to `bottom` across the
 * page: as many columns as suit a chart's shape, a short last row widened
 * to fill its width.
 */
export const gridFrames = (
  page: number,
  count: number,
  top = margin,
  bottom = canvasPage.height - margin,
): AnalysisFrame[] => {
  if (count <= 0) return [];
  const width = canvasPage.width - margin * 2;
  const height = Math.max(bottom - top, minChartSize.h);
  const { rows } = bestGrid(count, width, height);
  // Rows as even as can be, the fuller first: 5 charts in 2 rows are 3, 2.
  const perRow = Array.from(
    { length: rows },
    (_, row) => Math.floor(count / rows) + (row < count % rows ? 1 : 0),
  );
  const rowBoxes = split(top, height, rows);

  return perRow.flatMap((cells, row) =>
    split(margin, width, cells).map(({ at, size }) =>
      clampFrame({
        page,
        x: at,
        y: rowBoxes[row].at,
        w: size,
        h: rowBoxes[row].size,
      }),
    ),
  );
};

// Texts across the page: titles, headings and paragraphs down from the
// top, notes up from the bottom. Returns their boxes (in the texts' order)
// and the room left between them.
const stackTexts = (page: number, texts: AnalysisTextBox[]) => {
  const frames = new Map<number, AnalysisFrame>();
  const rank: Record<AnalysisTextStyle, number> = {
    title: 0,
    heading: 1,
    body: 2,
    note: 3,
  };
  const order = texts
    .map((text, index) => ({ text, index }))
    .sort(
      (a, b) =>
        rank[a.text.style] - rank[b.text.style] ||
        a.text.frame.y - b.text.frame.y,
    );
  let top = margin;
  let bottom = canvasPage.height - margin;

  order
    .filter(({ text }) => text.style !== "note")
    .forEach(({ text, index }) => {
      const h = textHeights[text.style];

      frames.set(index, {
        page,
        x: margin,
        y: top,
        w: canvasPage.width - margin * 2,
        h,
      });
      top += h + gap;
    });
  order
    .filter(({ text }) => text.style === "note")
    .reverse()
    .forEach(({ index }) => {
      const h = textHeights.note;

      bottom -= h;
      frames.set(index, {
        page,
        x: margin,
        y: bottom,
        w: canvasPage.width - margin * 2,
        h,
      });
      bottom -= gap;
    });

  return { frames: texts.map((_, index) => frames.get(index)!), top, bottom };
};

/**
 * Lays one page out neatly: its texts stacked at the top (notes at the
 * bottom) and its charts, in reading order, in a grid filling the rest.
 * Elements on other pages are left where they are.
 */
export const arrangePage = (
  page: number,
  chartFrames: (AnalysisFrame | undefined)[],
  texts: AnalysisTextBox[],
): { chartFrames: (AnalysisFrame | undefined)[]; texts: AnalysisTextBox[] } => {
  const pageTexts = texts.filter((text) => text.frame.page === page);
  const stacked = stackTexts(page, pageTexts);
  const charts = chartFrames
    .map((frame, index) => ({ frame, index }))
    .filter(
      (item): item is { frame: AnalysisFrame; index: number } =>
        item.frame?.page === page,
    )
    .sort((a, b) => compareFrames(a.frame, b.frame));
  const grid = gridFrames(page, charts.length, stacked.top, stacked.bottom);
  const nextCharts = [...chartFrames];

  charts.forEach(({ index }, order) => {
    nextCharts[index] = grid[order];
  });
  let textIndex = 0;

  return {
    chartFrames: nextCharts,
    texts: texts.map((text) =>
      text.frame.page === page
        ? { ...text, frame: stacked.frames[textIndex++] }
        : text,
    ),
  };
};

/**
 * Every chart's box: its own where it has one; the rest laid out for it,
 * up to `chartsPerPage` a page. With nothing placed yet they start on the
 * first page, under its texts; otherwise on new pages after the last one
 * used, so a chart someone placed never moves.
 */
export const layoutCharts = (
  frames: (AnalysisFrame | undefined)[],
  texts: AnalysisTextBox[],
): AnalysisFrame[] => {
  const unplaced = frames
    .map((frame, index) => (frame ? null : index))
    .filter((index): index is number => index !== null);

  if (!unplaced.length) return frames as AnalysisFrame[];
  const placed = frames.filter((frame): frame is AnalysisFrame => !!frame);
  const result = [...frames];
  let page = placed.length
    ? Math.max(...placed.map((frame) => frame.page)) + 1
    : 0;

  for (let start = 0; start < unplaced.length; start += chartsPerPage) {
    const group = unplaced.slice(start, start + chartsPerPage);
    const onPage = clampPage(page);
    // Under the texts already on the page, if any.
    const textBottom = Math.max(
      margin - gap,
      ...texts
        .filter((text) => text.frame.page === onPage && text.style !== "note")
        .map((text) => text.frame.y + text.frame.h),
    );
    const grid = gridFrames(onPage, group.length, textBottom + gap);

    group.forEach((index, order) => {
      result[index] = grid[order];
    });
    page += 1;
  }

  return result as AnalysisFrame[];
};

const clampPage = (page: number) => Math.min(page, maxCanvasPages - 1);

/** How many pages the canvas shows: what it asks for, or what is used. */
export const countPages = (
  pages: number,
  frames: AnalysisFrame[],
  texts: AnalysisTextBox[],
) =>
  clamp(
    Math.max(
      pages,
      ...frames.map((frame) => frame.page + 1),
      ...texts.map((text) => text.frame.page + 1),
    ),
    1,
    maxCanvasPages,
  );

/**
 * A free place for a box of `size` on `page`, scanning from the top left;
 * where none is free, the middle of the page, a little down for each box
 * already there.
 */
export const freeFrame = (
  page: number,
  size: { w: number; h: number },
  taken: AnalysisFrame[],
): AnalysisFrame => {
  const onPage = taken.filter((frame) => frame.page === page);

  for (let y = margin; y + size.h <= canvasPage.height - margin; y += gap) {
    for (let x = margin; x + size.w <= canvasPage.width - margin; x += gap) {
      const frame = { page, x, y, ...size };

      if (!onPage.some((other) => overlaps(frame, other))) return frame;
    }
  }
  const offset = (onPage.length % 6) * 3;

  return clampFrame({
    page,
    x: (canvasPage.width - size.w) / 2 + offset,
    y: (canvasPage.height - size.h) / 2 + offset,
    ...size,
  });
};

/** A text's size when it is added. */
export const newTextSize = (style: AnalysisTextStyle) => ({
  w: style === "title" ? canvasPage.width - margin * 2 : 56,
  h: textHeights[style],
});

/** The pages after `page` move up one; elements on `page` go. */
export const shiftAfterRemovedPage = (
  frame: AnalysisFrame,
  page: number,
): AnalysisFrame | null =>
  frame.page === page
    ? null
    : frame.page > page
      ? { ...frame, page: frame.page - 1 }
      : frame;

/** Swaps two pages' elements. */
export const swapPages = (frame: AnalysisFrame, a: number, b: number) =>
  frame.page === a
    ? { ...frame, page: b }
    : frame.page === b
      ? { ...frame, page: a }
      : frame;

/**
 * Widgets with their boxes on the canvas (laid out where they have none),
 * in the order a reader takes them in: page by page, top to bottom, left
 * to right. Excel lists the charts in this order.
 */
export const orderByCanvas = <T extends { widget: { frame?: AnalysisFrame } }>(
  items: T[],
  texts: AnalysisTextBox[],
): T[] => {
  const frames = layoutCharts(
    items.map((item) => item.widget.frame),
    texts,
  );

  return items
    .map((item, index) => ({
      ...item,
      widget: { ...item.widget, frame: frames[index] },
    }))
    .sort((a, b) => compareFrames(a.widget.frame, b.widget.frame));
};

/** The canvas's first title, if it has one. */
export const canvasTitle = (texts: AnalysisTextBox[]) =>
  [...texts]
    .filter((text) => text.style === "title" && text.text.trim())
    .sort((a, b) => compareFrames(a.frame, b.frame))[0]
    ?.text.trim();
