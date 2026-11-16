"use client";

import type { SourceAreaVolumeModel } from "@/src/core/models/dashboard/provinceMaterialVolume.model";
import type { LanguageMode } from "@/src/lib/navigation";
import type {
  GeoArea,
  GeoPart,
  SourceAreaShare,
  SourceProvince,
} from "@/src/lib/sourceMap";
import type { GeoLevel, GeoShapes } from "@/src/lib/sourceMapGeo";
import type {
  SourceMapFocus,
  SourceMapLayer,
  SourceMapRegion,
  SourceMapView,
} from "@/src/components/purchase/sourceMapRenderer";

import { Component, createRef } from "react";
import dynamic from "next/dynamic";
import clsx from "clsx";
import {
  Box,
  ChartBarStacked,
  ChevronRight,
  Globe,
  Map as MapIcon,
  MapPin,
  MapPinOff,
  Package,
  Signpost,
  Square,
  LocateFixed,
  X,
  ZoomOut,
} from "lucide-react";

import { StackedBarChart } from "@/src/components/charts/stackedBarChart";
import { KpiTile } from "@/src/components/layout/kpiTile";
import { Panel, PanelHeader } from "@/src/components/layout/panel";
import { MaterialLabel } from "@/src/components/ui/materialLabel";
import { getDictionary } from "@/src/i18n/dictionary";
import { buildStackedBarData } from "@/src/lib/chartData";
import { integerFormatter, percentFormatter } from "@/src/lib/formatters";
import {
  matchArea,
  partKey,
  placeParts,
  sourceChartRows,
  sourceRegionChartRows,
  summarizeSourceAreas,
  summarizeSourceRegions,
  type SourceRegion,
} from "@/src/lib/sourceMap";
import { loadGeo } from "@/src/lib/sourceMapGeo";
import { AreaNamer, type AreaNameTable } from "@/src/lib/areaNames";

const SourceMapRenderer = dynamic(
  () =>
    import("@/src/components/purchase/sourceMapRenderer").then(
      (module) => module.SourceMapRenderer,
    ),
  { ssr: false },
);

type Level = "region" | "province" | "district" | "subdistrict" | "material";

/** The levels the map can show below provinces. */
type PartLevel = "district" | "subdistrict";

const isPartLevel = (level: Level): level is PartLevel =>
  level === "district" || level === "subdistrict";

// The shapes each level needs: districts place subdistricts too.
const neededShapes: Record<Level, GeoLevel[]> = {
  region: ["provinces", "regions"],
  province: ["provinces"],
  material: ["provinces"],
  district: ["provinces", "districts"],
  subdistrict: ["provinces", "districts", "subdistricts"],
};

// How many areas the chart shows.
const chartAreas = 15;

const levelIcons = {
  region: Globe,
  province: MapPin,
  district: MapIcon,
  subdistrict: Signpost,
  material: Package,
};

type SourceMapPanelProps = {
  // Thai area names, shown on Thai pages; see `AreaNamer`.
  areaNames: AreaNameTable;
  language: LanguageMode;
  rows: SourceAreaVolumeModel[];
};

/** A district or subdistrict of a province, by its `partKey`. */
type PartRef = { province: string; key: string };

type SourceMapPanelState = {
  // The selected province; null (or one gone from the data) shows the
  // whole country.
  selectedName: string | null;
  // The province the map is zoomed to; null is the whole country.
  focusName: string | null;
  // The region (by code) selected and zoomed to at the region level; null
  // selects the largest and shows the whole country.
  focusRegion: string | null;
  // The district or subdistrict pinned on the map.
  selectedPart: PartRef | null;
  // Moves the camera again whenever it changes.
  cameraId: number;
  level: Level;
  view: SourceMapView;
  // The map, or a stacked bar chart of the largest areas at the same level.
  display: "map" | "chart";
  shapes: Partial<GeoShapes>;
  shapesFailed: boolean;
  // How many rows the whole-country lists show; more on request.
  partLimit: number;
};

/** A district, subdistrict or rubber type, with the province it is in. */
type PartEntry = { province: string | null; part: SourceAreaShare };

// Rows a whole-country list shows at first, and adds per "show more".
const partPage = 100;

/** Every province's districts or subdistricts placed on the country map. */
type PartPlacement = {
  layer: SourceMapLayer;
  regions: SourceMapRegion[];
  // Where each part of a province is, by province name and `partKey`.
  byProvince: Map<string, Map<string, GeoPart>>;
  // The largest part on each area, by its code.
  byCode: Map<string, PartRef>;
  // The codes of every area of each province, by province code.
  codesByProvince: Map<string, string[]>;
};

const switchClass = (isActive: boolean) =>
  clsx(
    "inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-sm font-bold transition-colors",
    isActive
      ? "bg-accent text-accent-foreground shadow-sm"
      : "text-muted hover:bg-accent-soft hover:text-accent",
  );
const toolButtonClass =
  "inline-flex h-9 items-center gap-1.5 rounded-xl border border-separator px-3 text-sm font-bold text-muted transition-colors hover:bg-accent-soft hover:text-accent";
const switchGroupClass =
  "inline-flex w-max max-w-full flex-wrap rounded-xl border border-separator bg-surface-secondary p-1";

type RegionEntry = {
  area: GeoArea;
  name: string;
  path: string[];
  totalVolumeTon: number;
};

// Sums the volumes of the parts placed on the same area (two spellings of
// one subdistrict), named after the largest.
const toRegions = (entries: RegionEntry[]): SourceMapRegion[] => {
  const regions = new Map<string, SourceMapRegion>();

  entries.forEach(({ area, name, path, totalVolumeTon }) => {
    const region = regions.get(area.code);

    if (region) region.totalVolumeTon += totalVolumeTon;
    else
      regions.set(area.code, { code: area.code, name, path, totalVolumeTon });
  });

  return [...regions.values()];
};

const groupByProvince = (areas: GeoPart[]) => {
  const groups = new Map<string, GeoPart[]>();

  areas.forEach((area) => {
    const group = groups.get(area.province) ?? [];

    group.push(area);
    groups.set(area.province, group);
  });

  return groups;
};

