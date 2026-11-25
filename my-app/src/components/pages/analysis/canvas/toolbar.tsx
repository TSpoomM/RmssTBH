"use client";

import type {
  AnalysisCanvasModel,
  AnalysisCanvasTheme,
  AnalysisTextAlign,
  AnalysisTextBox,
  AnalysisTextStyle,
} from "@/src/core/models/analysis";
import type { CanvasSelection } from "@/src/components/pages/analysis/canvas/pageView";
import type { LanguageMode } from "@/src/lib/navigation";

import { Component, type ReactNode } from "react";
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  BringToFront,
  ChartColumn,
  ChevronDown,
  ChevronUp,
  Copy,
  Heading1,
  Heading2,
  LayoutGrid,
  MessageSquareText,
  PencilLine,
  Pilcrow,
  Settings2,
  Trash2,
  X,
  type LucideIcon,
} from "lucide-react";

import { canvasThemeLooks } from "@/src/components/pages/analysis/canvas/pageView";
import { Button } from "@/src/components/ui/button";
import { SegmentedControl } from "@/src/components/ui/segmented";
import { Select } from "@/src/components/ui/select";
import { canvasThemes } from "@/src/core/domain/analysis/canvas";
import { getDictionary } from "@/src/i18n/dictionary";

const textStyleIcons: Record<AnalysisTextStyle, LucideIcon> = {
  title: Heading1,
  heading: Heading2,
  body: Pilcrow,
  note: MessageSquareText,
};

const alignIcons: Record<AnalysisTextAlign, LucideIcon> = {
  left: AlignLeft,
  center: AlignCenter,
  right: AlignRight,
};

const textStyles = Object.keys(textStyleIcons) as AnalysisTextStyle[];

type ToolProps = {
  label: string;
  icon: LucideIcon;
  onPress: () => void;
  disabled?: boolean;
  title?: string;
  danger?: boolean;
};

/** A toolbar button, the app's own (small, outlined, icon first). */
export class CanvasTool extends Component<ToolProps> {
  render() {
    const { label, icon: Icon, onPress, disabled, title, danger } = this.props;

    return (
      <Button
        aria-label={title ?? label}
        borderRadius="lg"
        className="h-9 gap-1.5 px-3 text-sm font-semibold"
        isDisabled={disabled}
        size="sm"
        startContent={<Icon size={15} strokeWidth={2.2} />}
        variant={danger ? "danger-soft" : "outline"}
        onPress={onPress}
      >
        {label}
      </Button>
    );
  }
}

type IconToolProps = {
  label: string;
  icon: LucideIcon;
  onPress: () => void;
  disabled?: boolean;
};

/** An icon-only toolbar button with its label as the tooltip. */
export class CanvasIconTool extends Component<IconToolProps> {
  render() {
    const { label, icon: Icon, onPress, disabled = false } = this.props;

    return (
      <Button
        isIconOnly
        aria-label={label}
        borderRadius="lg"
        className="size-9 min-w-9"
        isDisabled={disabled}
        size="sm"
        variant="ghost"
        onPress={onPress}
      >
        <Icon size={16} />
      </Button>
    );
  }
}

