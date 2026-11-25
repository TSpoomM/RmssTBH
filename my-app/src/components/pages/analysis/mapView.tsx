"use client";

import type {
  AnalysisMetricModel,
  AnalysisRankingDataset,
} from "@/src/core/models/analysis";
import type { GeoCollection, GeoLevel } from "@/src/lib/geoShapes";
import type { LanguageMode } from "@/src/lib/navigation";
import type {
  SourceMapLayer,
  SourceMapRegion,
} from "@/src/components/pages/purchase/sourceMap/renderer";

import { Component } from "react";
import dynamic from "next/dynamic";

import {
  formatMetricValue,
  getMetricValueSuffix,
} from "@/src/components/pages/analysis/metricPresentation";
import { getDictionary } from "@/src/i18n/dictionary";
import { loadGeo } from "@/src/lib/geoShapes";

const SourceMapRenderer = dynamic(
  () =>
    import("@/src/components/pages/purchase/sourceMap/renderer").then(
      (module) => module.SourceMapRenderer,
    ),
  { ssr: false },
);

// The shapes each area dimension is drawn with, and the layer key the map
// styles their borders by.
const levels: Partial<
  Record<AnalysisMetricModel["dimension"], { geo: GeoLevel; key: string }>
> = {
  region: { geo: "regions", key: "regions" },
  province: { geo: "provinces", key: "provinces" },
  district: { geo: "districts", key: "district" },
};

// On an export card the country sits in the middle (no pin cards to make
// room for), and the map data's credit, which its licence needs, goes in
// the line under the map rather than over it.
const cardPadding = { top: 16, bottom: 16, left: 16, right: 16 };
const mapCredit = "© OpenStreetMap contributors · OpenMapTiles · OpenFreeMap";

// Not 0: the source map opens on its largest area at focus 0, while a
// widget shows the whole country.
const countryFocus = { codes: null, id: 1 };

type AnalysisMapViewProps = {
  /** On an export card: the map and its notes together fill `height`. */
  compact?: boolean;
  dataset: AnalysisRankingDataset;
  height: number;
  language: LanguageMode;
  metric: AnalysisMetricModel;
};

type AnalysisMapViewState = {
  shapes: GeoCollection | null;
  failed: boolean;
  selectedCode: string | null;
};

/**
 * An area ranking (regions, provinces or districts) coloured on the source
 * map. Items the data could not place on the map are counted under it.
 */
export class AnalysisMapView extends Component<
  AnalysisMapViewProps,
  AnalysisMapViewState
> {
  state: AnalysisMapViewState = {
    shapes: null,
    failed: false,
    selectedCode: null,
  };

  private isMounted = false;
  private regions?: {
    dataset: AnalysisRankingDataset;
    list: SourceMapRegion[];
  };

  componentDidMount() {
    this.isMounted = true;
    const level = levels[this.props.metric.dimension];

    if (!level) return;
    loadGeo(level.geo)
      .then((shapes) => {
        if (this.isMounted) this.setState({ shapes });
      })
      .catch(() => {
        if (this.isMounted) this.setState({ failed: true });
      });
  }

  componentWillUnmount() {
    this.isMounted = false;
  }

  // The placed items, worked out once per dataset so the map is not
  // redrawn on every render.
  private getRegions() {
    const { dataset } = this.props;

    if (this.regions?.dataset !== dataset) {
      this.regions = {
        dataset,
        list: dataset.items.flatMap((item) =>
          item.code
            ? [
                {
                  code: item.code,
                  name: item.name,
                  // The pin card lists an area's parts, outermost first.
                  path: item.name.split(" / ").reverse(),
                  totalVolumeTon: item.value,
                },
              ]
            : [],
        ),
      };
    }

    return this.regions.list;
  }

  private layer?: SourceMapLayer;

  private getLayer() {
    const level = levels[this.props.metric.dimension];
    const { shapes } = this.state;

    if (!level || !shapes) return null;
    if (this.layer?.shapes !== shapes) {
      this.layer = { key: level.key, shapes };
    }

    return this.layer;
  }

  private formatValue = (value: number) =>
    `${formatMetricValue(this.props.metric, value, this.props.language)}${getMetricValueSuffix(this.props.metric, this.props.language)}`;

  render() {
    const { compact, dataset, height, language, metric } = this.props;
    const t = getDictionary(language).analysis.chartView;
    const regions = this.getRegions();
    const unplaced = dataset.items.length - regions.length;
    const notes = [
      dataset.entityCount > dataset.items.length
        ? t.mapLimit(dataset.items.length)
        : null,
      unplaced > 0 ? t.mapUnplaced(unplaced) : null,
    ].filter(Boolean);
    // The line under the map (and the gap above it) comes out of a card's
    // height; a card always has one, for the credit.
    const mapHeight = compact ? Math.max(height - 24, 80) : height;

    return (
      <div className="flex min-w-0 flex-col gap-2">
        <div className="overflow-hidden rounded-xl border border-separator/70">
          <SourceMapRenderer
            cooperativeGestures
            attribution={!compact}
            basemap="light"
            colorScale={metric.additive ? "sqrt" : "range"}
            countryPadding={compact ? cardPadding : undefined}
            failed={this.state.failed}
            focus={countryFocus}
            formatValue={this.formatValue}
            height={mapHeight}
            language={language}
            layer={this.getLayer()}
            regions={regions}
            selectedCode={this.state.selectedCode}
            onSelect={(code) =>
              this.setState((state) => ({
                selectedCode: state.selectedCode === code ? null : code,
              }))
            }
          />
        </div>
        {compact ? (
          // The notes cut short where they run long; the credit never is.
          <div className="flex min-w-0 items-baseline justify-between gap-3 text-[0.6111rem] leading-4 text-muted">
            <p className="min-w-0 truncate">{notes.join(" · ")}</p>
            <p className="shrink-0 text-[0.5556rem]">{mapCredit}</p>
          </div>
        ) : notes.length ? (
          <p className="text-xs text-muted">{notes.join(" · ")}</p>
        ) : null}
      </div>
    );
  }
}
