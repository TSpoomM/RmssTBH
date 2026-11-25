"use client";

import type {
  AnalysisCanvasModel,
  AnalysisDataset,
  AnalysisMetricModel,
  AnalysisSheetBox,
  AnalysisWidgetModel,
  AnalysisWidgetView,
} from "@/src/core/models/analysis";
import type { LanguageMode } from "@/src/lib/navigation";

import {
  Component,
  PureComponent,
  type PointerEvent as ReactPointerEvent,
} from "react";
import clsx from "clsx";
import { LayoutList } from "lucide-react";

import { AnalysisChartView } from "@/src/components/pages/analysis/chartView";
import { getWidgetTitle } from "@/src/components/pages/analysis/metricPresentation";
import { Button } from "@/src/components/ui/button";
import { canvasTitle } from "@/src/core/domain/analysis/canvas";
import { resolveWidgetMetric } from "@/src/core/domain/analysis/widgets";
import { getDictionary } from "@/src/i18n/dictionary";
import {
  clampSheetCell,
  clampSheetChart,
  columnPixels,
  layoutSheet,
  placeOf,
  rowPixels,
  sheetBoxesOverlap,
  sheetColumnWidths,
  sheetLeft,
  tableBox,
  type SheetBlock,
} from "@/src/lib/export/sheetLayout";

type AnalysisSheetEditorProps = {
  items: AnalysisWidgetView[];
  canvas: AnalysisCanvasModel;
  language: LanguageMode;
  isPending: boolean;
  onLayout: (
    widgets: AnalysisWidgetModel[],
    canvas: AnalysisCanvasModel,
  ) => void;
};

type DragTarget = { index: number; part: "table" | "chart" };

type DragState = DragTarget & {
  mode: "move" | "resize";
  startX: number;
  startY: number;
  start: AnalysisSheetBox;
  box: AnalysisSheetBox;
  /** Column widths as the drag began, so the grid holds still under it. */
  widths: number[];
  moved: boolean;
  /** Whether it may land here: clear of every other box. */
  isClear: boolean;
};

type AnalysisSheetEditorState = {
  drag: DragState | null;
};

// The column letters across the top and the row numbers down the side.
const headerHeight = 22;
const gutterWidth = 40;

const columnLetter = (column: number) => {
  let letter = "";

  for (let rest = column; rest > 0; rest = Math.floor((rest - 1) / 26)) {
    letter = String.fromCharCode(65 + ((rest - 1) % 26)) + letter;
  }

  return letter;
};

// Each column's left edge in pixels, from column 1, and the edge after the
// last.
const columnEdges = (widths: number[]) => {
  const edges = [0];

  widths.forEach((width) =>
    edges.push(edges[edges.length - 1] + columnPixels(width)),
  );

  return edges;
};

// The edge in `edges` (index = column - 1) nearest `x`, from `from` on.
const nearestEdge = (edges: number[], x: number, from: number) => {
  let best = from;

  for (let index = from; index < edges.length; index += 1) {
    if (Math.abs(edges[index] - x) < Math.abs(edges[best] - x)) best = index;
  }

  return best;
};

type SheetChartProps = {
  widget: AnalysisWidgetModel;
  metric: AnalysisMetricModel;
  dataset: AnalysisDataset;
  width: number;
  height: number;
  language: LanguageMode;
};

// A chart on the sheet, drawn again only when it or its size changes, not
// while other boxes move.
class SheetChart extends PureComponent<SheetChartProps> {
  render() {
    const { dataset, height, language, metric, widget, width } = this.props;
    const isPie = widget.chartType === "pie" || widget.chartType === "donut";

    return (
      <div
        key={`${width}x${height}`}
        className="pointer-events-none flex h-full flex-col gap-1 px-2 pt-1.5 pb-1"
      >
        <p className="truncate text-center text-[0.6667rem] font-bold text-[#404040]">
          {getWidgetTitle(widget, metric, language)}
        </p>
        <div className="min-h-0 flex-1">
          <AnalysisChartView
            compact
            dataset={dataset}
            height={Math.max(height - 34 - (isPie ? 10 : 0), 60)}
            language={language}
            metric={metric}
            widget={widget}
          />
        </div>
      </div>
    );
  }
}

/**
 * The Excel sheet as it will come out: the title at the top, then each
 * chart's table and chart as boxes of cells, to drag anywhere (charts also
 * resize from their corner). Where they are is kept with the page, and the
 * export writes them there.
 */
