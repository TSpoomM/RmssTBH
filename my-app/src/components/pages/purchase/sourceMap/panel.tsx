"use client";

import type { SourceAreaVolumeModel } from "@/src/core/models/purchasing";
import type { AreaNameTable } from "@/src/core/domain/areas/names";
import type { SourceProvince } from "@/src/core/domain/areas/sources";
import type { LanguageMode } from "@/src/lib/navigation";
import type { GeoLevel } from "@/src/lib/geoShapes";
import type { SourceMapBasemap } from "@/src/components/pages/purchase/sourceMap/renderer";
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
import { PartList, ProvinceList, RegionList } from "./lists";
import { SourceMapFrame } from "./frame";
import { AreaSummary, RegionSummary } from "./summary";
import {
  drillDepth,
  SourceMapView,
  topPinLevel,
  type SourceMapPlace,
} from "./view";

import { Panel, PanelHeader } from "@/src/components/layout/panel";
import { getDictionary } from "@/src/i18n/dictionary";
import { loadGeo } from "@/src/lib/geoShapes";

type SourceMapPanelProps = {
  // Thai area names, shown on Thai pages; see `AreaNamer`.
  areaNames: AreaNameTable;
  language: LanguageMode;
  rows: SourceAreaVolumeModel[];
};

type SourceMapPanelState = SourceMapPlace & {
  basemap: SourceMapBasemap;
  display: SourceMapDisplay;
  shapesFailed: boolean;
  // How many rows the whole-country lists show; more on request.
  partLimit: number;
};

// Where the top-province pins' on/off choice is kept in the browser.
const topPinsStorageKey = "rmss.sourceMap.topPins";

// Rows a whole-country list shows at first, and adds per "show more".
const partPage = 100;

// What is reset whenever the map drills in or out.
const freshDrill = {
  selectedPart: null,
  partLimit: partPage,
};

