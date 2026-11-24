"use client";

import type {
  ExpressionSpecification,
  GeoJSONSource,
  MapLayerMouseEvent,
  StyleSpecification,
} from "maplibre-gl";
import type { LanguageMode } from "@/src/lib/navigation";
import type { GeoFeature } from "@/src/lib/geoShapes";
import type { Bounds } from "./bounds";
import type {
  SourceMapBasemap,
  SourceMapFocus,
  SourceMapLayer,
  SourceMapMarker,
  SourceMapOutline,
  SourceMapRegion,
} from "./types";

import "maplibre-gl/dist/maplibre-gl.css";

import { Component, createRef } from "react";
import {
  Map as MapLibreMap,
  Marker,
  NavigationControl,
  Popup,
  setWorkerUrl,
} from "maplibre-gl";

import { basemapStyle, labelsLayerId, localizeLabels } from "./basemaps";
import { boundsOf, pinPointOf } from "./bounds";
import { moveCamera, type CountryPadding } from "./camera";
import { pinMarkerElement, topMarkerElement } from "./pinMarker";
import {
  borderWidths,
  bubbleColor,
  busyAreas,
  dataOpacity,
  emptyColor,
  emptyOpacity,
  hoverColor,
  volumeColor,
  volumeColors,
} from "./style";

import { getDictionary } from "@/src/i18n/dictionary";
import { integerFormatter } from "@/src/lib/formatters";

export type {
  SourceMapBasemap,
  SourceMapFocus,
  SourceMapLayer,
  SourceMapMarker,
  SourceMapOutline,
  SourceMapRegion,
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
  basemap: SourceMapBasemap;
  /** The areas to zoom to. */
  focus: SourceMapFocus;
  /**
   * Room kept around the whole country when it is shown, in pixels; by
   * default more at the top for the pins' cards.
   */
  countryPadding?: CountryPadding;
  onSelect: (code: string) => void;
  /** A double click on an area, or a click on its bubble: show what lies within it. */
  onDrill?: (code: string) => void;
  /**
   * Puts a bubble (sized by volume, with a magnifier) on every area with data;
   * clicking it calls `onDrill`.
   */
  drillable?: boolean;
  /** A double right-click anywhere: back out one level. */
  onDrillUp?: () => void;
  /** The map's width on the ground (metres) after the person zooms it. */
  onUserZoom?: (widthMetres: number) => void;
  /** How a value reads in the tooltip and legend; tons by default. */
  formatValue?: (value: number) => string;
  /**
   * How values map to colours: "sqrt" from zero (volumes, so the many small
   * areas stay apart from the few large ones), or "range" from the lowest
   * value to the highest (averages and shares).
   */
  colorScale?: "sqrt" | "range";
  /** Zoom with Ctrl + scroll only, for a map within a scrolling page. */
  cooperativeGestures?: boolean;
  /**
   * The map data's credit drawn over the map (the default); false when it
   * is shown beside the map instead, which the licence still needs.
   */
  attribution?: boolean;
  /** Borders of the larger areas, coarsest first. */
  outlines?: SourceMapOutline[];
  /** Labelled pins that stay whatever is selected. */
  markers?: SourceMapMarker[];
};

type SourceMapRendererState = { status: "loading" | "ready" | "error" };

/** Map work waiting for the next frame. */
type PendingWork = {
  bubbles: boolean;
  outlines: boolean;
  layer: boolean;
  data: boolean;
  selection: boolean;
  basemap: boolean;
  camera: boolean;
};

const noWork: PendingWork = {
  bubbles: false,
  outlines: false,
  layer: false,
  data: false,
  selection: false,
  basemap: false,
  camera: false,
};

type LayerShapes = {
  key: string;
  features: GeoFeature[];
  codes: string[];
  bounds: Map<string, Bounds>;
  pins: Map<string, [number, number]>;
  names: Map<string, { th: string; en: string }>;
};

// maplibre looks for its worker beside its own module, which bundling
// moves; scripts/copyMaplibreWorker.mjs puts it in public/ on install.
setWorkerUrl("/maplibre/maplibre-gl-worker.mjs");