export class AnalysisSheetEditor extends Component<
  AnalysisSheetEditorProps,
  AnalysisSheetEditorState
> {
  state: AnalysisSheetEditorState = { drag: null };

  componentWillUnmount() {
    this.stopListening();
  }

  private getBlocks() {
    const { canvas, items, language } = this.props;

    return layoutSheet(items, canvas.texts, language);
  }

  private stopListening() {
    window.removeEventListener("pointermove", this.handlePointerMove);
    window.removeEventListener("pointerup", this.handlePointerUp);
    window.removeEventListener("pointercancel", this.handlePointerCancel);
  }

  private startDrag(
    event: ReactPointerEvent,
    target: DragTarget,
    mode: DragState["mode"],
    blocks: SheetBlock[],
    widths: number[],
  ) {
    if (event.button !== 0 || this.props.isPending) return;
    const block = blocks.find((item) => item.index === target.index);
    const start = target.part === "table" ? block?.table : block?.chart;

    if (!start) return;
    event.preventDefault();
    event.stopPropagation();
    this.setState({
      drag: {
        ...target,
        mode,
        startX: event.clientX,
        startY: event.clientY,
        start,
        box: start,
        widths,
        moved: false,
        isClear: true,
      },
    });
    window.addEventListener("pointermove", this.handlePointerMove);
    window.addEventListener("pointerup", this.handlePointerUp);
    window.addEventListener("pointercancel", this.handlePointerCancel);
  }

  // The box under the pointer, snapped to the cells, and whether it is
  // clear of the others.
  private handlePointerMove = (event: PointerEvent) => {
    const { drag } = this.state;

    if (!drag) return;
    const dx = event.clientX - drag.startX;
    const dy = event.clientY - drag.startY;
    const rows = Math.round(dy / rowPixels);
    const edges = columnEdges(drag.widths);
    const { start } = drag;
    const blocks = this.getBlocks();
    const block = blocks.find((item) => item.index === drag.index)!;
    let box: AnalysisSheetBox;

    if (drag.mode === "resize") {
      const right = nearestEdge(
        edges,
        edges[start.col + start.w - 1] + dx,
        start.col,
      );

      box = clampSheetChart({
        ...start,
        w: right - start.col + 1,
        h: start.h + rows,
      });
    } else {
      const cell = clampSheetCell({
        col: nearestEdge(edges, edges[start.col - 1] + dx, sheetLeft - 1) + 1,
        row: start.row + rows,
      });

      box =
        drag.part === "table"
          ? tableBox(cell, block.shape)
          : clampSheetChart({ ...start, ...cell });
    }
    const others = blocks.flatMap((item) =>
      [
        item.index === drag.index && drag.part === "table" ? null : item.table,
        item.index === drag.index && drag.part === "chart" ? null : item.chart,
      ].filter((other): other is AnalysisSheetBox => other !== null),
    );
    const isClear = !others.some((other) => sheetBoxesOverlap(box, other));

    this.setState({
      drag: {
        ...drag,
        box,
        isClear,
        moved: drag.moved || Math.abs(dx) > 3 || Math.abs(dy) > 3,
      },
    });
  };

  // Lands where it is when clear; otherwise it goes back.
  private handlePointerUp = () => {
    const { drag } = this.state;

    this.stopListening();
    this.setState({ drag: null });
    if (!drag?.moved || !drag.isClear) return;
    const { canvas, items, onLayout } = this.props;
    const blocks = this.getBlocks().map((block) =>
      block.index !== drag.index
        ? block
        : drag.part === "table"
          ? { ...block, table: drag.box }
          : { ...block, chart: drag.box },
    );

    // Every box is kept where it is now, so none moves when one does.
    onLayout(
      items.map((item, index) => ({
        ...item.widget,
        sheet: placeOf(blocks.find((block) => block.index === index)!),
      })),
      canvas,
    );
  };

  private handlePointerCancel = () => {
    this.stopListening();
    this.setState({ drag: null });
  };

  // Everything back one under another, each chart beside its table.
  private handleArrange = () => {
    const { canvas, items, onLayout } = this.props;

    onLayout(
      items.map(({ widget }) => {
        const { sheet: _sheet, ...rest } = widget;

        return rest;
      }),
      canvas,
    );
  };

  private renderTable(
    block: SheetBlock,
    box: AnalysisSheetBox,
    edges: number[],
  ) {
    const { items, language } = this.props;
    const { widget } = items[block.index];
    const metric = resolveWidgetMetric(widget);
    const { shape } = block;
    // The lines under the title, less the blank (or "no data") one.
    const notes = shape.lines - 2;
    const cellWidth = (offset: number) =>
      edges[box.col + offset] - edges[box.col + offset - 1];
    const rows = Array.from({ length: shape.rows }, (_, index) => index);

    return (
      <div className="pointer-events-none text-[0.6111rem] leading-[1.1111rem] text-[#404040]">
        <p className="truncate text-[0.7222rem] font-bold text-[#153C2C]">
          {metric ? getWidgetTitle(widget, metric, language) : ""}
        </p>
        {Array.from({ length: Math.max(notes, 0) }, (_, index) => (
          <div key={index} className="flex h-5 items-center">
            <span className="h-1.5 w-2/3 rounded-full bg-[#6B6B6B]/20" />
          </div>
        ))}
        {shape.columns ? (
          <>
            <div className="h-5" />
            <div className="flex h-5 bg-[#126B45]">
              {Array.from({ length: shape.columns }, (_, column) => (
                <span
                  key={column}
                  className="shrink-0 border-r border-white/20"
                  style={{ width: cellWidth(column) }}
                />
              ))}
            </div>
            {rows.map((row) => (
              <div
                key={row}
                className={clsx(
                  "flex h-5 border-b border-[#C5D7CA]",
                  row % 2 === 1 && "bg-[#F1F8F3]",
                )}
              >
                {Array.from({ length: shape.columns }, (_, column) => (
                  <span
                    key={column}
                    className="shrink-0 truncate px-1"
                    style={{ width: cellWidth(column) }}
                  >
                    {column === shape.nameColumn ? shape.names[row] : ""}
                  </span>
                ))}
              </div>
            ))}
          </>
        ) : (
          <p className="h-5 truncate text-[0.5556rem] text-[#6B6B6B] italic">
            {getDictionary(language).analysis.chartView.noData}
          </p>
        )}
      </div>
    );
  }

  private renderBox(
    block: SheetBlock,
    part: DragTarget["part"],
    box: AnalysisSheetBox,
    edges: number[],
    blocks: SheetBlock[],
    widths: number[],
  ) {
    const { drag } = this.state;
    const { isPending, items, language } = this.props;
    const t = getDictionary(language).analysis.exportPreview.sheet;
    const isDragged =
      drag?.index === block.index && drag.part === part && drag.moved;
    const left = edges[box.col - 1];
    const width = edges[box.col - 1 + box.w] - left;
    const height = box.h * rowPixels;
    const { widget, dataset } = items[block.index];
    const metric = resolveWidgetMetric(widget);

    return (
      <div
        key={`${block.index}-${part}`}
        className={clsx(
          "group absolute select-none",
          isPending ? "cursor-progress" : "cursor-grab active:cursor-grabbing",
          part === "chart" &&
            "rounded-sm border border-[#D9D9D9] bg-white shadow-sm",
          isDragged
            ? clsx(
                "z-20 opacity-90 outline-2 outline-offset-1",
                drag?.isClear ? "outline-primary" : "outline-danger",
              )
            : "z-10 outline-1 outline-transparent hover:outline-primary/60",
        )}
        style={{
          left: gutterWidth + left,
          top: headerHeight + (box.row - 1) * rowPixels,
          width,
          height,
          outlineStyle: "solid",
        }}
        title={isDragged && !drag?.isClear ? t.blocked : undefined}
        onPointerDown={(event) =>
          this.startDrag(
            event,
            { index: block.index, part },
            "move",
            blocks,
            widths,
          )
        }
      >
        {part === "table" ? (
          this.renderTable(block, box, edges)
        ) : metric && dataset ? (
          <SheetChart
            dataset={dataset}
            height={height}
            language={language}
            metric={metric}
            widget={widget}
            width={width}
          />
        ) : (
          <p className="grid h-full place-items-center text-xs text-[#6B6B6B]">
            {t.loading}
          </p>
        )}
        {part === "chart" ? (
          <span
            aria-label={t.resize}
            className="absolute -right-1.5 -bottom-1.5 size-3.5 cursor-nwse-resize rounded-sm border-2 border-white bg-primary opacity-0 shadow transition-opacity group-hover:opacity-100"
            role="presentation"
            title={t.resize}
            onPointerDown={(event) =>
              this.startDrag(
                event,
                { index: block.index, part },
                "resize",
                blocks,
                widths,
              )
            }
          />
        ) : null}
      </div>
    );
  }

  render() {
    const { canvas, isPending, items, language } = this.props;
    const { drag } = this.state;
    const dictionary = getDictionary(language);
    const t = dictionary.analysis.exportPreview.sheet;
    const excel = dictionary.pages.reports.excel;
    const blocks = this.getBlocks();
    // The box being dragged, where it is now.
    const shown = blocks.map((block) =>
      drag?.moved && drag.index === block.index
        ? drag.part === "table"
          ? { ...block, table: drag.box }
          : { ...block, chart: drag.box }
        : block,
    );
    const boxes = shown.flatMap((block) =>
      block.chart ? [block.table, block.chart] : [block.table],
    );
    const columnCount = Math.max(
      26,
      ...boxes.map((box) => box.col + box.w + 6),
    );
    const rowCount = Math.max(40, ...boxes.map((box) => box.row + box.h + 12));
    const widths = drag?.widths ?? sheetColumnWidths(shown, columnCount);
    const edges = columnEdges(
      widths.length >= columnCount
        ? widths
        : [
            ...widths,
            ...sheetColumnWidths([], columnCount).slice(widths.length),
          ],
    );
    const gridWidth = edges[edges.length - 1];

    return (
      <div className="mx-auto flex w-full max-w-[71.1111rem] flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs text-muted">{t.hint}</p>
          <Button
            borderRadius="lg"
            isDisabled={isPending || !items.some((item) => item.widget.sheet)}
            size="sm"
            startContent={<LayoutList size={15} />}
            title={t.arrangeHint}
            variant="outline"
            onPress={this.handleArrange}
          >
            {t.arrange}
          </Button>
        </div>
        <div className="max-h-[68vh] overflow-auto rounded-xl border border-separator bg-white shadow-sm">
          <div
            className="relative"
            style={{
              width: gutterWidth + gridWidth,
              height: headerHeight + rowCount * rowPixels,
            }}
          >
            {/* Column letters and the gridlines under them. */}
            {edges.slice(0, -1).map((edge, index) => (
              <div
                key={index}
                className="absolute top-0 bottom-0 border-r border-[#E6E6E6]"
                style={{
                  left: gutterWidth + edge,
                  width: edges[index + 1] - edge,
                }}
              >
                <div
                  className="sticky top-0 grid border-b border-[#D4D4D4] bg-[#F3F3F3] text-[0.5556rem] text-[#666] place-items-center"
                  style={{ height: headerHeight }}
                >
                  {columnLetter(index + 1)}
                </div>
              </div>
            ))}
            <div
              className="pointer-events-none absolute right-0 bottom-0"
              style={{
                left: gutterWidth,
                top: headerHeight,
                backgroundImage: `repeating-linear-gradient(to bottom, transparent 0 ${rowPixels - 1}px, #EDEDED ${rowPixels - 1}px ${rowPixels}px)`,
              }}
            />
            {/* Row numbers. */}
            <div
              className="sticky left-0 z-30 border-r border-[#D4D4D4] bg-[#F3F3F3] text-[0.5556rem] text-[#666]"
              style={{
                width: gutterWidth,
                height: headerHeight + rowCount * rowPixels,
              }}
            >
              <div style={{ height: headerHeight }} />
              {Array.from({ length: rowCount }, (_, index) => (
                <div
                  key={index}
                  className="grid place-items-center"
                  style={{ height: rowPixels }}
                >
                  {index + 1}
                </div>
              ))}
            </div>
            {/* The title and the filter, as the export writes them. */}
            <div
              className="pointer-events-none absolute leading-[1.1111rem] whitespace-nowrap"
              style={{ left: gutterWidth + 4, top: headerHeight }}
            >
              <p className="h-5 text-[0.8889rem] font-bold text-[#153C2C]">
                {canvasTitle(canvas.texts) || excel.analysis.title}
              </p>
              <p className="h-5 text-[0.6111rem] text-[#6B6B6B] italic">
                {excel.filter("…")}
              </p>
              <p className="h-5 text-[0.6111rem] text-[#6B6B6B] italic">
                {excel.generatedAt("…")}
              </p>
            </div>
            {shown.map((block) => (
              <div key={block.index}>
                {this.renderBox(
                  block,
                  "table",
                  block.table,
                  edges,
                  blocks,
                  widths,
                )}
                {block.chart
                  ? this.renderBox(
                      block,
                      "chart",
                      block.chart,
                      edges,
                      blocks,
                      widths,
                    )
                  : null}
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }
}