// A map (over a light or satellite base map) of Thailand showing where the rubber comes from, by
// region, province, district or subdistrict, beside the whole country's or
// the selected province's areas and rubber types. The panel keeps where the
// map is and changes it; `SourceMapData` works out the areas, `SourceMapView`
// (view.ts) what the map shows there, and the components beside this file
// draw them.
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
  private view = new SourceMapView(this.data);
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

  // Each level's shapes are loaded the first time a level needs them; the
  // top pins one level down need that level's shapes too.
  private loadShapes() {
    const pins = this.state.showTopPins ? topPinLevel(this.state) : null;

    [...neededShapes[this.state.level], ...(pins ? [pins] : [])].forEach(
      (level) => {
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
      },
    );
  }

  // Hands the current props, shapes and place to the derived data.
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
    this.view.update({ place: this.state, language, rows });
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

  // A click on a district or subdistrict in the list, as a double click on
  // it on the map: a district shows its subdistricts; a subdistrict has
  // nothing within, so it is pinned.
  private openPart(part: PartRef) {
    if (this.state.level === "district") {
      const code = this.data
        .placement("district")
        ?.byProvince.get(part.province)
        ?.get(part.key)?.code;

      if (code) {
        this.drillToDistrict(code, part.province);

        return;
      }
    }
    this.selectPart(part);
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
      regionScope: this.view.regionOf(name),
      focusRegion: this.view.regionOf(name),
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
      regionScope: this.view.regionOf(province),
      focusRegion: this.view.regionOf(province),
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

  // Another level, within what is selected or drilled into now: a region's
  // provinces, a province's districts or subdistricts, a district's
  // subdistricts; the area itself stays picked. With nothing picked, or
  // nothing the new level can narrow to, the whole country at that level.
  private setLevel = (level: Level) => {
    const { focusDistrict, focusRegion, regionScope, selectedName } =
      this.state;
    const province = selectedName ?? this.state.selectedPart?.province ?? null;
    const region = province
      ? this.view.regionOf(province)
      : (focusRegion ?? regionScope);
    const pinnedDistrict =
      this.state.level === "district" && this.state.selectedPart
        ? (this.data
            .placement("district")
            ?.byProvince.get(this.state.selectedPart.province)
            ?.get(this.state.selectedPart.key)?.code ?? null)
        : null;
    const district = focusDistrict ?? pinnedDistrict;

    if (level === "region") {
      this.setState((state) => ({
        ...freshDrill,
        level,
        regionScope: null,
        focusRegion: region,
        selectedName: null,
        focusName: null,
        focusDistrict: null,
        cameraId: state.cameraId + 1,
      }));

      return;
    }
    // Only a region picked: that region's districts or subdistricts.
    if (isPartLevel(level) && region && !province) {
      this.setState((state) => ({
        ...freshDrill,
        level,
        regionScope: region,
        focusRegion: region,
        selectedName: null,
        focusName: null,
        focusDistrict: null,
        cameraId: state.cameraId + 1,
      }));

      return;
    }
    if (level === "province" && region) {
      this.setState((state) => ({
        ...freshDrill,
        level,
        regionScope: region,
        focusRegion: region,
        selectedName: province,
        focusName: province,
        focusDistrict: null,
        cameraId: state.cameraId + 1,
      }));

      return;
    }
    if (level === "district" && province) {
      this.drillToProvince(province);
      const part = district
        ? this.data.placement("district")?.byCode.get(district)
        : undefined;

      if (part) this.setState({ selectedPart: part });

      return;
    }
    if (level === "subdistrict" && province) {
      if (district) {
        this.drillToDistrict(district, province);

        return;
      }
      this.setState((state) => ({
        ...freshDrill,
        level,
        regionScope: region,
        focusRegion: region,
        selectedName: province,
        focusName: province,
        focusDistrict: null,
        cameraId: state.cameraId + 1,
      }));

      return;
    }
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
  };

  // A double click on an area shows what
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
    const depth = drillDepth(this.state);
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

  // Beside the map: the summary of what is drilled into or selected (the
  // whole country, a region, a province or a district), the level switch
  // and the list at that level, of only the area drilled into.
  private renderDetail(selected: SourceProvince | null) {
    const { language } = this.props;
    const { level } = this.state;
    const depth = this.view.depth();
    const t = getDictionary(language).pages.purchasing;
    const region =
      level === "region"
        ? this.view.selectedRegion()
        : depth === 1
          ? this.view.regionScope()?.region
          : undefined;
    const district = depth === 3 ? this.view.districtSummary() : null;
    const districtName = depth === 3 ? this.view.drilledDistrict()?.name : null;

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
            onShowCountry={this.drillToCountry}
          />
        )}
        <SourceMapLevelStatus
          language={language}
          level={level}
          scope={this.view.scopeName()}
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
            only={this.view.regionScope()?.names}
            selected={selected}
            onSelect={this.drillToProvince}
          />
        ) : (
          <PartList
            data={this.data}
            language={language}
            level={level}
            limit={this.state.partLimit}
            listRef={this.partListRef}
            only={depth === 1 ? this.view.regionScope()?.names : undefined}
            province={district ?? selected}
            selectedPart={this.state.selectedPart}
            onSelectPart={(part) => this.openPart(part)}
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
    const selected = this.view.selected();
    const content = this.view.mapContent(selected);
    const badge = this.view.badge({
      toCountry: this.drillToCountry,
      toRegion: this.drillToRegion,
      toProvince: this.drillToProvince,
    });
    const isChart = this.state.display === "chart";
    const { level } = this.state;

    return (
      <Panel>
        <PanelHeader description={t.mapDescription} title={t.mapTitle} />
        {this.data.provinces().length > 0 ? (
          <div className="grid min-w-0 grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(18.8889rem,23.3333rem)]">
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
                  rows={this.view.scopedRows()}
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
