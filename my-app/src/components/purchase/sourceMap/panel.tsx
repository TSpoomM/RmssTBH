"use client";

import type { SourceAreaVolumeModel } from "@/src/core/models/purchasing";
import type { AreaNameTable } from "@/src/core/domain/areas/names";
import type { SourceProvince } from "@/src/core/domain/areas/sources";
import type { LanguageMode } from "@/src/lib/navigation";
import type { GeoLevel, GeoShapes } from "@/src/lib/geoShapes";
import type {
  SourceMapBasemap,
  SourceMapFocus,
  SourceMapMarker,
  SourceMapOutline,
} from "@/src/components/purchase/sourceMap/renderer";
import type { SourceMapBadge, SourceMapContent, SourceMapCrumb } from "./frame";
import type { SourceMapDisplay } from "./controls";

import { Component, createRef } from "react";
import clsx from "clsx";

import { SourceMapChart } from "./chart";
import {
  SourceMapLevelStatus,
  SourceMapLevelSwitch,
  SourceMapToolbar,
} from "./controls";
import {
  isPartLevel,
  neededShapes,
  SourceMapData,
  type Level,
  type PartRef,
} from "./data";
import { pinPointOf } from "./bounds";
import { PartList, ProvinceList, RegionList } from "./lists";
import { SourceMapFrame } from "./frame";
import { AreaSummary, RegionSummary } from "./summary";

import { Panel, PanelHeader } from "@/src/components/layout/panel";
import { getThaiRegionForProvince } from "@/src/core/domain/areas/regions";
import {
  partKey,
  provinceKey,
  summarizeSourceAreas,
} from "@/src/core/domain/areas/sources";
import { getDictionary } from "@/src/i18n/dictionary";
import { integerFormatter } from "@/src/lib/formatters";
import { loadGeo } from "@/src/lib/geoShapes";

type SourceMapPanelProps = {
  // Thai area names, shown on Thai pages; see `AreaNamer`.
  areaNames: AreaNameTable;
  language: LanguageMode;
  rows: SourceAreaVolumeModel[];
};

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
  // The region drilled into (double click): only its provinces show.
  regionScope: string | null;
  // The district drilled into (by its code on the map): the map zooms to
  // its subdistricts.
  focusDistrict: string | null;
  // Moves the camera again whenever it changes.
  cameraId: number;
  level: Level;
  basemap: SourceMapBasemap;
  display: SourceMapDisplay;
  // Whether each region's top province is pinned.
  showTopPins: boolean;
  shapes: Partial<GeoShapes>;
  shapesFailed: boolean;
  // How many rows the whole-country lists show; more on request.
  partLimit: number;
};

// Where the top-province pins' on/off choice is kept in the browser.
const topPinsStorageKey = "rmss.sourceMap.topPins";

// Rows a whole-country list shows at first, and adds per "show more".
const partPage = 100;

// Districts written in capitals or with extra spaces are the same district.
const nameKey = (name: string | null) =>
  name === null ? null : name.trim().toLowerCase().replace(/\s+/g, " ");

/**
 * How far the map is drilled in by its bubbles: 0 is the whole country,
 * 1 a region's provinces, 2 a province's districts, 3 a district's
 * subdistricts.
 */
type DrillDepth = 0 | 1 | 2 | 3;

// What is reset whenever the map drills in or out.
const freshDrill = {
  selectedPart: null,
  partLimit: partPage,
};

// A map (over a light or satellite base map) of Thailand showing where the rubber comes from, by
// region, province, district or subdistrict, beside the whole country's or
// the selected province's areas and rubber types. The panel keeps what is
// selected and shown; `SourceMapData` works out the areas, and the
// components beside this file draw them.
export class SourceMapPanel extends Component<
  SourceMapPanelProps,
  SourceMapPanelState