// A map (3D or 2D) of Thailand showing where the rubber comes from, by
// province, district or subdistrict, with the selected province's districts,
// subdistricts and rubber types beside it, or every province to zoom to.
export class SourceMapPanel extends Component<
  SourceMapPanelProps,
  SourceMapPanelState
> {
  state: SourceMapPanelState = {
    selectedName: null,
    focusName: null,
    focusRegion: null,
    selectedPart: null,
    cameraId: 0,
    level: "district",
    view: "3d",
    display: "map",
    shapes: {},
    shapesFailed: false,
    partLimit: partPage,
  };

  private provinceListRef = createRef<HTMLOListElement>();
  private partListRef = createRef<HTMLOListElement>();
  private isMounted = false;
  private requestedShapes = new Set<GeoLevel>();

  // Worked out once per input, so the map keeps the same arrays (and does
  // not redraw) while nothing it shows has changed.
  private cachedRows?: SourceAreaVolumeModel[];
  private cachedProvinces: SourceProvince[] = [];
  private cachedPlaces?: {
    provinces: SourceProvince[];
    shapes: GeoShapes["provinces"];
    places: Map<string, GeoArea>;
    regions: SourceMapRegion[];
    layer: SourceMapLayer;
  };
  private cachedRegions?: {
    rows: SourceAreaVolumeModel[];
    language: LanguageMode;
    regions: SourceRegion[];
  };
  private cachedRegionLayer?: {
    regions: SourceRegion[];
    shapes: GeoShapes["regions"];
    layer: SourceMapLayer;
    mapRegions: SourceMapRegion[];
  };
  private cachedEntries = new Map<
    Exclude<Level, "province" | "region">,
    { provinces: SourceProvince[]; entries: PartEntry[] }
  >();
  private cachedParts = new Map<
    PartLevel,
    {
      provinces: SourceProvince[];
      shapes: GeoShapes[GeoLevel][];
      placement: PartPlacement;
    }
  >();

  componentDidMount() {
    this.isMounted = true;
    this.loadShapes();
  }

  componentWillUnmount() {
    this.isMounted = false;
  }

  // Keeps the selected province or part in view in its list when it is
  // picked on the map, scrolling only the list, not the page; and loads the
  // shapes the level shown needs.
  componentDidUpdate(_: SourceMapPanelProps, previous: SourceMapPanelState) {
    if (previous.selectedName !== this.state.selectedName) {
      this.scrollToCurrent(this.provinceListRef.current);
    }
    if (previous.selectedPart !== this.state.selectedPart) {
      this.scrollToCurrent(this.partListRef.current);
    }
    this.loadShapes();
  }

  private scrollToCurrent(list: HTMLOListElement | null) {
    const item = list?.querySelector<HTMLElement>('[aria-current="true"]');

    if (!list || !item) return;
    const top = item.offsetTop - list.offsetTop;

    if (
      top < list.scrollTop ||
      top + item.offsetHeight > list.scrollTop + list.clientHeight
    ) {
      list.scrollTo({
        top: top - list.clientHeight / 2 + item.offsetHeight / 2,
        behavior: "smooth",
      });
    }
  }

  // Each level's shapes are loaded the first time a level needs them.
  private loadShapes() {
    neededShapes[this.state.level].forEach((level) => {
      if (this.requestedShapes.has(level)) return;
      this.requestedShapes.add(level);
      loadGeo(level)
        .then((loaded) => {
          if (!this.isMounted) return;
          this.setState((state) => ({
            shapes: { ...state.shapes, [level]: loaded },
          }));
        })
        .catch(() => {
          this.requestedShapes.delete(level);
          if (this.isMounted && level === "provinces") {
            this.setState({ shapesFailed: true });
          }
        });
    });
  }

  // Summarized once per data set.
  private getProvinces() {
    if (this.cachedRows !== this.props.rows) {
      this.cachedRows = this.props.rows;
      this.cachedProvinces = summarizeSourceAreas(this.props.rows);
    }

    return this.cachedProvinces;
  }

  private cachedNamer?: AreaNamer;

  // Names areas in the page language. The data keeps the English names,
  // which group and place areas; only what is shown is renamed.
  private names() {
    const { areaNames, language } = this.props;

    if (
      this.cachedNamer?.language !== language ||
      this.cachedNamerTable !== areaNames
    ) {
      this.cachedNamer = new AreaNamer(areaNames, language);
      this.cachedNamerTable = areaNames;
    }

    return this.cachedNamer;
  }

  private cachedNamerTable?: AreaNameTable;

  // The regions, summed from their provinces, once per data set.
  private getRegions() {
    const { language, rows } = this.props;
    const cached = this.cachedRegions;

    if (cached?.rows === rows && cached.language === language) {
      return cached.regions;
    }
    const regions = summarizeSourceRegions(rows, language);

    this.cachedRegions = { rows, language, regions };

    return regions;
  }

  private getSelectedRegion() {
    const regions = this.getRegions();

    return (
      regions.find((region) => region.code === this.state.focusRegion) ??
      regions[0]
    );
  }

  // The region map's layer and volumes, once its shapes have loaded.
  private getRegionLayer() {
    const regions = this.getRegions();
    const shapes = this.state.shapes.regions;

    if (!shapes) return null;
    const cached = this.cachedRegionLayer;

    if (cached?.regions === regions && cached.shapes === shapes) return cached;
    this.cachedRegionLayer = {
      regions,
      shapes,
      layer: { key: "regions", shapes },
      mapRegions: regions.map(({ code, name, totalVolumeTon }) => ({
        code,
        name,
        path: [name],
        totalVolumeTon,
      })),
    };

    return this.cachedRegionLayer;
  }

  // The pin's lines for a province, district and subdistrict path, each
  // named by its level ("จ. Surat Thani").
  private labelPath(names: string[]) {
    const t = getDictionary(this.props.language).pages.purchasing;
    const levels = [t.mapPinProvince, t.mapPinDistrict, t.mapPinSubdistrict];

    return names.map((name, index) => `${levels[index]} ${name}`);
  }

  // Selects a region and zooms to it; picking it again zooms back out.
  private selectRegion(code: string) {
    this.setState((state) => ({
      focusRegion: state.focusRegion === code ? null : code,
      cameraId: state.cameraId + 1,
    }));
  }

  // The selected province, or null for the whole country.
  private getSelected() {
    return (
      this.getProvinces().find(
        (province) => province.name === this.state.selectedName,
      ) ?? null
    );
  }

  // Every district, subdistrict or rubber type in the country, largest
  // first; rubber types are summed over the provinces.
  private getAllParts(level: Exclude<Level, "province" | "region">) {
    const provinces = this.getProvinces();
    const cached = this.cachedEntries.get(level);

    if (cached?.provinces === provinces) return cached.entries;
    let entries: PartEntry[];

    if (level === "material") {
      const totals = new Map<string | null, number>();

      provinces.forEach((province) =>
        province.materials.forEach((part) =>
          totals.set(
            part.name,
            (totals.get(part.name) ?? 0) + part.totalVolumeTon,
          ),
        ),
      );
      entries = [...totals].map(([name, totalVolumeTon]) => ({
        province: null,
        part: { name, totalVolumeTon },
      }));
    } else {
      entries = provinces.flatMap((province) =>
        (level === "district" ? province.districts : province.subdistricts).map(
          (part) => ({ province: province.name, part }),
        ),
      );
    }
    entries.sort(
      (first, second) => second.part.totalVolumeTon - first.part.totalVolumeTon,
    );
    this.cachedEntries.set(level, { provinces, entries });

    return entries;
  }

  // Where each province is on the map, by its name in the data, and the
  // province map's layer and regions.
  private getPlaces() {
    const provinces = this.getProvinces();
    const shapes = this.state.shapes.provinces;

    if (!shapes) return null;
    const cached = this.cachedPlaces;

    if (cached?.provinces === provinces && cached.shapes === shapes) {
      return cached;
    }
    const areas = shapes.features.map((feature) => feature.properties);
    const places = new Map<string, GeoArea>();

    provinces.forEach((province) => {
      const area = matchArea(areas, province.local, province.name);

      if (area) places.set(province.name, area);
    });
    this.cachedPlaces = {
      provinces,
      shapes,
      places,
      regions: toRegions(
        provinces.flatMap((province) => {
          const area = places.get(province.name);

          return area
            ? [
                {
                  ...province,
                  area,
                  name: this.names().province(province.name),
                  path: this.labelPath([this.names().province(province.name)]),
                },
              ]
            : [];
        }),
      ),
      layer: { key: "provinces", shapes },
    };

    return this.cachedPlaces;
  }

  // Every province's districts or subdistricts placed on the map, within
  // that province, once the shapes have loaded.
  private getPlacement(level: PartLevel): PartPlacement | null {
    const provinces = this.getProvinces();
    const places = this.getPlaces();
    const { districts, subdistricts } = this.state.shapes;
    const layerShapes = level === "district" ? districts : subdistricts;

    if (!places || !districts || !layerShapes) return null;
    const inputs = [places.shapes, districts, layerShapes];
    const cached = this.cachedParts.get(level);

    if (
      cached?.provinces === provinces &&
      cached.shapes.every((shapes, index) => shapes === inputs[index])
    ) {
      return cached.placement;
    }
    const districtsByProvince = groupByProvince(
      districts.features.map((feature) => feature.properties),
    );
    const layerByProvince =
      level === "district"
        ? districtsByProvince
        : groupByProvince(
            layerShapes.features.map((feature) => feature.properties),
          );
    const byProvince = new Map<string, Map<string, GeoPart>>();
    const byCode = new Map<string, PartRef>();
    const entries: RegionEntry[] = [];
    const t = getDictionary(this.props.language).pages.purchasing;

    provinces.forEach((province) => {
      const code = places.places.get(province.name)?.code;

      if (!code) return;
      const parts =
        level === "district" ? province.districts : province.subdistricts;
      const placed = placeParts(parts, level, {
        districts: districtsByProvince.get(code) ?? [],
        subdistricts:
          level === "subdistrict" ? (layerByProvince.get(code) ?? []) : [],
      });

      byProvince.set(province.name, placed);
      // Largest first, so each area is named after its largest part.
      parts.forEach((part) => {
        const key = partKey(part);
        const area = placed.get(key);

        if (!area || part.name === null) return;
        const names = this.names();
        const districtName = names.district(
          province.name,
          level === "district" ? part.name : part.district,
        );
        const name =
          level === "district"
            ? districtName
            : names.subdistrict(province.name, part.district, part.name);

        entries.push({
          area,
          name: name ?? part.name,
          // Province, district and subdistrict, one line each on the pin.
          path: this.labelPath(
            level === "district"
              ? [names.province(province.name), name ?? part.name]
              : [
                  names.province(province.name),
                  districtName ?? t.mapUnknown,
                  name ?? part.name,
                ],
          ),
          totalVolumeTon: part.totalVolumeTon,
        });
        if (!byCode.has(area.code)) {
          byCode.set(area.code, { province: province.name, key });
        }
      });
    });
    const placement: PartPlacement = {
      layer: { key: level, shapes: layerShapes },
      regions: toRegions(entries),
      byProvince,
      byCode,
      codesByProvince: new Map(
        [...layerByProvince].map(([code, areas]) => [
          code,
          areas.map((area) => area.code),
        ]),
      ),
    };

    this.cachedParts.set(level, { provinces, shapes: inputs, placement });

    return placement;
  }

  // Zooms the map to a province and selects it; null zooms back out to the
  // whole country and its overview.
  private focusOn(name: string | null) {
    this.setState((state) => ({
      selectedName: name,
      partLimit: partPage,
      focusName: name,
      focusRegion: name === null ? null : state.focusRegion,
      selectedPart: null,
      cameraId: state.cameraId + 1,
    }));
  }

  // Pins a district or subdistrict and zooms to it; picking it again unpins
  // it and shows its whole province. The side panel stays on the whole
  // country if it shows that, else it moves to the part's province.
  private selectPart(part: PartRef) {
    this.setState((state) => {
      const isPinned =
        state.selectedPart?.province === part.province &&
        state.selectedPart.key === part.key;

      return {
        selectedName: state.selectedName === null ? null : part.province,
        focusName: part.province,
        selectedPart: isPinned ? null : part,
        cameraId: state.cameraId + 1,
      };
    });
  }

  // A click on an area of the map.
  private selectOnMap = (code: string) => {
    const { level } = this.state;
    const placement = isPartLevel(level) ? this.getPlacement(level) : null;

    if (level === "region") {
      if (this.getRegions().some((region) => region.code === code)) {
        this.selectRegion(code);
      }

      return;
    }
    if (placement) {
      const part = placement.byCode.get(code);

      if (part) this.selectPart(part);

      return;
    }
    const province = [...(this.getPlaces()?.places ?? [])].find(
      ([, area]) => area.code === code,
    );

    if (province) this.focusOn(province[0]);
  };

  private renderMapToolbar() {
    const t = getDictionary(this.props.language).pages.purchasing;
    const displays = [
      { id: "map" as const, label: t.mapDisplayMap, icon: MapIcon },
      { id: "chart" as const, label: t.mapDisplayChart, icon: ChartBarStacked },
    ];
    const views = [
      { id: "3d" as const, label: t.mapView3d, icon: Box },
      { id: "2d" as const, label: t.mapView2d, icon: Square },
    ];
    const isMap = this.state.display === "map";

    return (
      <div className="mb-3 flex min-w-0 flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 flex-wrap gap-2">
          <div
            aria-label={t.mapDisplayLabel}
            className={switchGroupClass}
            role="group"
          >
            {displays.map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                aria-pressed={this.state.display === id}
                className={switchClass(this.state.display === id)}
                type="button"
                onClick={() => this.setState({ display: id })}
              >
                <Icon size={15} strokeWidth={2.3} />
                {label}
              </button>
            ))}
          </div>
          {isMap ? (
            <div
              aria-label={t.mapViewLabel}
              className={switchGroupClass}
              role="group"
            >
              {views.map(({ id, label, icon: Icon }) => (
                <button
                  key={id}
                  aria-pressed={this.state.view === id}
                  className={switchClass(this.state.view === id)}
                  type="button"
                  onClick={() => this.setState({ view: id })}
                >
                  <Icon size={15} strokeWidth={2.3} />
                  {label}
                </button>
              ))}
            </div>
          ) : null}
        </div>
        {isMap ? (
          <div className="flex flex-wrap gap-2">
            {/* Back to the area last zoomed to (or the whole country),
                undoing any rotating, panning and zooming since. */}
            <button
              className={toolButtonClass}
              title={t.mapRecenterHint}
              type="button"
              onClick={() =>
                this.setState((state) => ({ cameraId: state.cameraId + 1 }))
              }
            >
              <LocateFixed size={15} strokeWidth={2.3} />
              {t.mapRecenter}
            </button>
            <button
              className={toolButtonClass}
              type="button"
              onClick={() => this.focusOn(null)}
            >
              <ZoomOut size={15} strokeWidth={2.3} />
              {t.mapShowCountry}
            </button>
          </div>
        ) : null}
      </div>
    );
  }

  // The largest areas at the level chosen (provinces for the province and
  // rubber type levels), each split by rubber type.
  private renderChart() {
    const { language, rows } = this.props;
    const dictionary = getDictionary(language);
    const t = dictionary.pages.purchasing;
    const level =
      isPartLevel(this.state.level) || this.state.level === "region"
        ? this.state.level
        : "province";
    const chartRows =
      level === "region"
        ? sourceRegionChartRows(rows, language)
        : sourceChartRows(rows, level).map((row) => ({
            ...row,
            category: this.names().path(row.category, " — "),
          }));
    const totals = new Map<string, number>();

    chartRows.forEach((row) =>
      totals.set(
        row.category,
        (totals.get(row.category) ?? 0) + row.totalVolumeTon,
      ),
    );
    const topAreas = [...totals]
      .sort(([, first], [, second]) => second - first)
      .slice(0, chartAreas)
      .map(([name]) => name);
    const titles = {
      region: [t.regionTitle, t.regionDescription],
      province: [t.provinceTitle, t.provinceDescription],
      district: [t.districtTitle, t.districtDescription],
      subdistrict: [t.subdistrictTitle, t.subdistrictDescription],
    } as const;
    const [title, description] = titles[level];

    return (
      <div className="min-w-0">
        <h3 className="text-sm font-bold text-foreground">{title}</h3>
        <p className="mb-2 text-xs text-muted">{description(chartAreas)}</p>
        <StackedBarChart
          {...buildStackedBarData(
            chartRows,
            topAreas,
            (row) => row.category,
            (row) => row.materialDescription,
            (row) => row.totalVolumeTon,
          )}
          labelWidth={
            { region: 200, province: 170, district: 270, subdistrict: 370 }[
              level
            ]
          }
          language={language}
          valueSuffix={dictionary.charts.tonSuffix}
        />
      </div>
    );
  }

  // Every province, largest first, with its share of all volume; picking one
  // zooms the map to it.
  private renderProvinces(
    provinces: SourceProvince[],
    selected: SourceProvince | null,
  ) {
    const dictionary = getDictionary(this.props.language);
    const total = provinces.reduce((sum, item) => sum + item.totalVolumeTon, 0);
    const largest = provinces[0]?.totalVolumeTon ?? 0;

    return (
      <ol
        ref={this.provinceListRef}
        className="relative -mx-1 flex max-h-[420px] min-w-0 flex-col gap-1 overflow-y-auto px-1 xl:max-h-none xl:min-h-0 xl:flex-1"
      >
        {provinces.map((province, index) => {
          const isSelected = province === selected;

          return (
            <li key={province.name}>
              <button
                aria-current={isSelected ? "true" : undefined}
                className={clsx(
                  "flex w-full flex-col gap-1.5 rounded-xl border px-3 py-2 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent",
                  isSelected
                    ? "border-accent bg-accent-soft"
                    : "border-transparent hover:border-separator hover:bg-surface-secondary",
                )}
                type="button"
                onClick={() => this.focusOn(province.name)}
              >
                <span className="flex min-w-0 items-start gap-2.5">
                  <span
                    className={clsx(
                      "grid size-6 shrink-0 place-items-center rounded-md text-xs font-bold tabular-nums",
                      isSelected
                        ? "bg-accent text-accent-foreground"
                        : "bg-surface-secondary text-muted",
                    )}
                  >
                    {index + 1}
                  </span>
                  <span
                    className={clsx(
                      "line-clamp-2 min-w-0 flex-1 text-sm leading-snug font-semibold break-words",
                      isSelected ? "text-accent" : "text-foreground",
                    )}
                  >
                    {this.names().province(province.name)}
                  </span>
                  <span className="shrink-0 text-sm font-bold tabular-nums">
                    {percentFormatter.format(
                      total > 0 ? (province.totalVolumeTon / total) * 100 : 0,
                    )}
                    %
                  </span>
                </span>
                <span className="flex items-center gap-2.5 pl-8.5">
                  <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-surface-secondary">
                    <span
                      className={clsx(
                        "block h-full rounded-full",
                        isSelected ? "bg-accent" : "bg-accent/45",
                      )}
                      style={{
                        width: `${largest > 0 ? (province.totalVolumeTon / largest) * 100 : 0}%`,
                      }}
                    />
                  </span>
                  <span className="w-24 shrink-0 text-right text-xs tabular-nums text-muted">
                    {integerFormatter.format(province.totalVolumeTon)}{" "}
                    {dictionary.charts.tonUnit}
                  </span>
                </span>
              </button>
            </li>
          );
        })}
      </ol>
    );
  }

  private renderLevelSwitch() {
    const t = getDictionary(this.props.language).pages.purchasing;
    const labels = {
      region: t.mapLevelRegion,
      province: t.mapLevelProvince,
      district: t.mapLevelDistrict,
      subdistrict: t.mapLevelSubdistrict,
      material: t.mapLevelMaterial,
    };

    return (
      <div
        aria-label={t.mapLevelLabel}
        className={switchGroupClass}
        role="group"
      >
        {(Object.keys(labels) as Level[]).map((level) => {
          const isActive = this.state.level === level;
          const Icon = levelIcons[level];

          return (
            <button
              key={level}
              aria-pressed={isActive}
              className={switchClass(isActive)}
              type="button"
              onClick={() =>
                this.setState({
                  level,
                  selectedPart: null,
                  partLimit: partPage,
                })
              }
            >
              <Icon size={15} strokeWidth={2.3} />
              {labels[level]}
            </button>
          );
        })}
      </div>
    );
  }

  // The parts of the province, largest first: % of the province and a bar
  // relative to the largest part. Districts and subdistricts can be pinned
  // on the map; one whose name matches nothing on the map says so.
  // Every region, largest first, with its share of all volume; picking one
  // zooms the map to it.
  private renderRegions(regions: SourceRegion[], selected: SourceRegion) {
    const dictionary = getDictionary(this.props.language);
    const total = regions.reduce((sum, item) => sum + item.totalVolumeTon, 0);
    const largest = regions[0]?.totalVolumeTon ?? 0;

    return (
      <ol className="-mx-1 flex max-h-[420px] min-w-0 flex-col gap-1 overflow-y-auto px-1 xl:max-h-none xl:min-h-0 xl:flex-1">
        {regions.map((region, index) => {
          const isSelected = region === selected;

          return (
            <li key={region.code}>
              <button
                aria-current={isSelected ? "true" : undefined}
                className={clsx(
                  "flex w-full flex-col gap-1.5 rounded-xl border px-3 py-2 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent",
                  isSelected
                    ? "border-accent bg-accent-soft"
                    : "border-transparent hover:border-separator hover:bg-surface-secondary",
                )}
                type="button"
                onClick={() => this.selectRegion(region.code)}
              >
                <span className="flex min-w-0 items-start gap-2.5">
                  <span
                    className={clsx(
                      "grid size-6 shrink-0 place-items-center rounded-md text-xs font-bold tabular-nums",
                      isSelected
                        ? "bg-accent text-accent-foreground"
                        : "bg-surface-secondary text-muted",
                    )}
                  >
                    {index + 1}
                  </span>
                  <span
                    className={clsx(
                      "min-w-0 flex-1 text-sm leading-snug font-semibold break-words",
                      isSelected ? "text-accent" : "text-foreground",
                    )}
                  >
                    {region.name}
                  </span>
                  <span className="shrink-0 text-sm font-bold tabular-nums">
                    {percentFormatter.format(
                      total > 0 ? (region.totalVolumeTon / total) * 100 : 0,
                    )}
                    %
                  </span>
                </span>
                <span className="flex items-center gap-2.5 pl-8.5">
                  <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-surface-secondary">
                    <span
                      className={clsx(
                        "block h-full rounded-full",
                        isSelected ? "bg-accent" : "bg-accent/45",
                      )}
                      style={{
                        width: `${largest > 0 ? (region.totalVolumeTon / largest) * 100 : 0}%`,
                      }}
                    />
                  </span>
                  <span className="w-24 shrink-0 text-right text-xs tabular-nums text-muted">
                    {integerFormatter.format(region.totalVolumeTon)}{" "}
                    {dictionary.charts.tonUnit}
                  </span>
                </span>
              </button>
            </li>
          );
        })}
      </ol>
    );
  }

  // The selected region: its share, volume, main rubber type and largest
  // province, then every region to pick from.
  private renderRegionDetail() {
    const { language } = this.props;
    const dictionary = getDictionary(language);
    const t = dictionary.pages.purchasing;
    const regions = this.getRegions();
    const region = this.getSelectedRegion();

    if (!region) return null;
    const total = regions.reduce((sum, item) => sum + item.totalVolumeTon, 0);
    const share = (volume: number, of: number) =>
      percentFormatter.format(of > 0 ? (volume / of) * 100 : 0);
    const topMaterial = region.materials[0];
    const topProvince = region.provinces[0];

    return (
      <div className="flex min-w-0 flex-col gap-4 xl:h-full">
        <div className="flex min-w-0 items-center gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent">
            <Globe size={19} />
          </span>
          <div className="min-w-0">
            <p className="text-xs font-semibold text-muted">
              #{regions.indexOf(region) + 1} ·{" "}
              {t.mapShare(share(region.totalVolumeTon, total))}
            </p>
            <h3 className="truncate text-lg font-bold text-foreground">
              {region.name}
            </h3>
          </div>
        </div>
        <div className="grid min-w-0 grid-cols-2 gap-3">
          {/* A region's volume runs to six digits, so it takes the full row. */}
          <div className="col-span-2 min-w-0">
            <KpiTile
              detail={`${t.mapProvinceCount} ${integerFormatter.format(region.provinces.length)} ${t.mapLevelProvince}`}
              label={t.mapVolume}
              unit={dictionary.charts.tonUnit}
              value={integerFormatter.format(region.totalVolumeTon)}
            />
          </div>
          <KpiTile
            hint={topMaterial?.name ?? undefined}
            label={t.mapTopMaterial}
            tone="warning"
            unit={topMaterial ? "%" : undefined}
            value={
              topMaterial
                ? share(topMaterial.totalVolumeTon, region.totalVolumeTon)
                : "-"
            }
          />
          <KpiTile
            hint={this.names().province(topProvince?.name) ?? undefined}
            label={t.mapTopProvince}
            tone="success"
            unit={topProvince ? "%" : undefined}
            value={
              topProvince
                ? share(topProvince.totalVolumeTon, region.totalVolumeTon)
                : "-"
            }
          />
        </div>
        {this.renderLevelSwitch()}
        {this.renderRegions(regions, region)}
      </div>
    );
  }

  // The parts of the selected province, or of the whole country (each
  // named with its province, the longest lists a page at a time).
  private renderParts(
    province: SourceProvince | null,
    level: Exclude<Level, "province" | "region">,
  ) {
    const { language } = this.props;
    const dictionary = getDictionary(language);
    const t = dictionary.pages.purchasing;
    const isCountry = province === null;
    const all: PartEntry[] = province
      ? {
          district: province.districts,
          subdistrict: province.subdistricts,
          material: province.materials,
        }[level].map((part) => ({ province: province.name, part }))
      : this.getAllParts(level);
    const entries = isCountry ? all.slice(0, this.state.partLimit) : all;
    const total = province
      ? province.totalVolumeTon
      : this.getProvinces().reduce((sum, item) => sum + item.totalVolumeTon, 0);
    const largest = all[0]?.part.totalVolumeTon ?? 0;
    const placement = isPartLevel(level) ? this.getPlacement(level) : null;
    const { selectedPart } = this.state;
    const names = this.names();

    if (entries.length === 0) {
      return (
        <p className="grid min-h-32 place-items-center rounded-xl border border-dashed border-separator text-sm font-semibold text-muted">
          {t.mapNoData}
        </p>
      );
    }

    return (
      <ol
        ref={this.partListRef}
        className="-mx-1 flex max-h-[420px] min-w-0 flex-col gap-1 overflow-y-auto px-1 xl:max-h-none xl:min-h-0 xl:flex-1"
      >
        {entries.map(({ province: provinceName, part }, index) => {
          const key = partKey(part);
          const placed =
            provinceName === null
              ? undefined
              : placement?.byProvince.get(provinceName);
          const canPin = Boolean(placed?.has(key));
          const isNotOnMap = Boolean(placed) && part.name !== null && !canPin;
          const isSelected =
            canPin &&
            selectedPart?.province === provinceName &&
            selectedPart.key === key;
          // Where the part is: its district, and its province when the list
          // covers the whole country.
          const where = [
            level === "subdistrict"
              ? `${t.mapLevelDistrict} ${names.district(provinceName, part.district) ?? t.mapUnknown}`
              : null,
            isCountry && provinceName !== null
              ? names.province(provinceName)
              : null,
          ].filter(Boolean);
          const content = (
            <>
              <span className="flex min-w-0 items-start gap-2.5">
                <span
                  className={clsx(
                    "grid size-6 shrink-0 place-items-center rounded-md text-xs font-bold tabular-nums",
                    index === 0 || isSelected
                      ? "bg-accent text-accent-foreground"
                      : "bg-surface-secondary text-muted",
                  )}
                >
                  {index + 1}
                </span>
                <span className="min-w-0 flex-1">
                  <span
                    className={clsx(
                      "line-clamp-2 text-sm leading-snug font-semibold break-words",
                      isSelected ? "text-accent" : "text-foreground",
                    )}
                  >
                    {part.name === null ? (
                      <span className="text-muted">{t.mapUnknown}</span>
                    ) : level === "material" ? (
                      <MaterialLabel name={part.name} />
                    ) : level === "district" ? (
                      names.district(provinceName, part.name)
                    ) : (
                      names.subdistrict(provinceName, part.district, part.name)
                    )}
                  </span>
                  {where.length > 0 || isNotOnMap ? (
                    <span className="flex min-w-0 flex-wrap items-center gap-x-2 text-xs text-muted">
                      {where.length > 0 ? (
                        <span className="truncate">{where.join(" · ")}</span>
                      ) : null}
                      {isNotOnMap ? (
                        <span
                          className="inline-flex items-center gap-1 text-warning"
                          title={t.mapNotOnMapHint}
                        >
                          <MapPinOff size={12} strokeWidth={2.3} />
                          {t.mapNotOnMap}
                        </span>
                      ) : null}
                    </span>
                  ) : null}
                </span>
                <span className="shrink-0 text-sm font-bold tabular-nums">
                  {percentFormatter.format(
                    total > 0 ? (part.totalVolumeTon / total) * 100 : 0,
                  )}
                  %
                </span>
              </span>
              <span className="flex items-center gap-2.5 pl-8.5">
                <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-surface-tertiary">
                  <span
                    className="block h-full rounded-full bg-accent"
                    style={{
                      width: `${largest > 0 ? (part.totalVolumeTon / largest) * 100 : 0}%`,
                    }}
                  />
                </span>
                <span className="w-24 shrink-0 text-right text-xs tabular-nums text-muted">
                  {integerFormatter.format(part.totalVolumeTon)}{" "}
                  {dictionary.charts.tonUnit}
                </span>
              </span>
            </>
          );

          return (
            <li key={`${level}-${provinceName ?? ""}-${key}`}>
              {canPin ? (
                <button
                  aria-current={isSelected ? "true" : undefined}
                  className={clsx(
                    "flex w-full min-w-0 flex-col gap-1.5 rounded-xl border px-3 py-2 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent",
                    isSelected
                      ? "border-accent bg-accent-soft"
                      : "border-transparent hover:border-separator hover:bg-surface-secondary",
                  )}
                  type="button"
                  onClick={() =>
                    provinceName !== null &&
                    this.selectPart({ province: provinceName, key })
                  }
                >
                  {content}
                </button>
              ) : (
                <div
                  className={clsx(
                    "flex min-w-0 flex-col gap-1.5 rounded-xl border border-transparent px-3 py-2",
                    index % 2 === 0 && "bg-surface-secondary/50",
                  )}
                >
                  {content}
                </div>
              )}
            </li>
          );
        })}
        {isCountry && all.length > entries.length ? (
          <li>
            <button
              className="w-full rounded-xl border border-dashed border-separator px-3 py-2 text-sm font-semibold text-muted transition-colors hover:border-accent hover:text-accent"
              type="button"
              onClick={() =>
                this.setState((state) => ({
                  partLimit: state.partLimit + partPage,
                }))
              }
            >
              {t.mapShowMore(
                integerFormatter.format(entries.length),
                integerFormatter.format(all.length),
              )}
            </button>
          </li>
        ) : null}
      </ol>
    );
  }

  // The selected province, or the whole country when none is selected:
  // its volume, main rubber type and how many districts and subdistricts
  // supply it, then the list at the level chosen.
  private renderDetail(
    provinces: SourceProvince[],
    province: SourceProvince | null,
  ) {
    if (this.state.level === "region") return this.renderRegionDetail();
    const { language } = this.props;
    const dictionary = getDictionary(language);
    const t = dictionary.pages.purchasing;
    const total = provinces.reduce((sum, item) => sum + item.totalVolumeTon, 0);
    const share = (volume: number, of: number) =>
      percentFormatter.format(of > 0 ? (volume / of) * 100 : 0);
    const volume = province ? province.totalVolumeTon : total;
    const topMaterial = province
      ? province.materials[0]
      : this.getAllParts("material")[0]?.part;
    const known = (parts: SourceAreaShare[]) =>
      parts.filter((part) => part.name !== null).length;
    const count = (pick: (item: SourceProvince) => SourceAreaShare[]) =>
      province
        ? known(pick(province))
        : provinces.reduce((sum, item) => sum + known(pick(item)), 0);
    // A six-digit volume (the whole country's) takes the full row.
    const wide = volume >= 100000;

    return (
      <div className="flex min-w-0 flex-col gap-4 xl:h-full">
        <div className="flex min-w-0 items-center gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent">
            {province ? <MapPin size={19} /> : <Globe size={19} />}
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold text-muted">
              {province
                ? `#${provinces.indexOf(province) + 1} · ${t.mapShare(share(province.totalVolumeTon, total))}`
                : t.mapCountryHint(integerFormatter.format(provinces.length))}
            </p>
            <h3
              className="truncate text-lg font-bold text-foreground"
              title={this.names().province(province?.name) ?? t.mapCountry}
            >
              {this.names().province(province?.name) ?? t.mapCountry}
            </h3>
          </div>
          {province ? (
            <button
              className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg border border-separator px-2.5 text-xs font-bold text-muted transition-colors hover:bg-accent-soft hover:text-accent"
              type="button"
              onClick={() => this.focusOn(null)}
            >
              <Globe size={14} strokeWidth={2.3} />
              {t.mapCountryBack}
            </button>
          ) : null}
        </div>
        <div className="grid min-w-0 grid-cols-2 gap-3">
          <div className={clsx("min-w-0", wide && "col-span-2")}>
            <KpiTile
              // A full-row volume carries the main rubber type, so the two
              // counts below fill a row of their own.
              detail={
                wide && topMaterial
                  ? `${t.mapTopMaterial}: ${topMaterial.name ?? t.mapUnknown} ${share(topMaterial.totalVolumeTon, volume)}%`
                  : undefined
              }
              label={t.mapVolume}
              unit={dictionary.charts.tonUnit}
              value={integerFormatter.format(volume)}
            />
          </div>
          {wide ? null : (
            <KpiTile
              hint={topMaterial?.name ?? undefined}
              label={t.mapTopMaterial}
              tone="warning"
              unit={topMaterial ? "%" : undefined}
              value={
                topMaterial ? share(topMaterial.totalVolumeTon, volume) : "-"
              }
            />
          )}
          <KpiTile
            label={t.mapDistrictCount}
            tone="success"
            unit={t.mapLevelDistrict}
            value={integerFormatter.format(count((item) => item.districts))}
          />
          <KpiTile
            label={t.mapSubdistrictCount}
            tone="danger"
            unit={t.mapLevelSubdistrict}
            value={integerFormatter.format(count((item) => item.subdistricts))}
          />
        </div>
        {this.renderLevelSwitch()}
        {this.state.level === "province"
          ? this.renderProvinces(provinces, province)
          : this.renderParts(province, this.state.level)}
      </div>
    );
  }

  // What the map shows: the country by province, or by district or
  // subdistrict at those levels (by province while their shapes load), with
  // the pin and the areas to zoom to.
  private getMapContent(selected: SourceProvince | null) {
    const { cameraId, focusName, level, selectedPart } = this.state;
    const places = this.getPlaces();
    const focusCode = focusName ? places?.places.get(focusName)?.code : null;
    const placement = isPartLevel(level) ? this.getPlacement(level) : null;
    const regionLayer = level === "region" ? this.getRegionLayer() : null;

    // By region; by province while the region shapes load.
    if (regionLayer) {
      const { focusRegion } = this.state;

      return {
        layer: regionLayer.layer,
        regions: regionLayer.mapRegions,
        selectedCode: this.getSelectedRegion()?.code ?? null,
        focus: {
          codes: focusRegion ? [focusRegion] : null,
          id: cameraId,
        } satisfies SourceMapFocus,
        pinnedPart: undefined,
      };
    }
    if (placement) {
      const pinned = selectedPart
        ? (placement.byProvince
            .get(selectedPart.province)
            ?.get(selectedPart.key) ?? null)
        : null;

      return {
        layer: placement.layer,
        regions: placement.regions,
        selectedCode: pinned?.code ?? null,
        focus: {
          codes: pinned
            ? [pinned.code]
            : focusCode
              ? (placement.codesByProvince.get(focusCode) ?? null)
              : null,
          id: cameraId,
        } satisfies SourceMapFocus,
        pinnedPart: pinned
          ? placement.regions.find((region) => region.code === pinned.code)
          : undefined,
      };
    }

    return {
      layer: places?.layer ?? null,
      regions: places?.regions ?? [],
      selectedCode: selected
        ? (places?.places.get(selected.name)?.code ?? null)
        : null,
      focus: {
        codes: focusCode ? [focusCode] : null,
        id: cameraId,
      } satisfies SourceMapFocus,
      pinnedPart: undefined,
    };
  }

  // The map, framed in the accent colour while zoomed to a province, with
  // a badge naming it (and the pinned part) and a button back to the whole
  // country.
  private renderMapFrame(
    provinces: SourceProvince[],
    selected: SourceProvince | null,
  ) {
    const { language } = this.props;
    const dictionary = getDictionary(language);
    const t = dictionary.pages.purchasing;
    const focused =
      this.state.level === "region"
        ? this.getRegions().find(
            (region) => region.code === this.state.focusRegion,
          )
        : provinces.find((province) => province.name === this.state.focusName);
    const content = this.getMapContent(selected);
    const pinned = content.pinnedPart;

    return (
      <div
        className={clsx(
          "relative overflow-hidden rounded-xl border-2 transition-colors",
          focused
            ? "border-accent shadow-[0_0_0_4px_var(--accent-soft)]"
            : "border-transparent",
        )}
      >
        <SourceMapRenderer
          failed={this.state.shapesFailed}
          focus={content.focus}
          height={900}
          language={language}
          layer={content.layer}
          regions={content.regions}
          selectedCode={content.selectedCode}
          view={this.state.view}
          onSelect={this.selectOnMap}
        />
        {focused ? (
          <div className="absolute top-2 left-2 flex max-w-[calc(100%-1rem)] items-center gap-2 rounded-lg border border-accent bg-surface/95 py-1.5 pr-1.5 pl-3 shadow-sm backdrop-blur-sm">
            <MapPin
              className="shrink-0 text-accent"
              size={16}
              strokeWidth={2.4}
            />
            <span className="flex min-w-0 items-center gap-1 truncate text-sm">
              <span className="text-muted">{t.mapFocusing}</span>
              <span className="font-bold text-foreground">
                {this.state.level === "region"
                  ? focused.name
                  : this.names().province(focused.name)}
              </span>
              {pinned ? (
                <>
                  <ChevronRight
                    className="shrink-0 text-muted"
                    size={14}
                    strokeWidth={2.4}
                  />
                  <span className="truncate font-bold text-accent">
                    {pinned.name}
                  </span>
                </>
              ) : null}
              <span className="text-muted">
                {" · "}
                {integerFormatter.format(
                  (pinned ?? focused).totalVolumeTon,
                )}{" "}
                {dictionary.charts.tonUnit}
              </span>
            </span>
            <button
              aria-label={t.mapShowCountry}
              className="grid size-7 shrink-0 place-items-center rounded-md text-muted transition-colors hover:bg-accent-soft hover:text-accent"
              title={t.mapShowCountry}
              type="button"
              onClick={() => this.focusOn(null)}
            >
              <X size={15} strokeWidth={2.4} />
            </button>
          </div>
        ) : null}
      </div>
    );
  }

  render() {
    const { language } = this.props;
    const t = getDictionary(language).pages.purchasing;
    const provinces = this.getProvinces();
    const selected = this.getSelected();

    return (
      <Panel>
        <PanelHeader description={t.mapDescription} title={t.mapTitle} />
        {provinces.length > 0 ? (
          <div className="grid min-w-0 grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(340px,420px)]">
            <div className="relative min-w-0">
              {this.renderMapToolbar()}
              {this.state.display === "chart" ? this.renderChart() : null}
              {/* The map stays mounted, hidden at its full size, while the
                  chart shows, so coming back does not rebuild it. */}
              <div
                aria-hidden={this.state.display === "chart"}
                className={clsx(
                  this.state.display === "chart" &&
                    "pointer-events-none invisible absolute inset-x-0 top-0",
                )}
              >
                {this.renderMapFrame(provinces, selected)}
                <p className="mt-2 text-xs text-muted">{t.mapHint}</p>
              </div>
            </div>
            <div className="relative min-w-0 border-t border-separator/60 pt-5 xl:border-t-0 xl:border-l xl:pt-0 xl:pl-5">
              {/* On wide screens the details fill the height the map sets,
                  and their list scrolls within it. */}
              <div className="xl:absolute xl:inset-y-0 xl:right-0 xl:left-5">
                {this.renderDetail(provinces, selected)}
              </div>
            </div>
          </div>
        ) : (
          <p className="grid min-h-48 place-items-center rounded-xl border border-dashed border-separator text-sm font-semibold text-muted">
            {t.mapNoData}
          </p>
        )}
      </Panel>
    );
  }
}
