"use client";

import type { LanguageMode } from "@/src/lib/navigation";
import type {
  SourceMapBasemap,
  SourceMapOutline,
  SourceMapFocus,
  SourceMapLayer,
  SourceMapMarker,
  SourceMapRegion,
} from "@/src/components/pages/purchase/sourceMap/renderer";

import { Component } from "react";
import dynamic from "next/dynamic";
import clsx from "clsx";
import { ChevronRight, MapPin, X } from "lucide-react";

import { getDictionary } from "@/src/i18n/dictionary";
import { integerFormatter } from "@/src/lib/formatters";
import { Button } from "@/src/components/ui/button";

const SourceMapRenderer = dynamic(
  () =>
    import("@/src/components/pages/purchase/sourceMap/renderer").then(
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
  /** Each region's top province, pinned. */
  markers?: SourceMapMarker[];
};

/** One step of the way down to the area shown: the country, a region, ... */
export type SourceMapCrumb = {
  label: string;
  /** Goes back to this step; the last step has none. */
  onClick?: () => void;
};

/** The way down to the area the map shows, and the part pinned in it. */
export type SourceMapBadge = {
  crumbs: SourceMapCrumb[];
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
  onDrillUp: () => void;
  onShowCountry: () => void;
};

// The map's height (680px at the full 18px root size), in rem so it scales
// with the screen like the rest of the page; the details beside it fill
// the same height.
const mapHeight = "37.7778rem";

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
          markers={content.markers}
          outlines={content.outlines}
          regions={content.regions}
          selectedCode={content.selectedCode}
          onDrill={this.props.onDrill}
          onDrillUp={this.props.onDrillUp}
          onSelect={this.props.onSelect}
        />
        {badge ? (
          <div className="absolute top-2 left-2 flex max-w-[calc(100%-1rem)] items-center gap-2 rounded-lg border border-accent bg-surface/95 py-1.5 pr-1.5 pl-3 shadow-sm backdrop-blur-sm">
            <MapPin
              className="shrink-0 text-accent"
              size={16}
              strokeWidth={2.4}
            />
            <nav
              aria-label={t.mapTrail}
              className="flex min-w-0 flex-wrap items-center gap-1 text-sm"
            >
              {badge.crumbs.map((crumb, index) => (
                <span
                  key={`${index}-${crumb.label}`}
                  className="flex min-w-0 items-center gap-1"
                >
                  {index > 0 ? (
                    <ChevronRight
                      className="shrink-0 text-muted"
                      size={14}
                      strokeWidth={2.4}
                    />
                  ) : null}
                  {crumb.onClick ? (
                    <Button.Native
                      className="truncate rounded px-1 font-semibold text-muted underline-offset-2 hover:bg-accent-soft hover:text-accent hover:underline"
                      type="button"
                      onClick={crumb.onClick}
                    >
                      {crumb.label}
                    </Button.Native>
                  ) : (
                    <span
                      aria-current="location"
                      className="truncate px-1 font-bold text-foreground"
                    >
                      {crumb.label}
                    </span>
                  )}
                </span>
              ))}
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
            </nav>
            <Button.Native
              aria-label={t.mapShowCountry}
              className="grid size-7 shrink-0 place-items-center rounded-md text-muted transition-colors hover:bg-accent-soft hover:text-accent"
              title={t.mapShowCountry}
              type="button"
              onClick={this.props.onShowCountry}
            >
              <X size={15} strokeWidth={2.4} />
            </Button.Native>
          </div>
        ) : null}
      </div>
    );
  }
}