/** A labelled group of controls; the label stays above them. */
const ToolGroup = ({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) => (
  <div className="flex min-w-0 flex-col items-center gap-1.5">
    <span className="text-[0.6111rem] font-bold tracking-wide text-muted uppercase">
      {label}
    </span>
    <div className="flex flex-wrap items-center justify-center gap-1.5">
      {children}
    </div>
  </div>
);

/** What the toolbar does to the canvas; the editor carries each out. */
export type CanvasToolbarActions = {
  onAddChart?: (page: number) => void;
  onEditChart?: (index: number) => void;
  onAddText: (style: AnalysisTextStyle) => void;
  onChangeText: (index: number, changes: Partial<AnalysisTextBox>) => void;
  onTheme: (theme: AnalysisCanvasTheme) => void;
  onArrangeAll: () => void;
  onOpen: (selection: CanvasSelection) => void;
  onDuplicate: (selection: CanvasSelection) => void;
  onToFront: (selection: CanvasSelection) => void;
  onMoveToPage: (selection: CanvasSelection, page: number) => void;
  onRemove: (selection: CanvasSelection) => void;
  onDeselect: () => void;
  onFold: (isFolded: boolean) => void;
};

type CanvasToolbarProps = CanvasToolbarActions & {
  language: LanguageMode;
  canvas: AnalysisCanvasModel;
  /** The page new elements go on, and how many pages there are. */
  page: number;
  pages: number;
  selected: CanvasSelection | null;
  /** The page the selected element is on. */
  selectedPage: number;
  canAddChart: boolean;
  canAddText: boolean;
  isFolded: boolean;
};

/**
 * The canvas's toolbar: three groups side by side, centred (what can be
 * added, the look, and the layout), and under them what can be done to the
 * selection. Folded, one slim row with what is selected.
 */
export class CanvasToolbar extends Component<CanvasToolbarProps> {
  private renderPagePicker(selection: CanvasSelection) {
    const { language, pages, selectedPage, onMoveToPage } = this.props;
    const t = getDictionary(language).analysis.canvas;

    return (
      <Select
        bordered
        aria-label={t.moveToPage}
        borderColor="separator"
        borderRadius="lg"
        className="w-36"
        options={Array.from({ length: pages }, (_, page) => ({
          id: String(page),
          label: t.page(page + 1, pages),
        }))}
        selectedKey={String(selectedPage)}
        triggerClassName="h-9 bg-field-background text-sm font-semibold"
        onSelectionChange={(key) => onMoveToPage(selection, Number(key))}
      />
    );
  }

  private renderSelectionTools() {
    const { language, canvas, selected } = this.props;
    const { onDuplicate, onToFront, onRemove, onDeselect, onEditChart } =
      this.props;
    const t = getDictionary(language).analysis.canvas;

    if (!selected) {
      return <p className="text-center text-xs text-muted">{t.hint}</p>;
    }
    const common = (
      <>
        <CanvasTool
          icon={Copy}
          label={t.duplicate}
          onPress={() => onDuplicate(selected)}
        />
        <CanvasTool
          icon={BringToFront}
          label={t.toFront}
          onPress={() => onToFront(selected)}
        />
        {this.renderPagePicker(selected)}
        <CanvasTool
          danger
          icon={Trash2}
          label={t.remove}
          onPress={() => onRemove(selected)}
        />
        <CanvasIconTool icon={X} label={t.deselect} onPress={onDeselect} />
      </>
    );

    if (selected.kind === "chart") {
      return (
        <div className="flex flex-wrap items-center justify-center gap-2">
          <span className="text-xs font-bold text-muted">{t.chart}</span>
          {onEditChart ? (
            <CanvasTool
              icon={Settings2}
              label={t.editChart}
              onPress={() => onEditChart(selected.index)}
            />
          ) : null}
          {common}
        </div>
      );
    }
    const text = canvas.texts[selected.index];

    if (!text) return null;

    return (
      <div className="flex flex-wrap items-center justify-center gap-2">
        <span className="text-xs font-bold text-muted">{t.text}</span>
        <SegmentedControl
          aria-label={t.text}
          options={textStyles.map((style) => ({
            id: style,
            label: t.textStyles[style],
            icon: textStyleIcons[style],
          }))}
          size="sm"
          value={text.style}
          onChange={(style) =>
            this.props.onChangeText(selected.index, { style })
          }
        />
        <SegmentedControl
          iconOnly
          aria-label={t.aligns.left}
          options={(Object.keys(alignIcons) as AnalysisTextAlign[]).map(
            (align) => ({
              id: align,
              label: t.aligns[align],
              icon: alignIcons[align],
            }),
          )}
          size="sm"
          value={text.align}
          onChange={(align) =>
            this.props.onChangeText(selected.index, { align })
          }
        />
        <CanvasTool
          icon={PencilLine}
          label={t.editText}
          onPress={() => this.props.onOpen(selected)}
        />
        {common}
      </div>
    );
  }

  private renderFolded() {
    const { language, selected, onFold } = this.props;
    const t = getDictionary(language).analysis.canvas;

    return (
      <div className="sticky top-2 z-30 flex items-center justify-between gap-3 rounded-xl border border-separator/80 bg-surface/95 py-1.5 pr-1.5 pl-4 shadow-[0_4px_14px_rgba(15,36,23,0.08)] backdrop-blur">
        <p className="min-w-0 truncate text-xs text-muted">
          {selected
            ? `${selected.kind === "chart" ? t.chart : t.text} · ${t.foldedSelected}`
            : t.hint}
        </p>
        <Button
          borderRadius="lg"
          className="h-8 shrink-0 gap-1.5 px-3 text-sm font-semibold"
          endContent={<ChevronDown size={15} />}
          size="sm"
          variant="outline"
          onPress={() => onFold(false)}
        >
          {t.showToolbar}
        </Button>
      </div>
    );
  }

  render() {
    if (this.props.isFolded) return this.renderFolded();
    const { canvas, language, page, canAddChart, canAddText } = this.props;
    const { onAddChart, onAddText, onArrangeAll, onFold, onTheme } = this.props;
    const t = getDictionary(language).analysis.canvas;

    return (
      <div className="sticky top-2 z-30 flex flex-col gap-3 rounded-2xl border border-separator/80 bg-surface/95 px-4 py-3 shadow-[0_6px_20px_rgba(15,36,23,0.08)] backdrop-blur">
        <div className="absolute top-2 right-2">
          <CanvasIconTool
            icon={ChevronUp}
            label={t.hideToolbar}
            onPress={() => onFold(true)}
          />
        </div>
        <div className="flex flex-wrap items-start justify-center gap-x-8 gap-y-3">
          <ToolGroup label={t.insertOn(page + 1)}>
            {onAddChart ? (
              <CanvasTool
                disabled={!canAddChart}
                icon={ChartColumn}
                label={t.addChart}
                onPress={() => onAddChart(page)}
              />
            ) : null}
            {textStyles.map((style) => (
              <span key={style}>
                <CanvasTool
                  disabled={!canAddText}
                  icon={textStyleIcons[style]}
                  label={t.textStyles[style]}
                  onPress={() => onAddText(style)}
                />
              </span>
            ))}
          </ToolGroup>
          <ToolGroup label={t.theme}>
            <SegmentedControl
              aria-label={t.theme}
              options={canvasThemes.map((theme) => ({
                id: theme,
                label: t.themes[theme],
                swatch: `linear-gradient(135deg, ${canvasThemeLooks[theme].mark} 50%, ${canvasThemeLooks[theme].page} 50%)`,
              }))}
              value={canvas.theme}
              onChange={onTheme}
            />
          </ToolGroup>
          <ToolGroup label={t.layout}>
            <CanvasTool
              icon={LayoutGrid}
              label={t.arrangeAll}
              title={t.arrangeHint}
              onPress={onArrangeAll}
            />
          </ToolGroup>
        </div>
        <div className="flex min-h-9 items-center justify-center border-t border-separator/60 pt-3">
          {this.renderSelectionTools()}
        </div>
      </div>
    );
  }
}
