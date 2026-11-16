"use client";

import type { ECharts } from "echarts";
import type { LanguageMode } from "@/src/lib/navigation";
import type { GeoCollection, Geometry } from "@/src/lib/sourceMapGeo";

import { Component, createRef } from "react";

import { getDictionary } from "@/src/i18n/dictionary";
import { integerFormatter } from "@/src/lib/formatters";

/** An area on the map with data, by its code on the map. */
export type SourceMapRegion = {
  code: string;
  name: string;
  /** The pin label's lines, outermost first (province, district, ...). */
  path?: string[];
  totalVolumeTon: number;
};

/**
 * The shapes on the map: every province, district or subdistrict of the
 * country. A new `key` draws a new map.
 */
export type SourceMapLayer = {
  key: string;
  shapes: GeoCollection;
};

export type SourceMapView = "3d" | "2d";

/**
 * A request to move the camera to some areas (one area, or a province's
 * districts); null is the whole country. A new `id` repeats it.
 */
export type SourceMapFocus = { codes: string[] | null; id: number };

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

// Layers with more areas than this show a note while they redraw.
const busyAreas = 1000;

/** Longitude and latitude bounds: [west, south, east, north]. */
type Bounds = [number, number, number, number];

type LayerShapes = {
  mapName: string;
  codes: string[];
  bounds: Map<string, Bounds>;
  names: Map<string, { th: string; en: string }>;
};

// Low to high volume, blue to orange.
const volumeColors = ["#1e3a8a", "#2563eb", "#38bdf8", "#fbbf24", "#f97316"];
const emptyColor = "#94a3b8";
// The same grey as it looked at 55% opacity, but solid: one see-through area
// makes echarts-gl re-sort every triangle of the 3D map on every frame,
// which with thousands of subdistricts takes most of a second.
const solidEmptyColor = "#a3aebd";
const hoverColor = "#fde68a";
// The map pin over the selected area, red so it stands out from the
// blue-to-orange volume colours.
const pinColor = "#dc2626";
const pinSize = [20, 26];

