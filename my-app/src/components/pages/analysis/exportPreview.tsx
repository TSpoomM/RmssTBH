"use client";

import type {
  AnalysisCanvasModel,
  AnalysisWidgetModel,
  AnalysisWidgetView,
} from "@/src/core/models/analysis";
import type { LanguageMode } from "@/src/lib/navigation";

import { Component, createRef } from "react";
import { createPortal } from "react-dom";
import {
  FileSpreadsheet,
  ImageDown,
  LoaderCircle,
  Presentation,
  X,
  type LucideIcon,
} from "lucide-react";

import { AnalysisCanvasEditor } from "@/src/components/pages/analysis/canvas/editor";
import { AnalysisSheetEditor } from "@/src/components/pages/analysis/sheetEditor";
import {
  SlideStack,
  imageScale,
  slideHeight,
  slideStyles,
  slideWidth,
} from "@/src/components/pages/slides/slideDeck";
import { Button } from "@/src/components/ui/button";
import { SegmentedControl } from "@/src/components/ui/segmented";
import { canvasTitle } from "@/src/core/domain/analysis/canvas";
import { getDictionary } from "@/src/i18n/dictionary";
import {
  safeFileName,
  saveBlob,
  slidesToImages,
  slidesToPdf,
} from "@/src/lib/export/slideFiles";
import { Modal } from "@/src/components/ui/modal";

/** What the page is exported as. */
export type AnalysisExportKind = "image" | "pdf" | "excel";

export const analysisExportKinds: AnalysisExportKind[] = [
  "image",
  "pdf",
  "excel",
];

export const exportKindIcons: Record<AnalysisExportKind, LucideIcon> = {
  image: ImageDown,
  pdf: Presentation,
  excel: FileSpreadsheet,
};

/** Where an export of the page's query (filter, charts, layout) is made. */
export const exportHref = (kind: AnalysisExportKind, search: string) => {
  const query = search ? `${search}&` : "";

  return kind === "excel"
    ? `/api/analysis/export${search ? `?${search}` : ""}`
    : `/slides?${query}layout=canvas&${kind === "pdf" ? "print=1" : "images=1"}`;
};

type AnalysisExportPreviewProps = {
  kind: AnalysisExportKind;
  items: AnalysisWidgetView[];
  canvas: AnalysisCanvasModel;
  currentSearch: string;
  isPending: boolean;
  language: LanguageMode;
  onKindChange: (kind: AnalysisExportKind) => void;
  onClose: () => void;
  onLayout: (
    widgets: AnalysisWidgetModel[],
    canvas: AnalysisCanvasModel,
  ) => void;
};

type AnalysisExportPreviewState = {
  /**
   * While images or a PDF are made: "" as the pages draw, then the page
   * being saved ("3 / 9"); null otherwise.
   */
  progress: string | null;
};

// How long the pages take to draw (charts animate, maps load tiles) before
// they are saved, in ms.
const drawDelay = 1800;

/**
 * Before an export: the charts on 16:9 pages as they will come out, to
 * move, resize, title and lay out first, then exported as images or a PDF;
 * for Excel, the sheet with each table and chart to place. The layout is
 * kept with the page, so the next export starts from it.
 */
export class AnalysisExportPreview extends Component<
  AnalysisExportPreviewProps,
  AnalysisExportPreviewState
