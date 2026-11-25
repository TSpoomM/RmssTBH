"use client";

import type { AnalysisCanvasTheme } from "@/src/core/models/analysis";
import type {
  CanvasPageChart,
  CanvasPageEditor,
  CanvasPageText,
} from "@/src/components/pages/analysis/canvas/pageView";
import type { LanguageMode } from "@/src/lib/navigation";

import { Component } from "react";
import clsx from "clsx";
import { ArrowDown, ArrowUp, LayoutGrid, Trash2 } from "lucide-react";

import { CanvasPageView } from "@/src/components/pages/analysis/canvas/pageView";
import {
  CanvasIconTool,
  CanvasTool,
} from "@/src/components/pages/analysis/canvas/toolbar";
import { canvasPixels } from "@/src/core/domain/analysis/canvas";
import { getDictionary } from "@/src/i18n/dictionary";
import { Button } from "@/src/components/ui/button";

type CanvasPageSectionProps = {
  language: LanguageMode;
  page: number;
  pages: number;
  /** The page new elements go on (highlighted). */
  isCurrent: boolean;
  scale: number;
  theme: AnalysisCanvasTheme;
  isPending: boolean;
  /** The charts and texts on this page, as drawn now (mid-drag included). */
  charts: CanvasPageChart[];
  texts: CanvasPageText[];
  /** Whether this page's delete button waits for a second click. */
  isConfirmingRemove: boolean;
  editor: CanvasPageEditor;
  onSelectPage: (page: number) => void;
  /** A press anywhere on the page, before what is under it handles it. */
  onPressPage: (page: number) => void;
  onArrange: (page: number) => void;
  onMovePage: (page: number, to: number) => void;
  onRemovePage: (page: number) => void;
};

/**
 * One page of the canvas: its name (which makes it the current page), its
 * own buttons (lay it out, move it up or down, delete it), and the page
 * itself, scaled to the width there is.
 */
export class CanvasPageSection extends Component<CanvasPageSectionProps> {
  render() {
    const {
      language,
      page,
      pages,
      isCurrent,
      scale,
      theme,
      isPending,
      charts,
      texts,
      isConfirmingRemove,
      editor,
      onSelectPage,
      onPressPage,
      onArrange,
      onMovePage,
      onRemovePage,
    } = this.props;
    const t = getDictionary(language).analysis.canvas;

    return (
      <section
        aria-label={t.page(page + 1, pages)}
        className="flex flex-col gap-2"
        data-canvas-page={page}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Button.Native
            className={clsx(
              "rounded-full px-3 py-1 text-xs font-bold transition-colors",
              isCurrent
                ? "bg-accent text-accent-foreground"
                : "bg-surface-secondary text-muted hover:text-foreground",
            )}
            type="button"
            onClick={() => onSelectPage(page)}
          >
            {t.page(page + 1, pages)}
          </Button.Native>
          <div className="flex flex-wrap items-center gap-1">
            <CanvasTool
              disabled={!charts.length && !texts.length}
              icon={LayoutGrid}
              label={t.arrange}
              title={t.arrangeHint}
              onPress={() => onArrange(page)}
            />
            <CanvasIconTool
              disabled={page === 0}
              icon={ArrowUp}
              label={t.pageUp}
              onPress={() => onMovePage(page, page - 1)}
            />
            <CanvasIconTool
              disabled={page === pages - 1}
              icon={ArrowDown}
              label={t.pageDown}
              onPress={() => onMovePage(page, page + 1)}
            />
            {pages > 1 ? (
              <CanvasTool
                danger
                icon={Trash2}
                label={isConfirmingRemove ? t.removePageConfirm : t.removePage}
                title={t.removePageHint}
                onPress={() => onRemovePage(page)}
              />
            ) : null}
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
          onPointerDownCapture={() => onPressPage(page)}
        >
          <div
            className="origin-top-left"
            style={{ transform: `scale(${scale})` }}
          >
            <CanvasPageView
              charts={charts}
              editor={editor}
              emptyText={t.emptyPage}
              isPending={isPending}
              language={language}
              page={page}
              texts={texts}
              theme={theme}
            />
          </div>
        </div>
      </section>
    );
  }
}