// How wide a line of the pin's label is drawn, so all its lines can share
// the widest one's width.
let measureContext: CanvasRenderingContext2D | null = null;
const textWidth = (text: string, font: string) => {
  measureContext ??= document.createElement("canvas").getContext("2d");
  if (!measureContext) return text.length * 7;
  measureContext.font = font;

  return measureContext.measureText(text).width;
};
const pinImage = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 26 34" width="52" height="68"><path d="M13 33C13 33 2 20.5 2 12.5a11 11 0 0 1 22 0C24 20.5 13 33 13 33z" fill="${pinColor}" stroke="#ffffff" stroke-width="2" stroke-linejoin="round"/><circle cx="13" cy="12.5" r="4.2" fill="#ffffff"/></svg>`,
)}`;
// Every area is raised a little; the largest volume reaches the peak.
const baseHeight = 0.6;
const peakHeight = 22;
const boxWidth = 60;
// Finer areas get fainter borders, so thousands of subdistricts do not wash
// the map out in white.
const borderWidths: Record<string, number> = {
  regions: 0.9,
  provinces: 0.6,
  district: 0.35,
  subdistrict: 0.15,
};
// The 3D camera over the whole country. Thailand runs far south, so it aims
// below the middle to keep the peninsula, where most rubber comes from, in view.
const countryCamera = { center: [0, 0, 24], distance: 114 };
// The starting tilt and heading, restored whenever the camera moves.
const cameraAngle = { alpha: 55, beta: 0 };

// The colour at `ratio` (0 to 1) along `volumeColors`.
const volumeColor = (ratio: number) => {
  const position = Math.min(Math.max(ratio, 0), 1) * (volumeColors.length - 1);
  const index = Math.min(Math.floor(position), volumeColors.length - 2);
  const [from, to] = [volumeColors[index], volumeColors[index + 1]].map((hex) =>
    [1, 3, 5].map((start) => parseInt(hex.slice(start, start + 2), 16)),
  );
  const step = position - index;

  return `rgb(${from.map((value, channel) => Math.round(value + (to[channel] - value) * step)).join(",")})`;
};

const boundsOf = (geometry: Geometry): Bounds => {
  const rings =
    geometry.type === "Polygon"
      ? geometry.coordinates
      : geometry.coordinates.flat();
  const points = rings.flat();

  return [
    Math.min(...points.map((point) => point[0])),
    Math.min(...points.map((point) => point[1])),
    Math.max(...points.map((point) => point[0])),
    Math.max(...points.map((point) => point[1])),
  ];
};

const unionBounds = (all: Bounds[]): Bounds => [
  Math.min(...all.map((bounds) => bounds[0])),
  Math.min(...all.map((bounds) => bounds[1])),
  Math.max(...all.map((bounds) => bounds[2])),
  Math.max(...all.map((bounds) => bounds[3])),
];

const middle = ([west, south, east, north]: Bounds) => [
  (west + east) / 2,
  (south + north) / 2,
];

let isGeo3DPatched = false;

// A map3D series has no altitude axis, so echarts-gl places every label at
// the base of the map and ignores the height it is asked for. This raises a
// point by that height instead, in the same units as an area's `height`,
// so the selected area's pin stands on top of it.
const patchGeo3D = async () => {
  if (isGeo3DPatched) return;
  const { default: Geo3D } = await import("echarts-gl/lib/coord/geo3D/Geo3D");
  const dataToPoint = Geo3D.prototype.dataToPoint;

  Geo3D.prototype.dataToPoint = function (data, out) {
    const lift = data[2];

    if (this.altitudeAxis || !Number.isFinite(lift) || !lift) {
      return dataToPoint.call(this, data, out);
    }
    const regionHeight = this.regionHeight;

    this.regionHeight = regionHeight + lift;
    try {
      return dataToPoint.call(this, [data[0], data[1], 0], out);
    } finally {
      this.regionHeight = regionHeight;
    }
  };
  isGeo3DPatched = true;
};

const loadEcharts = async () => {
  const [echarts] = await Promise.all([
    import("echarts"),
    import("echarts-gl"),
  ]);

  await patchGeo3D();

  return echarts;
};

type Echarts = Awaited<ReturnType<typeof loadEcharts>>;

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

  // The selected area's label: a card with one line per level, outermost
  // (province) first and the area itself last in bold, over a pin whose tip
  // marks the area. Each line's box is as tall as its line and as wide as
  // the widest, so the boxes join into one card; only its outer corners are
  // rounded, and a red bar along the bottom ties it to the pin. The card is
  // dark so it stands out on the pale sea as well as on the coloured areas.
  private pinLabel(lines: string[], height: number) {
    const { view } = this.props;
    const fontSize = view === "3d" ? 15 : 13;
    const last = lines.length - 1;
    const sizeOf = (index: number) =>
      index === last ? fontSize : fontSize - 2;
    const fontOf = (index: number) =>
      `${index === last ? "bold " : ""}${sizeOf(index)}px sans-serif`;
    const width = Math.ceil(
      Math.max(...lines.map((line, index) => textWidth(line, fontOf(index)))),
    );
    // Room above the first line and below the last, inside the card.
    const edge = 6;
    const line = (index: number) => {
      const rowHeight = sizeOf(index) + 7;
      const top = index === 0 ? edge : 0;
      const bottom = index === last ? edge : 0;

      return {
        color: index === last ? "#ffffff" : "#cbd5e1",
        fontSize: sizeOf(index),
        fontWeight: index === last ? ("bold" as const) : ("normal" as const),
        backgroundColor: "rgba(15,23,42,0.92)",
        width,
        height: rowHeight,
        // The box's full height, so the next line starts where it ends.
        lineHeight: rowHeight + top + bottom,
        padding: [top, 12, bottom, 12],
        borderRadius: [index === 0 ? 7 : 0, index === 0 ? 7 : 0, 0, 0],
        align: "center" as const,
      };
    };
    // Escapes the characters echarts' rich text gives meaning to.
    const text = (value: string) => value.replace(/[{}|]/g, " ");

    return {
      show: true,
      formatter: () =>
        [
          ...lines.map((value, index) => `{l${index}|${text(value)}}`),
          "{bar|}",
          "{pin|}",
        ].join("\n"),
      rich: {
        ...Object.fromEntries(
          lines.map((_, index) => [`l${index}`, line(index)]),
        ),
        bar: {
          backgroundColor: pinColor,
          width: width + 24,
          height: 4,
          lineHeight: 4,
          borderRadius: [0, 0, 4, 4],
          align: "center",
        },
        pin: {
          backgroundColor: { image: pinImage },
          width: pinSize[0],
          height: pinSize[1],
          align: "center",
        },
      },
      // In 3D the label's `distance` lifts it above the map's base (see
      // patchGeo3D) to the top of the area. In 2D the label is centred on
      // the area, so it is lifted until the pin's tip is there.
      ...(view === "3d"
        ? { distance: height - baseHeight + 0.2 }
        : {
            offset: [
              0,
              -(
                pinSize[1] +
                lines.reduce((sum, _, index) => sum + sizeOf(index) + 7, 0) +
                edge * 2 +
                4
              ) / 2,
            ],
          }),
    };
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
        ? this.pinLabel(region?.path ?? [this.nameOf(code)], height)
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
    const tooltip = {
      formatter: (params: {
        name: string;
        data?: { dataName?: string; value?: number };
      }) => {
        const name = params.data?.dataName ?? params.name;
        const value = Number(params.data?.value);

        return Number.isFinite(value) && value > 0
          ? `<b>${name}</b><br/>${integerFormatter.format(value)}${tonSuffix}`
          : name;
      },
    };
    const series =
      view === "3d"
        ? {
            type: "map3D",
            map: this.shapes.mapName,
            regionHeight: baseHeight,
            boxWidth,
            shading: "lambert",
            light: {
              main: { intensity: 1.1, alpha: 45, beta: 30 },
              ambient: { intensity: 0.45 },
            },
            viewControl: {
              ...cameraAngle,
              ...countryCamera,
              minDistance: 10,
              maxDistance: 260,
              minAlpha: 10,
              maxAlpha: 90,
              damping: 0.85,
              // Left drag rotates, right drag pans (instead of the middle
              // button), scrolling zooms.
              rotateMouseButton: "left",
              panMouseButton: "right",
              animationDurationUpdate: 900,
            },
            itemStyle: {
              borderColor: "rgba(255,255,255,0.55)",
              borderWidth,
            },
            emphasis: {
              label: { show: false },
              itemStyle: { color: hoverColor },
            },
            data: this.buildData(),
          }
        : {
            type: "map",
            map: this.shapes.mapName,
            roam: true,
            // The country fills the box's height, with a sliver of margin.
            top: 8,
            bottom: 8,
            scaleLimit: { min: 1, max: 40 },
            selectedMode: false,
            itemStyle: {
              areaColor: emptyColor,
              borderColor: "rgba(255,255,255,0.8)",
              borderWidth,
            },
            emphasis: {
              label: { show: false },
              itemStyle: { areaColor: hoverColor },
            },
            data: this.buildData(),
          };

    this.chart.setOption({ tooltip, series: [series] }, { notMerge: true });
    this.moveCamera();
  }

  private layerBounds() {
    const all = [...(this.shapes?.bounds.values() ?? [])];

    return all.length > 0 ? unionBounds(all) : undefined;
  }

  // Zooms to the focused areas, or back out to the whole country.
  private moveCamera() {
    const chart = this.chart;
    const whole = this.layerBounds();

    if (!chart || !this.shapes || !whole) return;
    const { focus, view } = this.props;
    const shapes = this.shapes;
    const codes = (focus.codes ?? []).filter((code) => shapes.bounds.has(code));
    const target =
      codes.length > 0
        ? unionBounds(codes.map((code) => shapes.bounds.get(code) as Bounds))
        : undefined;
    // How much of the country the areas span, along their longer side.
    const span = target
      ? Math.max(
          (target[2] - target[0]) / (whole[2] - whole[0]),
          (target[3] - target[1]) / (whole[3] - whole[1]),
        )
      : 1;

    if (view === "2d") {
      chart.setOption({
        series: [
          {
            center: middle(target ?? whole),
            zoom: target ? Math.min(Math.max(0.45 / span, 1.5), 40) : 1,
          },
        ],
      });

      return;
    }
    if (!target) {
      chart.setOption({
        series: [{ viewControl: { ...cameraAngle, ...countryCamera } }],
      });

      return;
    }
    // Where the areas sit in the 3D scene, from echarts-gl's own geo
    // coordinate system; left as is if that is not available.
    const coordinateSystem = (
      chart as unknown as {
        getModel: () => {
          getSeriesByIndex: (index: number) =>
            | {
                coordinateSystem?: {
                  dataToPoint: (point: number[]) => number[];
                  getRegion?: (
                    name: string,
                  ) => { getCenter: () => number[] } | undefined;
                };
              }
            | undefined;
        };
      }
    )
      .getModel()
      .getSeriesByIndex(0)?.coordinateSystem;
    // A single area is aimed at on top, where its pin stands, from the same
    // spot echarts-gl puts the label, so the pin lands in the middle of the
    // view however tall the area is; a group of areas at its middle.
    const single = codes.length === 1 ? codes[0] : null;
    const lift = single
      ? this.heightOf(this.regionsByCode().get(single)?.totalVolumeTon ?? 0) -
        baseHeight
      : 0;
    const center =
      (single && coordinateSystem?.getRegion?.(single)?.getCenter()) ||
      middle(target);
    const point = coordinateSystem?.dataToPoint([center[0], center[1], lift]);

    if (!point) return;
    chart.setOption({
      series: [
        {
          viewControl: {
            ...cameraAngle,
            center: [point[0], point[1], point[2]],
            // From a province (about a tenth of the country) down to a
            // subdistrict.
            distance: Math.min(Math.max(20 + 280 * span, 16), 110),
          },
        },
      ],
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