> {
  state: SourceMapPanelState = {
    selectedName: null,
    focusName: null,
    focusRegion: null,
    selectedPart: null,
    regionScope: null,
    focusDistrict: null,
    cameraId: 0,
    level: "region",
    basemap: "light",
    showTopPins: true,
    display: "map",
    shapes: {},
    shapesFailed: false,
    partLimit: partPage,
  };

  private data = new SourceMapData();
  private provinceListRef = createRef<HTMLOListElement>();
  private partListRef = createRef<HTMLOListElement>();
  private isMounted = false;
  private requestedShapes = new Set<GeoLevel>();

  componentDidMount() {
    this.isMounted = true;
    this.loadShapes();
    // The last choice in this browser; on when there is none (or it cannot
    // be read).
    try {
      if (window.localStorage.getItem(topPinsStorageKey) === "off") {
        this.setState({ showTopPins: false });
      }
    } catch {
      // Storage blocked: keep the default.
    }
  }

  private toggleTopPins = () => {
    const showTopPins = !this.state.showTopPins;

    this.setState({ showTopPins });
    try {
      window.localStorage.setItem(
        topPinsStorageKey,
        showTopPins ? "on" : "off",
      );
    } catch {
      // Storage blocked: the choice lasts until the page closes.
    }
  };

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

  // Hands the current props and shapes to the derived data.
  private syncData() {
    const { areaNames, language, rows } = this.props;
    const t = getDictionary(language).pages.purchasing;

    this.data.update({
      rows,
      areaNames,
      language,
      shapes: this.state.shapes,
      pinLabels: [t.mapPinProvince, t.mapPinDistrict, t.mapPinSubdistrict],
      unknownName: t.mapUnknown,
    });
  }

  // The selected province, or null for the whole country.
  private getSelected() {
    return (
      this.data
        .provinces()
        .find((province) => province.name === this.state.selectedName) ?? null
    );
  }

  private getSelectedRegion() {
    const regions = this.data.regions();

    return (
      regions.find((region) => region.code === this.state.focusRegion) ??
      regions[0]
    );
  }

  // Zooms the map to a province and selects it; null zooms back out to the
  // whole country and its overview.
  private focusOn = (name: string | null) => {
    this.setState((state) => ({
      selectedName: name,
      partLimit: partPage,
      focusName: name,
      focusRegion: name === null ? null : state.focusRegion,
      regionScope: name === null ? null : state.regionScope,
      selectedPart: null,
      focusDistrict: null,
      cameraId: state.cameraId + 1,
    }));
  };

  // Back to the whole country: from a drilled-in area, all the way up to
  // the regions; otherwise the level shown stays and only the selection
  // goes.
  private showCountry = () => {
    if (this.getDepth() > 0) this.drillToCountry();
    else this.focusOn(null);
  };

  /** How far the map is drilled in; see `DrillDepth`. */
  private getDepth(): DrillDepth {
    const { focusDistrict, level, regionScope, selectedName } = this.state;

    if (level === "subdistrict" && focusDistrict && selectedName) return 3;
    if (level === "district" && selectedName) return 2;
    if (level === "province" && regionScope) return 1;

    return 0;
  }

  // The region (by code) a province of the data lies in.
  private regionOf(name: string | null) {
    if (name === null) return null;
    const key = provinceKey(name);

    return (
      this.data
        .regions()
        .find((region) =>
          region.provinces.some(
            (province) =>
              province.name !== null && provinceKey(province.name) === key,
          ),
        )?.code ?? null
    );
  }

  // The whole country by region, as the page opens.
  private drillToCountry = () =>
    this.setState((state) => ({
      ...freshDrill,
      level: "region",
      regionScope: null,
      focusRegion: null,
      selectedName: null,
      focusName: null,
      focusDistrict: null,
      cameraId: state.cameraId + 1,
    }));

  // A region's provinces, within the region's border.
  private drillToRegion = (code: string) =>
    this.setState((state) => ({
      ...freshDrill,
      level: "province",
      regionScope: code,
      focusRegion: code,
      selectedName: null,
      focusName: null,
      focusDistrict: null,
      cameraId: state.cameraId + 1,
    }));

  // A province's districts, within the province's border.
  private drillToProvince = (name: string) =>
    this.setState((state) => ({
      ...freshDrill,
      level: "district",
      regionScope: this.regionOf(name),
      focusRegion: this.regionOf(name),
      selectedName: name,
      focusName: name,
      focusDistrict: null,
      cameraId: state.cameraId + 1,
    }));

  // A district's subdistricts (the district by its code on the map),
  // within the district's border.
  private drillToDistrict = (code: string, province: string) =>
    this.setState((state) => ({
      ...freshDrill,
      level: "subdistrict",
      regionScope: this.regionOf(province),
      focusRegion: this.regionOf(province),
      selectedName: province,
      focusName: province,
      focusDistrict: code,
      cameraId: state.cameraId + 1,
    }));

  // Selects a region and zooms to it; picking it again zooms back out.
  private selectRegion(code: string) {
    this.setState((state) => ({
      focusRegion: state.focusRegion === code ? null : code,
      cameraId: state.cameraId + 1,
    }));
  }

  // Pins a district or subdistrict and zooms to it; picking it again unpins
  // it and shows its whole province. The side panel stays on the whole
  // country if it shows that, else it moves to the part's province. A
  // drilled-in district stays drilled in.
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

    if (level === "region") {
      if (this.data.regions().some((region) => region.code === code)) {
        this.selectRegion(code);
      }

      return;
    }
    const placement = isPartLevel(level) ? this.data.placement(level) : null;

    if (placement) {
      const part = placement.byCode.get(code);

      if (part) this.selectPart(part);

      return;
    }
    const province = [...(this.data.places()?.places ?? [])].find(
      ([, area]) => area.code === code,
    );

    if (province) this.focusOn(province[0]);
  };

  // Another level, over the whole country: what was drilled into or
  // selected goes.
  private setLevel = (level: Level) =>
    this.setState((state) => ({
      ...freshDrill,
      level,
      regionScope: null,
      focusRegion: null,
      selectedName: null,
      focusName: null,
      focusDistrict: null,
      cameraId: state.cameraId + 1,
    }));

  // A click on an area's bubble (or a double click on the area) shows what
  // lies within it, one level down: a region's provinces, a province's
  // districts, a district's subdistricts. A subdistrict has nothing within,
  // so it is selected.
  private drillOnMap = (code: string) => {
    const { level } = this.state;

    if (level === "region") {
      if (this.data.regions().some((region) => region.code === code)) {
        this.drillToRegion(code);
      }

      return;
    }
    if (level === "province") {
      const province = [...(this.data.places()?.places ?? [])].find(
        ([, area]) => area.code === code,
      );

      if (province) this.drillToProvince(province[0]);

      return;
    }
    if (level === "district") {
      const part = this.data.placement("district")?.byCode.get(code);

      if (part) this.drillToDistrict(code, part.province);

      return;
    }
    this.selectOnMap(code);
  };

  // A double right-click backs out one step of the way drilled in: a
  // district to its province, a province to its region, a region to the
  // whole country.
  private drillUp = () => {
    const depth = this.getDepth();
    const { regionScope, selectedName } = this.state;

    if (depth === 3 && selectedName) this.drillToProvince(selectedName);
    else if (depth === 2 && regionScope) this.drillToRegion(regionScope);
    else this.drillToCountry();
  };

  // Leaves a drilled-in area for every area of the country at the same
  // level.
  private clearScope = () =>
    this.setState((state) => ({
      ...freshDrill,
      regionScope: null,
      focusRegion: null,
      selectedName: null,
      focusName: null,
      focusDistrict: null,
      cameraId: state.cameraId + 1,
    }));

  // The district drilled into: its name on the map, and the names the data
  // gives it (two spellings may be placed on the same district).
  private getDrilledDistrict() {
    const { focusDistrict, selectedName, shapes } = this.state;

    if (this.getDepth() !== 3 || !focusDistrict || !selectedName) return null;
    const area = shapes.districts?.features.find(
      (feature) => feature.properties.name === focusDistrict,
    )?.properties;
    const placed = this.data
      .placement("district")
      ?.byProvince.get(selectedName);
    const province = this.data
      .provinces()
      .find((item) => item.name === selectedName);
    const dataNames = new Set(
      (province?.districts ?? []).flatMap((part) =>
        placed?.get(partKey(part))?.code === focusDistrict
          ? [nameKey(part.name)]
          : [],
      ),
    );

    return {
      code: focusDistrict,
      name: area
        ? this.props.language === "th"
          ? area.th
          : area.en
        : focusDistrict,
      dataNames,
    };
  }

  private scopeCache?: {
    rows: SourceAreaVolumeModel[];
    key: string;
    result: SourceAreaVolumeModel[];
  };

  /**
   * The rows of the area drilled into (a region, a province or a district),
   * or every row when nothing is: the chart and the district's summary
   * show only these.
   */
  private getScopedRows() {
    const { rows } = this.props;
    const depth = this.getDepth();
    const { regionScope, selectedName } = this.state;
    const district = depth === 3 ? this.getDrilledDistrict() : null;
    const key = JSON.stringify([
      depth,
      regionScope,
      selectedName,
      district ? [...district.dataNames] : null,
    ]);

    if (this.scopeCache?.rows === rows && this.scopeCache.key === key) {
      return this.scopeCache.result;
    }
    let result = rows;

    if (depth === 1 && regionScope) {
      result = rows.filter(
        (row) =>
          (getThaiRegionForProvince(row.provinceName) ?? "unknown") ===
          regionScope,
      );
    } else if (depth >= 2 && selectedName) {
      const province = provinceKey(selectedName);

      result = rows.filter(
        (row) =>
          provinceKey(row.provinceName) === province &&
          (!district || district.dataNames.has(nameKey(row.districtName))),
      );
    }
    this.scopeCache = { rows, key, result };

    return result;
  }

  // The district drilled into, summed as if it were a province: its
  // volume, subdistricts and rubber types. Named after its province, so
  // its subdistricts are found on the map.
  private getDistrictSummary(): SourceProvince | null {
    const { selectedName } = this.state;

    if (this.getDepth() !== 3 || !selectedName) return null;
    const [summary] = summarizeSourceAreas(this.getScopedRows());

    return summary ? { ...summary, name: selectedName } : null;
  }

  // What the map shows: the country by region or province, or by district
  // or subdistrict at those levels (by province while their shapes load),
  // with the pin and the areas to zoom to. Drilled in, only the areas
  // within the region, province or district drilled into are coloured.
  private getMapContent(selected: SourceProvince | null): SourceMapContent {
    const { cameraId, focusName, focusRegion, level, selectedPart } =
      this.state;
    const depth = this.getDepth();
    const places = this.data.places();
    const focusCode = focusName ? places?.places.get(focusName)?.code : null;
    const focus = (codes: string[] | null): SourceMapFocus => ({
      codes,
      id: cameraId,
    });

    if (level === "region") {
      const regionLayer = this.data.regionLayer();

      if (regionLayer) {
        return {
          outlines: [],
          layer: regionLayer.layer,
          regions: regionLayer.regions,
          // Pinned only once picked, so the bubbles stay clear.
          selectedCode: focusRegion,
          focus: focus(focusRegion ? [focusRegion] : null),
          markers: this.state.showTopPins ? this.getTopMarkers(null) : [],
        };
      }
    }
    const placement = isPartLevel(level) ? this.data.placement(level) : null;

    if (placement) {
      const pinned = selectedPart
        ? (placement.byProvince
            .get(selectedPart.province)
            ?.get(selectedPart.key) ?? null)
        : null;
      // Drilled in: a province's districts, or a district's subdistricts.
      const district = depth === 3 ? this.getDrilledDistrict() : null;
      const scopeCodes = district
        ? (placement.layer?.shapes.features ?? [])
            .filter(
              (feature) =>
                (feature.properties as { district?: string }).district ===
                district.code,
            )
            .map((feature) => feature.properties.name)
        : depth === 2 && focusCode
          ? (placement.codesByProvince.get(focusCode) ?? [])
          : null;
      const inScope = scopeCodes ? new Set(scopeCodes) : null;

      return {
        outlines: this.getOutlines(),
        layer: placement.layer,
        regions: inScope
          ? placement.regions.filter((region) => inScope.has(region.code))
          : placement.regions,
        selectedCode: pinned?.code ?? null,
        focus: focus(
          pinned
            ? [pinned.code]
            : scopeCodes?.length
              ? scopeCodes
              : focusCode
                ? (placement.codesByProvince.get(focusCode) ?? null)
                : null,
        ),
      };
    }

    // A drilled-in region: only its provinces, zoomed to.
    const scope = level === "province" ? this.getRegionScope() : undefined;
    const scopeCodes = scope
      ? new Set(
          [...(places?.places ?? [])]
            .filter(([name]) => scope.names.has(name))
            .map(([, area]) => area.code),
        )
      : null;

    return {
      outlines: this.getOutlines(),
      layer: places?.layer ?? null,
      regions: (places?.regions ?? []).filter(
        (region) => !scopeCodes || scopeCodes.has(region.code),
      ),
      selectedCode: selected
        ? (places?.places.get(selected.name)?.code ?? null)
        : null,
      focus: focus(
        focusCode ? [focusCode] : scopeCodes ? [...scopeCodes] : null,
      ),
      markers: this.state.showTopPins
        ? this.getTopMarkers(scope?.region.code ?? null)
        : [],
    };
  }

  private topMarkerCache?: {
    key: string;
    markers: SourceMapMarker[];
  };

  /**
   * A pin on each region's province with the most volume, named with its
   * region and volume; only `region`'s when one is drilled into. Worked
   * out once per data, shapes and language.
   */
  private getTopMarkers(region: string | null): SourceMapMarker[] {
    const shapes = this.state.shapes.provinces;
    const places = this.data.places();

    if (!shapes || !places) return [];
    const t = getDictionary(this.props.language).pages.purchasing;
    const tonUnit = getDictionary(this.props.language).charts.tonUnit;
    const regions = this.data.regions();
    const key = JSON.stringify([
      region,
      this.props.language,
      regions.map((item) => [item.code, item.provinces[0]?.name]),
      this.data.total(),
    ]);

    if (this.topMarkerCache?.key === key) return this.topMarkerCache.markers;
    const names = this.data.names();
    const provinceNames = new Map(
      this.data
        .provinces()
        .map((province) => [provinceKey(province.name), province.name]),
    );
    const markers = regions.flatMap((item): SourceMapMarker[] => {
      const top = item.provinces[0];

      if ((region && item.code !== region) || !top?.name) return [];
      const name = provinceNames.get(provinceKey(top.name));
      const code = name ? places.places.get(name)?.code : undefined;
      const feature = code
        ? shapes.features.find((entry) => entry.properties.name === code)
        : undefined;

      if (!name || !feature) return [];

      return [
        {
          key: item.code,
          point: pinPointOf(feature.geometry),
          lines: [
            t.mapTopOfRegion(item.name),
            `${t.mapPinProvince} ${names.province(name) ?? name} · ${integerFormatter.format(top.totalVolumeTon)} ${tonUnit}`,
          ],
        },
      ];
    });

    this.topMarkerCache = { key, markers };

    return markers;
  }

  // The way down to what the map shows, each step a link back to it: the
  // whole country, the region, the province and the district drilled into
  // (or the province or region selected), with the volume of the last.
  private getBadge(): SourceMapBadge | null {
    const { focusName, focusRegion, level, selectedPart } = this.state;
    const t = getDictionary(this.props.language).pages.purchasing;
    const names = this.data.names();
    const depth = this.getDepth();
    const regions = this.data.regions();
    const focused = this.data
      .provinces()
      .find((province) => province.name === focusName);
    const crumbs: SourceMapCrumb[] = [
      { label: t.mapCountry, onClick: this.drillToCountry },
    ];
    let volume: number | null = null;

    if (depth === 0) {
      // Selected, not drilled into: a region, or a province.
      const region =
        level === "region"
          ? regions.find((item) => item.code === focusRegion)
          : undefined;

      if (region) {
        crumbs.push({ label: region.name });
        volume = region.totalVolumeTon;
      } else if (focused) {
        crumbs.push({ label: names.province(focused.name) ?? focused.name });
        volume = focused.totalVolumeTon;
      }
    } else {
      const regionCode = this.state.regionScope ?? this.regionOf(focusName);
      const region = regions.find((item) => item.code === regionCode);
      const district = depth === 3 ? this.getDrilledDistrict() : null;

      if (region) {
        crumbs.push({
          label: region.name,
          onClick:
            depth > 1 || focused
              ? () => this.drillToRegion(region.code)
              : undefined,
        });
        volume = region.totalVolumeTon;
      }
      if (focused) {
        crumbs.push({
          label: names.province(focused.name) ?? focused.name,
          onClick:
            depth > 2 ? () => this.drillToProvince(focused.name) : undefined,
        });
        volume = focused.totalVolumeTon;
      }
      if (district) {
        crumbs.push({ label: `${t.mapPinDistrict} ${district.name}` });
        volume = this.getDistrictSummary()?.totalVolumeTon ?? 0;
      }
    }
    if (crumbs.length === 1) return null;
    const placement = isPartLevel(level) ? this.data.placement(level) : null;
    const pinnedArea = selectedPart
      ? placement?.byProvince.get(selectedPart.province)?.get(selectedPart.key)
      : undefined;
    const pinned = pinnedArea
      ? placement?.regions.find((region) => region.code === pinnedArea.code)
      : undefined;

    return {
      crumbs,
      pinnedName: pinned?.name,
      totalVolumeTon: pinned?.totalVolumeTon ?? volume ?? 0,
    };
  }

  // The borders over the areas. Drilled in, only the border of the area
  // drilled into (the region, province or district), bold. Otherwise those
  // of the larger areas the level's areas lie in: regions over provinces;
  // regions and provinces (named) over districts; and the districts too
  // (named) over subdistricts.
  private getOutlines(): SourceMapOutline[] {
    const { level, regionScope, shapes } = this.state;
    const depth = this.getDepth();
    const outlines: SourceMapOutline[] = [];
    const add = (
      key: "regions" | "provinces" | "districts",
      width: number,
      labelSize?: number,
      dashed?: boolean,
    ) => {
      const collection = shapes[key];

      if (collection) {
        outlines.push({ key, shapes: collection, width, labelSize, dashed });
      }
    };
    // One area's border, by its code among `key`'s shapes.
    const addScope = (
      key: "regions" | "provinces" | "districts",
      code: string | null | undefined,
    ) => {
      const collection = shapes[key];
      const features = collection?.features.filter(
        (feature) => feature.properties.name === code,
      );

      if (collection && features?.length) {
        outlines.push({
          key: `scope-${key}-${code}`,
          shapes: { ...collection, features },
          width: 4,
        });
      }
    };

    if (depth === 1) {
      addScope("regions", regionScope);

      return outlines;
    }
    if (depth === 2) {
      const places = this.data.places();

      addScope(
        "provinces",
        places?.places.get(this.state.focusName ?? "")?.code,
      );

      return outlines;
    }
    if (depth === 3) {
      addScope("districts", this.state.focusDistrict);

      return outlines;
    }

    // Each coarser border is thicker; the finest one under subdistricts is
    // dashed, so the three read apart.
    if (level === "region") return outlines;
    add("regions", 4.2);
    if (level === "district") add("provinces", 2.8, 13);
    if (level === "subdistrict") {
      add("provinces", 3, 14);
      add("districts", 1.8, 11, true);
    }

    return outlines;
  }

  // The region drilled into, with the names of its provinces.
  private getRegionScope() {
    const region = this.data
      .regions()
      .find((item) => item.code === this.state.regionScope);

    if (!region) return undefined;
    const keys = new Set(
      region.provinces.flatMap((province) =>
        province.name === null ? [] : [provinceKey(province.name)],
      ),
    );

    return {
      region,
      names: new Set(
        this.data
          .provinces()
          .filter((province) => keys.has(provinceKey(province.name)))
          .map((province) => province.name),
      ),
    };
  }

  // What the map is narrowed to by drilling in, named for the status.
  private getScopeName() {
    const depth = this.getDepth();

    if (depth === 3) return this.getDrilledDistrict()?.name ?? null;
    if (depth === 2) {
      return this.data.names().province(this.state.selectedName) ?? null;
    }
    if (depth === 1) return this.getRegionScope()?.region.name ?? null;

    return null;
  }

  // Beside the map: the summary of what is drilled into or selected (the
  // whole country, a region, a province or a district), the level switch
  // and the list at that level, of only the area drilled into.
  private renderDetail(selected: SourceProvince | null) {
    const { language } = this.props;
    const { level } = this.state;
    const depth = this.getDepth();
    const t = getDictionary(language).pages.purchasing;
    const region =
      level === "region"
        ? this.getSelectedRegion()
        : depth === 1
          ? this.getRegionScope()?.region
          : undefined;
    const district = depth === 3 ? this.getDistrictSummary() : null;
    const districtName = depth === 3 ? this.getDrilledDistrict()?.name : null;

    return (
      <div className="flex min-w-0 flex-col gap-4 xl:h-full">
        {region ? (
          <RegionSummary
            language={language}
            names={this.data.names()}
            region={region}
            regions={this.data.regions()}
          />
        ) : (
          <AreaSummary
            countryTopMaterial={this.data.allPartsAt("material")[0]?.part}
            eyebrow={
              district && selected
                ? `${this.data.names().province(selected.name)} · ${t.mapShare(
                    (selected.totalVolumeTon > 0
                      ? (district.totalVolumeTon / selected.totalVolumeTon) *
                        100
                      : 0
                    ).toFixed(1),
                  )}`
                : undefined
            }
            language={language}
            names={this.data.names()}
            province={district ?? selected}
            provinces={this.data.provinces()}
            title={
              districtName ? `${t.mapPinDistrict} ${districtName}` : undefined
            }
            onShowCountry={this.showCountry}
          />
        )}
        <SourceMapLevelStatus
          language={language}
          level={level}
          scope={this.getScopeName()}
          onClearScope={this.clearScope}
        />
        <SourceMapLevelSwitch
          language={language}
          level={level}
          onChange={this.setLevel}
        />
        {level === "region" ? (
          <RegionList
            language={language}
            regions={this.data.regions()}
            selected={region}
            onSelect={(code) => this.selectRegion(code)}
          />
        ) : level === "province" ? (
          <ProvinceList
            data={this.data}
            language={language}
            listRef={this.provinceListRef}
            only={this.getRegionScope()?.names}
            selected={selected}
            onSelect={this.focusOn}
          />
        ) : (
          <PartList
            data={this.data}
            language={language}
            level={level}
            limit={this.state.partLimit}
            listRef={this.partListRef}
            province={district ?? selected}
            selectedPart={this.state.selectedPart}
            onSelectPart={(part) => this.selectPart(part)}
            onShowMore={() =>
              this.setState((state) => ({
                partLimit: state.partLimit + partPage,
              }))
            }
          />
        )}
      </div>
    );
  }

  render() {
    const { language } = this.props;
    const t = getDictionary(language).pages.purchasing;

    this.syncData();
    const selected = this.getSelected();
    const content = this.getMapContent(selected);
    const badge = this.getBadge();
    const isChart = this.state.display === "chart";
    const { level } = this.state;

    return (
      <Panel>
        <PanelHeader description={t.mapDescription} title={t.mapTitle} />
        {this.data.provinces().length > 0 ? (
          <div className="grid min-w-0 grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(340px,420px)]">
            <div className="relative min-w-0">
              <SourceMapToolbar
                basemap={this.state.basemap}
                display={this.state.display}
                language={language}
                showTopPins={this.state.showTopPins}
                onBasemapChange={(basemap) => this.setState({ basemap })}
                onDisplayChange={(display) => this.setState({ display })}
                onRecenter={() =>
                  this.setState((state) => ({ cameraId: state.cameraId + 1 }))
                }
                onShowCountry={this.drillToCountry}
                onToggleTopPins={this.toggleTopPins}
              />
              {isChart ? (
                <SourceMapChart
                  language={language}
                  level={level}
                  names={this.data.names()}
                  rows={this.getScopedRows()}
                />
              ) : null}
              {/* The map stays mounted, hidden at its full size, while the
                  chart shows, so coming back does not rebuild it. */}
              <div
                aria-hidden={isChart}
                className={clsx(
                  isChart &&
                    "pointer-events-none invisible absolute inset-x-0 top-0",
                )}
              >
                <SourceMapFrame
                  badge={badge}
                  basemap={this.state.basemap}
                  content={content}
                  drillable={
                    level === "region" ||
                    level === "province" ||
                    level === "district"
                  }
                  failed={this.state.shapesFailed}
                  language={language}
                  onDrill={this.drillOnMap}
                  onDrillUp={this.drillUp}
                  onSelect={this.selectOnMap}
                  onShowCountry={this.drillToCountry}
                />
                <p className="mt-2 text-xs text-muted">{t.mapHint}</p>
              </div>
            </div>
            <div className="relative min-w-0 border-t border-separator/60 pt-5 xl:border-t-0 xl:border-l xl:pt-0 xl:pl-5">
              {/* On wide screens the details fill the height the map sets,
                  and their list scrolls within it. */}
              <div className="xl:absolute xl:inset-y-0 xl:right-0 xl:left-5">
                {this.renderDetail(selected)}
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
