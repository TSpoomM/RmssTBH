"use client";

import type { ECharts } from "echarts";
import type { LanguageMode } from "@/src/lib/navigation";
import type { Bounds } from "./bounds";
import type { Echarts } from "./echarts";
import type {
  SourceMapFocus,
  SourceMapLayer,
  SourceMapRegion,
  SourceMapView,
} from "./types";

import { Component, createRef } from "react";

import { boundsOf } from "./bounds";
import { moveCamera } from "./camera";
import { loadEcharts } from "./echarts";
import { mapSeries, mapTooltip } from "./series";
import {
  baseHeight,
  borderWidths,
  busyAreas,
  emptyColor,
  peakHeight,
  solidEmptyColor,
  volumeColor,
  volumeColors,
} from "./style";
import { pinLabel } from "./pinLabel";

import { getDictionary } from "@/src/i18n/dictionary";
import { integerFormatter } from "@/src/lib/formatters";

export type {
  SourceMapFocus,
  SourceMapLayer,
  SourceMapRegion,
  SourceMapView,
} from "./types";

export type SourceMapRendererProps = {
  height: number;
  language: LanguageMode;
  /** null while the shapes load. */
  layer: SourceMapLayer | null;
  /** The shapes could not be loaded. */
  failed?: boolean;
  regions: SourceMapRegion[];
  /** The area with the pin. */
  selectedCode: string | null;
  view: SourceMapView;
  /** The areas to zoom to. */
  focus: SourceMapFocus;
  onSelect: (code: string) => void;
};

type SourceMapRendererState = { status: "loading" | "ready" | "error" };

/** Map work waiting for the next frame, the largest first. */
type PendingWork = {
  redraw: "layer" | "map" | "data" | null;
  camera: boolean;
};

type LayerShapes = {
  mapName: string;
  codes: string[];
  bounds: Map<string, Bounds>;
  names: Map<string, { th: string; en: string }>;
};

// Areas of Thailand coloured by purchase volume, raised in 3D or flat in
// 2D: every province, or one province's districts or subdistricts. Drag to
// rotate (3D) or pan (2D), scroll to zoom, click an area to select it.
export class SourceMapRenderer extends Component<
  SourceMapRendererProps,
  SourceMapRendererState