// What outlines are drawn, to tell when they change.
const outlineKey = (outlines: SourceMapOutline[] | undefined) =>
  (outlines ?? [])
    .map(
      (outline) => `${outline.key}:${outline.width}:${outline.labelSize ?? 0}`,
    )
    .join("|");

// How long a click waits for a second click (ms).
const doubleClickWait = 260;

// The map's own source and layers, drawn over the base map.
const sourceId = "sm-areas";
const ids = {
  fill: "sm-fill",
  line: "sm-line",
  selected: "sm-selected",
  bubble: "sm-bubble",
  bubblePlus: "sm-bubble-plus",
};
const bubbleSourceId = "sm-bubbles";
const magnifierImageId = "sm-magnifier";

// A white magnifier, 64 pixels square (16 on screen at pixel ratio 4).
const magnifierImage = () => {
  const size = 64;
  const canvas = document.createElement("canvas");

  canvas.width = size;
  canvas.height = size;
  const context = canvas.getContext("2d") as CanvasRenderingContext2D;

  context.strokeStyle = "#ffffff";
  context.lineCap = "round";
  context.lineWidth = 7;
  context.beginPath();
  context.arc(27, 27, 15, 0, Math.PI * 2);
  context.stroke();
  context.lineWidth = 9;
  context.beginPath();
  context.moveTo(39, 39);
  context.lineTo(53, 53);
  context.stroke();

  return context.getImageData(0, 0, size, size);
};

// Shown when the base map cannot be loaded at all (no internet), so the
// areas are still drawn.
const blankStyle: StyleSpecification = {
  version: 8,
  sources: {},
  layers: [
    {
      id: "background",
      type: "background",
      paint: { "background-color": "#e2e8f0" },
    },
  ],
};

// An area's colour, or the hover colour under the pointer.
const areaColor: ExpressionSpecification = [
  "case",
  ["boolean", ["feature-state", "hover"], false],
  hoverColor,
  ["get", "color"],
];

// Areas of Thailand coloured by purchase volume over a real map: every
// region, province, district or subdistrict. Drag to pan, scroll to zoom,
// click an area to select it.
export class SourceMapRenderer extends Component<
  SourceMapRendererProps,
  SourceMapRendererState
