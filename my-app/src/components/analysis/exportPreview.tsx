"use client";

import type {
  AnalysisCanvasModel,
  AnalysisWidgetModel,
  AnalysisWidgetView,
} from "@/src/core/models/analysis";
import type { LanguageMode } from "@/src/lib/navigation";

import { Component } from "react";
import { Modal } from "@heroui/react";
import {
  FileSpreadsheet,
  ImageDown,
  Presentation,
  X,
  type LucideIcon,
} from "lucide-react";

import { AnalysisCanvasEditor } from "@/src/components/analysis/canvas/editor";
import { Button } from "@/src/components/ui/button";
import { SegmentedControl } from "@/src/components/ui/segmented";
import { getDictionary } from "@/src/i18n/dictionary";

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

/**
 * Before an export: the charts on 16:9 pages as they will come out, to
 * move, resize, title and lay out first; then exported as images, a PDF or
 * Excel (charts in the order and at the sizes they have here). The layout
 * is kept with the page, so the next export starts from it.
 */
export class AnalysisExportPreview extends Component<AnalysisExportPreviewProps> {
  // Excel downloads here; images and the PDF open in a tab of their own,
  // which draws the pages and saves or prints them.
  private handleExport = () => {
    const { currentSearch, kind, onClose } = this.props;
    const href = exportHref(kind, currentSearch);

    if (kind === "excel") {
      const link = document.createElement("a");

      link.href = href;
      link.download = "";
      link.click();
    } else {
      window.open(href, "_blank", "noopener");
    }
    onClose();
  };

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

    return (
      <Modal.Backdrop isOpen onOpenChange={(open) => !open && onClose()}>
        <Modal.Container placement="center" scroll="inside" size="cover">
          <Modal.Dialog className="p-0">
            <div className="flex min-h-0 flex-1 flex-col">
              <div className="flex shrink-0 justify-center border-b border-separator/70 px-4 py-3 sm:px-6">
                <div className="flex w-full max-w-[1280px] flex-wrap items-center justify-between gap-3">
                  <div className="min-w-0">
                    <Modal.Heading className="text-lg font-bold text-foreground">
                      {t.title}
                    </Modal.Heading>
                    <p className="text-xs text-muted">{t.hint}</p>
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
                      onChange={onKindChange}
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
                <AnalysisCanvasEditor
                  canvas={canvas}
                  isPending={isPending}
                  items={items}
                  language={language}
                  onLayout={onLayout}
                />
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
                      isDisabled={isPending}
                      startContent={<ExportIcon size={17} />}
                      variant="primary"
                      onPress={this.handleExport}
                    >
                      {t.kinds[kind].action}
                    </Button>
                  </div>
                </div>
              </div>
            </div>
          </Modal.Dialog>
        </Modal.Container>
      </Modal.Backdrop>
    );
  }
}