> {
  state: SourceMapRendererState = { status: "loading" };

  private containerRef = createRef<HTMLDivElement>();
  private busyRef = createRef<HTMLDivElement>();
  private pending: PendingWork = { redraw: null, camera: false };
  private pendingFrame?: number;
  private echarts?: Echarts;
  private chart?: ECharts;
  private shapes?: LayerShapes;
  private resizeObserver?: ResizeObserver;
  // Counts mounts, so a load that finishes after an unmount (React mounts
  // twice in development) does not draw into a stale container.
  private mountId = 0;

  async componentDidMount() {
    const mountId = ++this.mountId;
    const isCurrent = () => mountId === this.mountId;

    try {
      const echarts = await loadEcharts();
      const container = this.containerRef.current;

      if (!isCurrent() || !container) return;
      this.echarts = echarts;
      this.chart = echarts.init(container);
      this.chart.on("click", (params) => {
        if (this.regionsByCode().has(params.name)) {
          this.props.onSelect(params.name);
        }
      });
      this.resizeObserver = new ResizeObserver(() => this.chart?.resize());
      this.resizeObserver.observe(container);
      this.showLayer();
    } catch {
      if (isCurrent()) this.setState({ status: "error" });
    }
  }

  componentDidUpdate(previous: SourceMapRendererProps) {
    if (
      previous.layer?.key !== this.props.layer?.key ||
      previous.failed !== this.props.failed
    ) {
      this.schedule({ redraw: "layer", camera: false });
    } else if (previous.view !== this.props.view) {
      this.schedule({ redraw: "map", camera: false });
    } else {
      // Picking an area both selects and focuses it in one update, so its
      // outline and pin are redrawn as well as the camera moved.
      this.schedule({
        redraw:
          previous.regions !== this.props.regions ||
          previous.selectedCode !== this.props.selectedCode ||
          previous.language !== this.props.language
            ? "data"
            : null,
        camera: previous.focus.id !== this.props.focus.id,
      });
    }
  }

  // Redrawing thousands of subdistricts takes echarts a second or more, so
  // it waits until the page has painted: the button or list item just
  // picked updates at once, with a note on the map until it catches up.
  // Work asked for meanwhile is merged, the largest redraw winning.
  private schedule(work: PendingWork) {
    const rank = { layer: 3, map: 2, data: 1 };
    const current = this.pending.redraw;

    if (work.redraw && (!current || rank[work.redraw] > rank[current])) {
      this.pending.redraw = work.redraw;
    }
    this.pending.camera ||= work.camera;
    if (!this.pending.redraw && !this.pending.camera) return;
    if (this.pendingFrame !== undefined) return;
    const isBusy =
      this.pending.redraw === "layer"
        ? (this.props.layer?.shapes.features.length ?? 0) > busyAreas
        : (this.shapes?.codes.length ?? 0) > busyAreas &&
          this.pending.redraw !== null;

    if (isBusy && this.busyRef.current) {
      this.busyRef.current.style.display = "";
    }
    // One frame to paint the page, then the map work just after it.
    this.pendingFrame = requestAnimationFrame(() => {
      this.pendingFrame = window.setTimeout(() => this.runPending(), 0);
    });
  }

  private runPending() {
    const { redraw, camera } = this.pending;

    this.pending = { redraw: null, camera: false };
    this.pendingFrame = undefined;
    if (!this.chart) return;
    if (redraw === "layer") this.showLayer();
    else if (redraw === "map") this.drawMap();
    else {
      if (redraw === "data") {
        this.chart?.setOption({ series: [{ data: this.buildData() }] });
      }
      if (camera) this.moveCamera();
    }
    if (this.busyRef.current) this.busyRef.current.style.display = "none";
  }

  componentWillUnmount() {
    if (this.pendingFrame !== undefined) {
      cancelAnimationFrame(this.pendingFrame);
      clearTimeout(this.pendingFrame);
    }
    this.mountId += 1;
    this.resizeObserver?.disconnect();
    this.resizeObserver = undefined;
    this.chart?.dispose();
    this.chart = undefined;
  }

  // Registers the layer's shapes with echarts, once per layer, and draws them.
  private showLayer() {
    const { failed, layer } = this.props;

    if (failed) {
      this.setState({ status: "error" });

      return;
    }
    if (!this.echarts || !layer) {
      this.setState({ status: "loading" });

      return;
    }
    const mapName = `source-map-${layer.key}`;
    const features = layer.shapes.features;

    if (!this.echarts.getMap(mapName)) {
      this.echarts.registerMap(mapName, layer.shapes as never);
    }
    this.shapes = {
      mapName,
      codes: features.map((feature) => feature.properties.name),
      bounds: new Map(
        features.map((feature) => [
          feature.properties.name,
          boundsOf(feature.geometry),
        ]),
      ),
      names: new Map(
        features.map((feature) => [
          feature.properties.name,
          { th: feature.properties.th, en: feature.properties.en },
        ]),
      ),
    };
    this.drawMap();
    this.setState({ status: "ready" });
  }

  private regionIndex?: {
    regions: SourceMapRegion[];
    byCode: Map<string, SourceMapRegion>;
    max: number;
  };

  // The regions by code and the largest volume, worked out once per set of
  // regions rather than for each of thousands of areas.
  private getRegionIndex() {
    const { regions } = this.props;

    if (this.regionIndex?.regions !== regions) {
      this.regionIndex = {
        regions,
        byCode: new Map(regions.map((region) => [region.code, region])),
        max: regions.reduce(
          (max, region) => Math.max(max, region.totalVolumeTon),
          1,
        ),
      };
    }

    return this.regionIndex;
  }

  private regionsByCode() {
    return this.getRegionIndex().byCode;
  }

  // How tall an area stands in 3D: the square root keeps the many small
  // areas visible beside the few large ones; the tooltip has the exact
  // volume.
  private heightOf(volume: number) {
    const { max } = this.getRegionIndex();

    return baseHeight + peakHeight * Math.sqrt(Math.max(volume, 0) / max);
  }

  // An area's name: the data's where it has data, else the map's own.
  private nameOf(code: string) {
    const region = this.regionsByCode().get(code);
    const names = this.shapes?.names.get(code);

    return (
      region?.name ??
      (this.props.language === "th" ? names?.th : names?.en) ??
      code
    );
  }

  private buildData() {
    const { selectedCode, view } = this.props;
    const colorKey = view === "3d" ? "color" : "areaColor";
    const regions = this.regionsByCode();

    return (this.shapes?.codes ?? []).map((code) => {
      const region = regions.get(code);
      const volume = region?.totalVolumeTon ?? 0;
      const isSelected = Boolean(region) && code === selectedCode;
      const height = this.heightOf(volume);
      const ratio = (height - baseHeight) / peakHeight;
      const pin = isSelected
        ? pinLabel(region?.path ?? [this.nameOf(code)], height, view)
        : null;

      return {
        name: code,
        height,
        dataName: this.nameOf(code),
        ...(region ? { value: volume } : {}),
        itemStyle: region
          ? {
              [colorKey]: volumeColor(ratio),
              ...(isSelected
                ? view === "3d"
                  ? { borderColor: "#ffffff", borderWidth: 4 }
                  : {
                      borderColor: "#0f172a",
                      borderWidth: 3,
                      shadowBlur: 18,
                      shadowColor: "rgba(15,23,42,0.55)",
                    }
                : {}),
            }
          : view === "3d"
            ? { [colorKey]: solidEmptyColor }
            : { [colorKey]: emptyColor, opacity: 0.45 },
        // The selected area carries its name over a pin whose tip marks it.
        label: pin ?? { show: false },
        // Hovering the selected area draws its label in the hover style,
        // which has none of the card's styles and shows its raw markup, so
        // the hover style is given the same card.
        ...(pin ? { emphasis: { label: pin } } : {}),
      };
    });
  }

  // Redraws the map from scratch, as switching layers or between 3D and 2D
  // swaps the series, then moves the camera to the current focus.
  private drawMap() {
    if (!this.chart || !this.shapes) return;
    const { language, view } = this.props;
    const tonSuffix = getDictionary(language).charts.tonSuffix;
    const borderWidth = borderWidths[this.props.layer?.key ?? ""] ?? 0.6;
    const tooltip = mapTooltip(tonSuffix);
    const series = mapSeries({
      view,
      mapName: this.shapes.mapName,
      borderWidth,
      data: this.buildData(),
    });

    this.chart.setOption({ tooltip, series: [series] }, { notMerge: true });
    this.moveCamera();
  }

  // Zooms to the focused areas, or back out to the whole country.
  private moveCamera() {
    if (!this.chart || !this.shapes) return;
    moveCamera(this.chart, {
      view: this.props.view,
      codes: this.props.focus.codes ?? [],
      bounds: this.shapes.bounds,
      liftOf: (code) =>
        this.heightOf(this.regionsByCode().get(code)?.totalVolumeTon ?? 0) -
        baseHeight,
    });
  }

  // Matches the map's colours: blue for the least volume, orange for the most.
  private renderLegend() {
    const { language, regions } = this.props;
    const tonSuffix = getDictionary(language).charts.tonSuffix;
    const max = Math.max(...regions.map((region) => region.totalVolumeTon), 0);

    return (
      <div className="pointer-events-none absolute bottom-2 left-2 flex items-stretch gap-2 rounded-lg bg-surface/80 p-2 text-xs font-semibold text-muted backdrop-blur-sm">
        <span
          className="w-2.5 rounded-full"
          style={{
            background: `linear-gradient(to top, ${volumeColors.join(", ")})`,
          }}
        />
        <span className="flex h-28 flex-col justify-between tabular-nums">
          <span>
            {integerFormatter.format(max)}
            {tonSuffix}
          </span>
          <span>0</span>
        </span>
      </div>
    );
  }

  render() {
    const t = getDictionary(this.props.language).pages.purchasing;
    const { status } = this.state;

    return (
      <div className="relative min-w-0" style={{ height: this.props.height }}>
        {/* Right drag pans the 3D map, so the browser menu stays closed. */}
        <div
          ref={this.containerRef}
          className="absolute inset-0"
          onContextMenu={(event) => event.preventDefault()}
        />
        {status === "ready" ? this.renderLegend() : null}
        <div
          ref={this.busyRef}
          aria-live="polite"
          className="pointer-events-none absolute top-2 right-2 rounded-lg bg-surface/90 px-3 py-1.5 text-xs font-semibold text-muted shadow-sm backdrop-blur-sm"
          style={{ display: "none" }}
        >
          {t.mapUpdating}
        </div>
        {status === "ready" ? null : (
          <div className="absolute inset-0 grid place-items-center rounded-xl border border-dashed border-separator bg-surface-secondary text-sm font-semibold text-muted">
            {status === "loading" ? t.mapLoading : t.mapError}
          </div>
        )}
      </div>
    );
  }
}