> {
  state: SourceMapRendererState = { status: "loading" };

  private containerRef = createRef<HTMLDivElement>();
  private busyRef = createRef<HTMLDivElement>();
  private pending: PendingWork = { ...noWork };
  private pendingFrame?: number;
  private pendingTimeout?: number;
  private map?: MapLibreMap;
  private shapes?: LayerShapes;
  private resizeObserver?: ResizeObserver;
  private popup?: Popup;
  private pin?: Marker;
  private topMarkers: Marker[] = [];
  private topMarkersKey = "";
  private hoveredCode: string | null = null;
  // Whether the base map has loaded and the areas can be added to it.
  private isStyleReady = false;
  // Whether the camera has been placed once; later moves are animated.
  private hasCamera = false;
  // Whether the camera was last asked to go to areas the shapes did not
  // have yet (a finer level still loading): it goes once they arrive.
  private isCameraUnmet = false;
  // The areas the camera last went to, to tell when a new layer aims at
  // others (the province while its subdistricts load, then the district).
  private cameraKey = "";
  // Whether the person has panned or zoomed since the camera last moved.
  private hasUserMoved = false;
  // A click waits this long for a second one, so a double click drills in
  // without first selecting.
  private clickTimer?: number;
  // When the last right click was, to tell a double right-click.
  private lastRightClick = 0;
  // Whether the camera is moving because the map moved it (to a focus),
  // rather than the person zooming.
  private isCameraMove = false;

  componentDidMount() {
    const container = this.containerRef.current;

    if (!container) return;
    const map = new MapLibreMap({
      container,
      style: basemapStyle(this.props.basemap),
      center: [100.5, 13],
      zoom: 4.6,
      maxPitch: 0,
      dragRotate: false,
      pitchWithRotate: false,
      touchPitch: false,
      attributionControl:
        this.props.attribution === false ? false : { compact: true },
      cooperativeGestures: this.props.cooperativeGestures ?? false,
      // Keeps the drawn map readable after drawing, so printing a page
      // (the slides saved to PDF) shows it rather than a blank canvas.
      canvasContextAttributes: { preserveDrawingBuffer: true },
      // A double click drills into an area instead of zooming.
      doubleClickZoom: !this.props.onDrill,
    });

    this.map = map;
    map.touchZoomRotate.disableRotation();
    map.addControl(new NavigationControl({ showCompass: false }));
    map.on("style.load", () => this.onStyleLoad());
    map.on("error", (event) => {
      // The base map itself failed (not just a tile): draw on a blank one.
      if (!this.isStyleReady && !map.isStyleLoaded()) {
        console.warn("Source map: base map failed to load", event.error);
        map.setStyle(blankStyle, { diff: false });
      }
    });
    map.on("mousemove", ids.fill, (event) => this.onHover(event));
    map.on("mouseleave", ids.fill, () => this.onHover(null));
    map.on("click", ids.fill, (event) => {
      const code = event.features?.[0]?.properties?.code;

      if (typeof code !== "string" || !this.regionsByCode().has(code)) return;
      // A click on a bubble drills in (see below), not selects.
      if (this.isOnBubble(event)) return;
      // The pin's card names the area, so the tooltip would only hide it.
      this.popup?.remove();
      window.clearTimeout(this.clickTimer);
      if (!this.props.onDrill) {
        this.props.onSelect(code);

        return;
      }
      this.clickTimer = window.setTimeout(
        () => this.props.onSelect(code),
        doubleClickWait,
      );
    });
    map.on("click", ids.bubble, (event) => {
      const code = event.features?.[0]?.properties?.code;

      window.clearTimeout(this.clickTimer);
      if (typeof code === "string" && this.regionsByCode().has(code)) {
        this.popup?.remove();
        this.props.onDrill?.(code);
      }
    });
    map.on("mouseenter", ids.bubble, () => {
      map.getCanvas().style.cursor = "pointer";
    });
    map.on("dblclick", ids.fill, (event) => {
      const code = event.features?.[0]?.properties?.code;

      window.clearTimeout(this.clickTimer);
      if (typeof code === "string" && this.regionsByCode().has(code)) {
        this.popup?.remove();
        this.props.onDrill?.(code);
      }
    });
    map.on("moveend", () => {
      this.isCameraMove = false;
    });
    // Every zoom the map did not make itself is the person's: the wheel,
    // a pinch, the + and - buttons.
    // Two right clicks in quick succession back out one level.
    map.on("contextmenu", () => {
      const now = Date.now();

      if (now - this.lastRightClick < doubleClickWait + 140) {
        this.lastRightClick = 0;
        this.popup?.remove();
        this.props.onDrillUp?.();

        return;
      }
      this.lastRightClick = now;
    });
    map.on("zoomend", () => {
      if (this.isCameraMove) return;
      const bounds = map.getBounds();
      const latitude = (map.getCenter().lat * Math.PI) / 180;

      this.props.onUserZoom?.(
        (bounds.getEast() - bounds.getWest()) * 111_320 * Math.cos(latitude),
      );
    });
    this.popup = new Popup({
      closeButton: false,
      closeOnClick: false,
      offset: 14,
      maxWidth: "320px",
    });
    // A move from a drag, wheel or button carries the event behind it.
    map.on("movestart", (event) => {
      if ("originalEvent" in event && event.originalEvent) {
        this.hasUserMoved = true;
      }
    });
    // The camera is placed for the map's size: until the person moves it,
    // a new size (the page still laying out) places it again.
    this.resizeObserver = new ResizeObserver(() => {
      map.resize();
      if (this.hasCamera && !this.hasUserMoved) this.moveCamera(false);
    });
    this.resizeObserver.observe(container);
    this.showLayer();
    this.updateMarkers();
  }

  // The labelled pins, redrawn only when what they say or mark changes.
  private updateMarkers() {
    const map = this.map;
    const markers = this.props.markers ?? [];
    const key = JSON.stringify(markers);

    if (!map || key === this.topMarkersKey) return;
    this.topMarkersKey = key;
    this.topMarkers.forEach((marker) => marker.remove());
    this.topMarkers = markers.map((marker) =>
      new Marker({ element: topMarkerElement(marker.lines), anchor: "bottom" })
        .setLngLat(marker.point)
        .addTo(map),
    );
  }

  componentDidUpdate(previous: SourceMapRendererProps) {
    const props = this.props;

    this.updateMarkers();
    this.schedule({
      bubbles: previous.drillable !== props.drillable,
      outlines: outlineKey(previous.outlines) !== outlineKey(props.outlines),
      layer:
        previous.layer?.key !== props.layer?.key ||
        previous.failed !== props.failed,
      data:
        previous.regions !== props.regions ||
        previous.language !== props.language,
      selection: previous.selectedCode !== props.selectedCode,
      basemap: previous.basemap !== props.basemap,
      camera: previous.focus.id !== props.focus.id,
    });
  }

  // Redrawing thousands of subdistricts takes a moment, so it waits until
  // the page has painted: the button or list item just picked updates at
  // once, with a note on the map until it catches up. Work asked for
  // meanwhile is merged.
  private schedule(work: PendingWork) {
    const pending = this.pending;

    (Object.keys(work) as (keyof PendingWork)[]).forEach((key) => {
      pending[key] ||= work[key];
    });
    if (!Object.values(pending).some(Boolean)) return;
    if (this.pendingFrame !== undefined) return;
    const areas = pending.layer
      ? (this.props.layer?.shapes.features.length ?? 0)
      : (this.shapes?.codes.length ?? 0);

    if (
      areas > busyAreas &&
      (pending.layer || pending.data) &&
      this.busyRef.current
    ) {
      this.busyRef.current.style.display = "";
    }
    // One frame to paint the page, then the map work just after it.
    this.pendingFrame = requestAnimationFrame(() => {
      this.pendingTimeout = window.setTimeout(() => this.runPending(), 0);
    });
  }

  private runPending() {
    const work = this.pending;

    this.pending = { ...noWork };
    this.pendingFrame = undefined;
    this.pendingTimeout = undefined;
    const map = this.map;

    if (!map) return;
    if (work.basemap) {
      this.isStyleReady = false;
      this.hoveredCode = null;
      // The areas are added back once the new base map loads.
      map.setStyle(basemapStyle(this.props.basemap), { diff: false });
    }
    if (work.outlines) this.installOutlines();
    if (work.bubbles) this.updateBubbles();
    if (work.layer) {
      // A new layer keeps the view (zooming in or out changes the layer)
      // unless the camera was asked to move as well.
      this.showLayer(
        work.camera ||
          !this.hasCamera ||
          this.isCameraUnmet ||
          JSON.stringify(this.props.focus.codes ?? []) !== this.cameraKey,
      );
    } else {
      if (work.data) this.updateData();
      if (work.data || work.selection) this.updateSelection();
      if (work.camera) this.moveCamera();
    }
    this.hideBusyWhenIdle();
  }

  private hideBusyWhenIdle() {
    const hide = () => {
      if (this.busyRef.current) this.busyRef.current.style.display = "none";
    };

    if (this.map && this.isStyleReady) this.map.once("idle", hide);
    else hide();
  }

  componentWillUnmount() {
    window.clearTimeout(this.clickTimer);
    if (this.pendingFrame !== undefined)
      cancelAnimationFrame(this.pendingFrame);
    if (this.pendingTimeout !== undefined) clearTimeout(this.pendingTimeout);
    this.resizeObserver?.disconnect();
    this.resizeObserver = undefined;
    this.pin?.remove();
    this.pin = undefined;
    this.topMarkers.forEach((marker) => marker.remove());
    this.topMarkers = [];
    // A remount (React's dev double mount) draws them again on its new map.
    this.topMarkersKey = "";
    this.popup?.remove();
    this.map?.remove();
    this.map = undefined;
  }

  // Reads the layer's shapes, once per layer, and draws them.
  private showLayer(moveCamera = true) {
    const { failed, layer } = this.props;

    if (failed) {
      this.setState({ status: "error" });

      return;
    }
    if (!layer) {
      this.setState({ status: "loading" });

      return;
    }
    if (this.shapes?.key !== layer.key) {
      const features = layer.shapes.features;

      // The tooltip and hover belong to the areas being replaced.
      this.popup?.remove();
      this.hoveredCode = null;

      this.shapes = {
        key: layer.key,
        features,
        codes: features.map((feature) => feature.properties.name),
        bounds: new Map(
          features.map((feature) => [
            feature.properties.name,
            boundsOf(feature.geometry),
          ]),
        ),
        pins: new Map(
          features.map((feature) => [
            feature.properties.name,
            pinPointOf(feature.geometry),
          ]),
        ),
        names: new Map(
          features.map((feature) => [
            feature.properties.name,
            { th: feature.properties.th, en: feature.properties.en },
          ]),
        ),
      };
    }
    this.installAreas();
    if (moveCamera) this.moveCamera();
    this.setState({ status: "ready" });
  }

  // A new base map has loaded: its names follow the page language, and the
  // areas are added onto it.
  private onStyleLoad() {
    const map = this.map;

    if (!map) return;
    this.isStyleReady = true;
    if (this.props.basemap === "light") {
      localizeLabels(map, this.props.language);
    }
    this.installAreas();
  }

  // Adds the areas' source and layers under the base map's names, or swaps
  // in the current layer's areas where they are already there.
  private installAreas() {
    const map = this.map;

    if (!map || !this.shapes || !this.isStyleReady) return;
    const source = map.getSource<GeoJSONSource>(sourceId);

    if (source) {
      this.updateData();
      this.applyColors();
      this.updateSelection();
      this.installOutlines();
      this.updateBubbles();

      return;
    }
    const before = labelsLayerId(map);

    map.addSource(sourceId, {
      type: "geojson",
      data: this.buildFeatures(),
      promoteId: "code",
    });
    map.addLayer(
      {
        id: ids.fill,
        type: "fill",
        source: sourceId,
        paint: { "fill-color": areaColor },
      },
      before,
    );
    map.addLayer(
      {
        id: ids.line,
        type: "line",
        source: sourceId,
        paint: { "line-color": "rgba(255,255,255,0.85)" },
      },
      before,
    );
    map.addLayer(
      {
        id: ids.selected,
        type: "line",
        source: sourceId,
        filter: ["==", ["get", "code"], ""],
        paint: { "line-width": 3 },
      },
      before,
    );
    this.applyColors();
    this.updateSelection();
    this.installOutlines();
    this.updateBubbles();
  }

  // The outlines drawn now, by key, so a change swaps only what differs.
  private outlineIds: string[] = [];
  private outlinePoints = new Map<string, GeoJSON.FeatureCollection>();

  // Draws the larger areas' borders over the areas (under the selected
  // area's outline), the finer ones thinner, and names the areas of those
  // that ask for labels.
  private installOutlines() {
    const map = this.map;

    if (!map || !this.isStyleReady || !map.getLayer(ids.selected)) return;
    const outlines = this.props.outlines ?? [];
    const isSatellite = this.props.basemap === "satellite";

    this.outlineIds.forEach((id) => {
      if (map.getLayer(`${id}-label`)) map.removeLayer(`${id}-label`);
      if (map.getLayer(id)) map.removeLayer(id);
      if (map.getLayer(`${id}-casing`)) map.removeLayer(`${id}-casing`);
      if (map.getSource(`${id}-points`)) map.removeSource(`${id}-points`);
      if (map.getSource(id)) map.removeSource(id);
    });
    this.outlineIds = outlines.map((outline) => `sm-outline-${outline.key}`);
    outlines.forEach((outline, index) => {
      const id = this.outlineIds[index];
      const ink = isSatellite ? "#ffffff" : "#0f172a";
      const halo = isSatellite ? "#0f172a" : "#ffffff";

      map.addSource(id, {
        type: "geojson",
        data: outline.shapes as unknown as GeoJSON.FeatureCollection,
      });
      // A pale casing under each border lifts it off the coloured areas.
      map.addLayer(
        {
          id: `${id}-casing`,
          type: "line",
          source: id,
          layout: { "line-join": "round", "line-cap": "round" },
          paint: {
            "line-color": halo,
            "line-opacity": 0.9,
            "line-width": outline.width + 2.5,
          },
        },
        ids.selected,
      );
      map.addLayer(
        {
          id,
          type: "line",
          source: id,
          layout: { "line-join": "round", "line-cap": "round" },
          paint: {
            "line-color": ink,
            "line-opacity": 0.95,
            "line-width": outline.width,
            ...(outline.dashed ? { "line-dasharray": [2, 1.5] } : {}),
          },
        },
        ids.selected,
      );
      if (!outline.labelSize) return;
      map.addSource(`${id}-points`, {
        type: "geojson",
        data: this.labelPoints(outline),
      });
      map.addLayer(
        {
          id: `${id}-label`,
          type: "symbol",
          source: `${id}-points`,
          layout: {
            "text-field": ["get", "label"],
            "text-font": ["Noto Sans Regular"],
            "text-size": outline.labelSize,
            "text-max-width": 8,
          },
          paint: {
            "text-color": isSatellite ? "#ffffff" : "#0f172a",
            "text-halo-color": isSatellite ? "#0f172a" : "#ffffff",
            "text-halo-width": 1.6,
          },
        },
        map.getLayer(ids.bubble) ? ids.bubble : undefined,
      );
    });
  }

  // A point in the middle of each area of an outline, with its name in the
  // page language, worked out once per outline.
  private labelPoints(outline: SourceMapOutline) {
    const key = `${outline.key}:${this.props.language}`;
    let points = this.outlinePoints.get(key);

    if (!points) {
      points = {
        type: "FeatureCollection",
        features: outline.shapes.features.map((feature) => ({
          type: "Feature",
          geometry: {
            type: "Point",
            coordinates: pinPointOf(feature.geometry),
          },
          properties: {
            label:
              this.props.language === "th"
                ? feature.properties.th
                : feature.properties.en,
          },
        })),
      };
      this.outlinePoints.set(key, points);
    }

    return points;
  }

  private regionIndex?: {
    regions: SourceMapRegion[];
    byCode: Map<string, SourceMapRegion>;
    min: number;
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
        min: Math.min(...regions.map((region) => region.totalVolumeTon)),
        max:
          this.props.colorScale === "range"
            ? Math.max(...regions.map((region) => region.totalVolumeTon))
            : regions.reduce(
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

  // How far up the colour scale an area is (0 to 1): the square root keeps
  // the many small areas apart from the few large ones; the tooltip has the
  // exact volume.
  private ratioOf(volume: number) {
    const { min, max } = this.getRegionIndex();

    if (this.props.colorScale === "range") {
      return max > min ? (volume - min) / (max - min) : 1;
    }

    return Math.sqrt(Math.max(volume, 0) / max);
  }

  private formatValue(value: number) {
    const { formatValue, language } = this.props;

    return formatValue
      ? formatValue(value)
      : `${integerFormatter.format(value)}${getDictionary(language).charts.tonSuffix}`;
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

  // The areas with what the layers draw from: colour and whether they
  // have data.
  private buildFeatures(): GeoJSON.FeatureCollection {
    const regions = this.regionsByCode();

    return {
      type: "FeatureCollection",
      features: (this.shapes?.features ?? []).map((feature) => {
        const code = feature.properties.name;
        const region = regions.get(code);

        return {
          type: "Feature",
          geometry: feature.geometry,
          properties: {
            code,
            hasData: Boolean(region),
            color: region
              ? volumeColor(this.ratioOf(region.totalVolumeTon))
              : emptyColor,
          },
        };
      }),
    };
  }

  private updateData() {
    const map = this.map;
    const source = map?.getSource<GeoJSONSource>(sourceId);

    if (!map || !source) return;
    source.setData(this.buildFeatures());
    this.updateBubbles();
    if (this.props.basemap === "light" && this.isStyleReady) {
      localizeLabels(map, this.props.language);
    }
  }

  // Areas with data clearly, empty ones only faintly; borders and the
  // selected outline to suit the base map.
  private applyColors() {
    const map = this.map;

    if (!map?.getLayer(ids.fill)) return;
    const isSatellite = this.props.basemap === "satellite";

    map.setPaintProperty(ids.fill, "fill-opacity", [
      "case",
      ["boolean", ["get", "hasData"], false],
      dataOpacity,
      isSatellite ? emptyOpacity / 2 : emptyOpacity,
    ]);
    map.setPaintProperty(
      ids.line,
      "line-width",
      borderWidths[this.shapes?.key ?? ""] ?? 0.6,
    );
    map.setPaintProperty(
      ids.selected,
      "line-color",
      isSatellite ? "#ffffff" : "#0f172a",
    );
  }

  // Whether a map event happened over a bubble.
  private isOnBubble(event: MapLayerMouseEvent) {
    const map = this.map;

    return Boolean(
      map?.getLayer(ids.bubble) &&
        map.queryRenderedFeatures(event.point, { layers: [ids.bubble] }).length,
    );
  }

  // A bubble at each area with data, larger for more volume; fewer areas
  // get larger bubbles, so six regions read as big buttons and hundreds of
  // districts do not cover the map.
  private bubbleFeatures(): GeoJSON.FeatureCollection {
    const regions = this.props.drillable ? this.props.regions : [];
    const pins = this.shapes?.pins;
    const largest = regions.length <= 10 ? 17 : regions.length <= 100 ? 12 : 9;

    return {
      type: "FeatureCollection",
      features: regions.flatMap((region) => {
        const point = pins?.get(region.code);

        if (!point) return [];
        const ratio = Math.sqrt(
          Math.max(region.totalVolumeTon, 0) /
            Math.max(...regions.map((item) => item.totalVolumeTon), 1),
        );

        return [
          {
            type: "Feature" as const,
            geometry: { type: "Point" as const, coordinates: point },
            properties: {
              code: region.code,
              radius: largest * (0.65 + 0.35 * ratio),
              // The magnifier fills a little over half the bubble.
              iconSize: (largest * (0.65 + 0.35 * ratio) * 1.15) / 16,
            },
          },
        ];
      }),
    };
  }

  // Adds the bubbles over everything else, or swaps in the current ones.
  private updateBubbles() {
    const map = this.map;

    if (!map || !this.isStyleReady || !map.getLayer(ids.fill)) return;
    const data = this.bubbleFeatures();
    const source = map.getSource<GeoJSONSource>(bubbleSourceId);

    if (source) {
      source.setData(data);

      return;
    }
    map.addSource(bubbleSourceId, { type: "geojson", data });
    map.addLayer({
      id: ids.bubble,
      type: "circle",
      source: bubbleSourceId,
      paint: {
        "circle-radius": ["get", "radius"],
        "circle-color": bubbleColor,
        "circle-opacity": 0.92,
        "circle-stroke-color": "#ffffff",
        "circle-stroke-width": 1.5,
      },
    });
    // A magnifier on each bubble: drawn here, as a new base map drops
    // the images added to the one before.
    if (!map.hasImage(magnifierImageId)) {
      map.addImage(magnifierImageId, magnifierImage(), { pixelRatio: 4 });
    }
    map.addLayer({
      id: ids.bubblePlus,
      type: "symbol",
      source: bubbleSourceId,
      layout: {
        "icon-image": magnifierImageId,
        "icon-size": ["get", "iconSize"],
        "icon-allow-overlap": true,
        "icon-ignore-placement": true,
      },
    });
  }

  // Outlines the selected area and puts the pin over it.
  private updateSelection() {
    const map = this.map;
    const code = this.props.selectedCode;
    const region = code ? this.regionsByCode().get(code) : undefined;
    const point = code ? this.shapes?.pins.get(code) : undefined;

    if (map?.getLayer(ids.selected)) {
      map.setFilter(ids.selected, [
        "==",
        ["get", "code"],
        region ? (code ?? "") : "",
      ]);
    }
    this.pin?.remove();
    this.pin = undefined;
    if (!map || !code || !region || !point) return;
    const element = pinMarkerElement(region.path ?? [this.nameOf(code)]);

    this.pin = new Marker({ element, anchor: "bottom" })
      .setLngLat(point)
      .addTo(map);
  }

  // The tooltip: an area's name, and its volume where it has one.
  private onHover(event: MapLayerMouseEvent | null) {
    const map = this.map;

    if (!map) return;
    const feature = event?.features?.[0];
    const code = (feature?.properties?.code as string | undefined) ?? null;

    if (code !== this.hoveredCode) {
      if (this.hoveredCode) {
        map.setFeatureState(
          { source: sourceId, id: this.hoveredCode },
          { hover: false },
        );
      }
      if (code) {
        map.setFeatureState({ source: sourceId, id: code }, { hover: true });
      }
      this.hoveredCode = code;
    }
    if (!event || !feature || !code) {
      map.getCanvas().style.cursor = "";
      this.popup?.remove();

      return;
    }
    const region = this.regionsByCode().get(code);

    map.getCanvas().style.cursor = region ? "pointer" : "";
    const content = document.createElement("div");
    const title = document.createElement("b");

    title.textContent = this.nameOf(code);
    content.appendChild(title);
    if (region) {
      content.appendChild(document.createElement("br"));
      content.appendChild(
        document.createTextNode(this.formatValue(region.totalVolumeTon)),
      );
    }
    this.popup?.setLngLat(event.lngLat).setDOMContent(content).addTo(map);
  }

  // Zooms to the focused areas, or back out to the whole country.
  private moveCamera(animate = this.hasCamera) {
    if (!this.map || !this.shapes) return;
    const codes = this.props.focus.codes ?? [];

    this.isCameraUnmet =
      codes.length > 0 && !codes.some((code) => this.shapes?.bounds.has(code));
    this.cameraKey = JSON.stringify(codes);
    this.hasUserMoved = false;
    this.isCameraMove = true;
    moveCamera(this.map, {
      codes: this.props.focus.codes ?? [],
      bounds: this.shapes.bounds,
      pins: this.shapes.pins,
      // Until anything is picked (the first focus), the map shows the area
      // with the most volume, also once a finer layer's shapes arrive.
      // The regions open on the whole country.
      opening:
        this.props.focus.id === 0 && this.shapes.key !== "regions"
          ? this.largestPin()
          : null,
      animate,
      countryPadding: this.props.countryPadding,
    });
    this.hasCamera = true;
  }

  // The pin point of the area with the most volume on the map.
  private largestPin() {
    const largest = this.props.regions
      .filter((region) => this.shapes?.pins.has(region.code))
      .reduce<SourceMapRegion | null>(
        (best, region) =>
          !best || region.totalVolumeTon > best.totalVolumeTon ? region : best,
        null,
      );

    return largest ? (this.shapes?.pins.get(largest.code) ?? null) : null;
  }

  // Matches the map's colours: blue for the least volume, orange for the most.
  private renderLegend() {
    const { colorScale, regions } = this.props;
    const values = regions.map((region) => region.totalVolumeTon);
    const max = Math.max(...values, 0);
    const min =
      colorScale === "range" && values.length ? Math.min(...values) : 0;

    return (
      <div className="pointer-events-none absolute bottom-2 left-2 flex items-stretch gap-2 rounded-lg bg-surface/85 p-2 text-xs font-semibold text-muted shadow-sm backdrop-blur-sm">
        <span
          className="w-2.5 rounded-full"
          style={{
            background: `linear-gradient(to top, ${volumeColors.join(", ")})`,
          }}
        />
        <span className="flex h-28 flex-col justify-between tabular-nums">
          <span>{this.formatValue(max)}</span>
          <span>{this.formatValue(min)}</span>
        </span>
      </div>
    );
  }

  render() {
    const t = getDictionary(this.props.language).pages.purchasing;
    const { status } = this.state;

    return (
      <div className="relative min-w-0" style={{ height: this.props.height }}>
        {/* maplibre's stylesheet makes its container `position: relative`,
            unlayered, so it beats Tailwind's `absolute`: the container fills
            a positioned wrapper by size instead. */}
        <div className="absolute inset-0">
          <div
            ref={this.containerRef}
            className="text-slate-900"
            style={{ width: "100%", height: "100%" }}
          />
        </div>
        {status === "ready" ? this.renderLegend() : null}
        <div
          ref={this.busyRef}
          aria-live="polite"
          className="pointer-events-none absolute top-2 left-1/2 -translate-x-1/2 rounded-lg bg-surface/90 px-3 py-1.5 text-xs font-semibold text-muted shadow-sm backdrop-blur-sm"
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
