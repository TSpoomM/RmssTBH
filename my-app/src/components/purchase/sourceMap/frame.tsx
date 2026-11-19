"use client";

import type { LanguageMode } from "@/src/lib/navigation";
import type {
  SourceMapBasemap,
  SourceMapOutline,
  SourceMapFocus,
  SourceMapLayer,
  SourceMapRegion,
} from "@/src/components/purchase/sourceMap/renderer";

import { Component } from "react";
import dynamic from "next/dynamic";
import clsx from "clsx";
import { ChevronRight, MapPin, X } from "lucide-react";

import { getDictionary } from "@/src/i18n/dictionary";
import { integerFormatter } from "@/src/lib/formatters";

const SourceMapRenderer = dynamic(
  () =>
    import("@/src/components/purchase/sourceMap/renderer").then(
      (module) => module.SourceMapRenderer,
    ),
  { ssr: false },
);

/** What the map shows: its areas, the pinned one and where to aim. */
export type SourceMapContent = {
  layer: SourceMapLayer | null;
  /** Borders of the larger areas the shown ones lie in. */
  outlines: SourceMapOutline[];
  regions: SourceMapRegion[];
  selectedCode: string | null;
  focus: SourceMapFocus;
};

/** The area the map is zoomed to, and the part pinned in it. */
export type SourceMapBadge = {
  name: string;
  pinnedName?: string;
  totalVolumeTon: number;
};

type SourceMapFrameProps = {
  language: LanguageMode;
  content: SourceMapContent;
  basemap: SourceMapBasemap;
  failed: boolean;
  badge: SourceMapBadge | null;
  onSelect: (code: string) => void;
  onDrill: (code: string) => void;
  onUserZoom: (widthMetres: number) => void;
  onShowCountry: () => void;
};

// The map's height; the details beside it fill the same height.
const mapHeight = 900;

/**
 * The map, framed in the accent colour while zoomed to an area, with a badge
 * naming it (and the pinned part) and a button back to the whole country.
 */
export class SourceMapFrame extends Component<SourceMapFrameProps> {
  render() {
    const { badge, content, language } = this.props;
    const dictionary = getDictionary(language);
    const t = dictionary.pages.purchasing;

    return (
      <div
        className={clsx(
          "relative overflow-hidden rounded-xl border-2 transition-colors",
          badge
            ? "border-accent shadow-[0_0_0_4px_var(--accent-soft)]"
            : "border-transparent",
        )}
      >
        <SourceMapRenderer
          basemap={this.props.basemap}
          failed={this.props.failed}
          focus={content.focus}
          height={mapHeight}
          language={language}
          layer={content.layer}
          outlines={content.outlines}
          regions={content.regions}
          selectedCode={content.selectedCode}
          onDrill={this.props.onDrill}
          onSelect={this.props.onSelect}
          onUserZoom={this.props.onUserZoom}
        />
        {badge ? (
          <div className="absolute top-2 left-2 flex max-w-[calc(100%-1rem)] items-center gap-2 rounded-lg border border-accent bg-surface/95 py-1.5 pr-1.5 pl-3 shadow-sm backdrop-blur-sm">
            <MapPin
              className="shrink-0 text-accent"
              size={16}
              strokeWidth={2.4}
            />
            <span className="flex min-w-0 items-center gap-1 truncate text-sm">
              <span className="text-muted">{t.mapFocusing}</span>
              <span className="font-bold text-foreground">{badge.name}</span>
              {badge.pinnedName ? (
                <>
                  <ChevronRight
                    className="shrink-0 text-muted"
                    size={14}
                    strokeWidth={2.4}
                  />
                  <span className="truncate font-bold text-accent">
                    {badge.pinnedName}
                  </span>
                </>
              ) : null}
              <span className="text-muted">
                {" · "}
                {integerFormatter.format(badge.totalVolumeTon)}{" "}
                {dictionary.charts.tonUnit}
              </span>
            </span>
            <button
              aria-label={t.mapShowCountry}
              className="grid size-7 shrink-0 place-items-center rounded-md text-muted transition-colors hover:bg-accent-soft hover:text-accent"
              title={t.mapShowCountry}
              type="button"
              onClick={this.props.onShowCountry}
            >
              <X size={15} strokeWidth={2.4} />
            </button>
          </div>
        ) : null}
      </div>
    );
  }
}
