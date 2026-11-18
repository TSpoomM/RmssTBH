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
} from "@/src/components/purchase/sourceMap/renderer";

import { Component } from "react";
import dynamic from "next/dynamic";

import {
  formatMetricValue,
  getMetricValueSuffix,
} from "@/src/components/analysis/metricPresentation";
import { getDictionary } from "@/src/i18n/dictionary";
import { loadGeo } from "@/src/lib/geoShapes";

const SourceMapRenderer = dynamic(
  () =>
    import("@/src/components/purchase/sourceMap/renderer").then(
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

// Not 0: the source map opens on its largest area at focus 0, while a
// widget shows the whole country.
const countryFocus = { codes: null, id: 1 };

type AnalysisMapViewProps = {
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
    const { dataset, height, language, metric } = this.props;
    const t = getDictionary(language).analysis.chartView;
    const regions = this.getRegions();
    const unplaced = dataset.items.length - regions.length;
    const notes = [
      dataset.entityCount > dataset.items.length
        ? t.mapLimit(dataset.items.length)
        : null,
      unplaced > 0 ? t.mapUnplaced(unplaced) : null,
    ].filter(Boolean);

    return (
      <div className="flex min-w-0 flex-col gap-2">
        <div className="overflow-hidden rounded-xl border border-separator/70">
          <SourceMapRenderer
            cooperativeGestures
            basemap="light"
            colorScale={metric.additive ? "sqrt" : "range"}
            failed={this.state.failed}
            focus={countryFocus}
            formatValue={this.formatValue}
            height={height}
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
        {notes.length ? (
          <p className="text-xs text-muted">{notes.join(" · ")}</p>
        ) : null}
      </div>
    );
  }
}