> {
  state: AnalysisExportPreviewState = { progress: null };

  private isMounted = false;
  private stackRef = createRef<HTMLDivElement>();

  componentDidMount() {
    this.isMounted = true;
  }

  componentWillUnmount() {
    this.isMounted = false;
  }

  // Everything downloads from here, and the preview stays open. Excel comes
  // from the server; images and the PDF are made in the browser from the
  // pages drawn off screen, at their export size, exactly as laid out.
  private handleExport = async () => {
    const { canvas, currentSearch, kind, language } = this.props;

    if (kind === "excel") {
      const link = document.createElement("a");

      link.href = exportHref(kind, currentSearch);
      link.download = "";
      link.click();

      return;
    }
    if (this.state.progress !== null) return;
    this.setState({ progress: "" });

    try {
      await new Promise((resolve) => window.setTimeout(resolve, drawDelay));
      const slides = [
        ...(this.stackRef.current?.querySelectorAll<HTMLElement>(".slide") ??
          []),
      ];

      if (!this.isMounted || !slides.length) return;
      const options = {
        width: slideWidth,
        height: slideHeight,
        pixelRatio: imageScale,
        onProgress: (progress: string) =>
          this.isMounted && this.setState({ progress }),
      };
      const base = safeFileName(
        canvasTitle(canvas.texts) ??
          getDictionary(language).exports.slides.analysisTitle,
      );

      if (kind === "pdf") {
        const file = await slidesToPdf(slides, options);

        if (file) saveBlob(file, `${base}-16x9.pdf`);
      } else {
        const result = await slidesToImages(slides, options);

        if (result) saveBlob(result.file, `${base}-16x9.${result.extension}`);
      }
    } finally {
      if (this.isMounted) this.setState({ progress: null });
    }
  };

  // The pages at their export size, out of sight, in the light theme the
  // files are always in. Only there while a file is being made.
  private renderOffscreen() {
    const { canvas, items, language } = this.props;

    if (this.state.progress === null) return null;

    return createPortal(
      <div
        aria-hidden
        inert
        className="light pointer-events-none fixed top-0 bg-white text-[#172a22]"
        data-theme="light"
        style={{ left: -100_000, width: slideWidth }}
      >
        <style>{slideStyles}</style>
        <div ref={this.stackRef}>
          <SlideStack
            board={false}
            canvas={canvas}
            filterText=""
            generatedAt=""
            items={items}
            language={language}
            name=""
          />
        </div>
      </div>,
      document.body,
    );
  }

  render() {
    const {
      canvas,
      isPending,
      items,
      kind,
      language,
      onClose,
      onKindChange,
      onLayout,
    } = this.props;
    const t = getDictionary(language).analysis.exportPreview;
    const ExportIcon = exportKindIcons[kind];
    const { progress } = this.state;
    const isWorking = progress !== null;

    return (
      <Modal.Backdrop isOpen onOpenChange={(open) => !open && onClose()}>
        <Modal.Container placement="center" scroll="inside" size="cover">
          <Modal.Dialog className="p-0">
            <div className="flex min-h-0 flex-1 flex-col">
              <div className="flex shrink-0 justify-center border-b border-separator/70 px-4 py-3 sm:px-6">
                <div className="flex w-full max-w-[1280px] flex-wrap items-center justify-between gap-3">
                  <div className="min-w-0">
                    <Modal.Heading className="text-lg font-bold text-foreground">
                      {kind === "excel" ? t.sheet.title : t.title}
                    </Modal.Heading>
                    {kind === "excel" ? null : (
                      <p className="text-xs text-muted">{t.hint}</p>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <SegmentedControl
                      aria-label={t.format}
                      options={analysisExportKinds.map((option) => ({
                        id: option,
                        label: t.kinds[option].label,
                        icon: exportKindIcons[option],
                      }))}
                      value={kind}
                      // Not while a file is being made: it is of this kind.
                      onChange={(next) => !isWorking && onKindChange(next)}
                    />
                    <Button
                      isIconOnly
                      aria-label={t.close}
                      borderRadius="lg"
                      size="sm"
                      variant="ghost"
                      onPress={onClose}
                    >
                      <X size={18} />
                    </Button>
                  </div>
                </div>
              </div>
              <div className="min-h-0 flex-1 overflow-y-auto bg-surface-secondary/50 px-4 py-4 sm:px-6">
                {/* Excel is laid out on its sheet; images and PDFs on pages. */}
                {kind === "excel" ? (
                  <AnalysisSheetEditor
                    canvas={canvas}
                    isPending={isPending}
                    items={items}
                    language={language}
                    onLayout={onLayout}
                  />
                ) : (
                  <AnalysisCanvasEditor
                    canvas={canvas}
                    isPending={isPending}
                    items={items}
                    language={language}
                    onLayout={onLayout}
                  />
                )}
              </div>
              <div className="flex shrink-0 justify-center border-t border-separator/70 px-4 py-3 sm:px-6">
                <div className="flex w-full max-w-[1280px] flex-wrap items-center justify-between gap-3">
                  <p className="text-xs text-muted">{t.kinds[kind].hint}</p>
                  <div className="flex gap-2">
                    <Button
                      borderRadius="lg"
                      variant="outline"
                      onPress={onClose}
                    >
                      {t.cancel}
                    </Button>
                    <Button
                      borderRadius="lg"
                      className="font-bold"
                      isDisabled={isPending || isWorking}
                      startContent={
                        isWorking ? (
                          <LoaderCircle className="animate-spin" size={17} />
                        ) : (
                          <ExportIcon size={17} />
                        )
                      }
                      variant="primary"
                      onPress={this.handleExport}
                    >
                      {isWorking
                        ? progress
                          ? t.saving(progress)
                          : t.drawing
                        : t.kinds[kind].action}
                    </Button>
                  </div>
                </div>
              </div>
            </div>
          </Modal.Dialog>
        </Modal.Container>
        {this.renderOffscreen()}
      </Modal.Backdrop>
    );
  }
}
