"use client";

import type { SourceAreaVolumeModel } from "@/src/core/models/purchasing";
import type { AreaNameTable } from "@/src/core/domain/areas/names";
import type { SourceProvince } from "@/src/core/domain/areas/sources";
import type { LanguageMode } from "@/src/lib/navigation";
import type { GeoLevel, GeoShapes } from "@/src/lib/geoShapes";
import type {
  SourceMapBasemap,
  SourceMapFocus,
} from "@/src/components/purchase/sourceMap/renderer";
import type { SourceMapBadge, SourceMapContent } from "./frame";
import type { SourceMapDisplay } from "./controls";

import { Component, createRef } from "react";
import clsx from "clsx";

import { SourceMapChart } from "./chart";
import { SourceMapLevelSwitch, SourceMapToolbar } from "./controls";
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

import { Panel, PanelHeader } from "@/src/components/layout/panel";
import { getDictionary } from "@/src/i18n/dictionary";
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
  // Moves the camera again whenever it changes.
  cameraId: number;
  level: Level;
  basemap: SourceMapBasemap;
  display: SourceMapDisplay;
  shapes: Partial<GeoShapes>;
  shapesFailed: boolean;
  // How many rows the whole-country lists show; more on request.
  partLimit: number;
};

// Rows a whole-country list shows at first, and adds per "show more".
const partPage = 100;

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
    cameraId: 0,
    level: "district",
    basemap: "light",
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
      selectedPart: null,
      cameraId: state.cameraId + 1,
    }));
  };

  private showCountry = () => this.focusOn(null);

  // Selects a region and zooms to it; picking it again zooms back out.
  private selectRegion(code: string) {
    this.setState((state) => ({
      focusRegion: state.focusRegion === code ? null : code,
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

  private setLevel = (level: Level) =>
    this.setState({ level, selectedPart: null, partLimit: partPage });

  // What the map shows: the country by region or province, or by district
  // or subdistrict at those levels (by province while their shapes load),
  // with the pin and the areas to zoom to; and the badge naming the area
  // zoomed to.
  private getMapContent(selected: SourceProvince | null): {
    content: SourceMapContent;
    badge: SourceMapBadge | null;
  } {
    const { cameraId, focusName, focusRegion, level, selectedPart } =
      this.state;
    const names = this.data.names();
    const places = this.data.places();
    const focusCode = focusName ? places?.places.get(focusName)?.code : null;
    const focused = this.data
      .provinces()
      .find((province) => province.name === focusName);
    const focus = (codes: string[] | null): SourceMapFocus => ({
      codes,
      id: cameraId,
    });

    if (level === "region") {
      const regionLayer = this.data.regionLayer();
      const region = this.data
        .regions()
        .find((item) => item.code === focusRegion);

      if (regionLayer) {
        return {
          content: {
            layer: regionLayer.layer,
            regions: regionLayer.regions,
            selectedCode: this.getSelectedRegion()?.code ?? null,
            focus: focus(focusRegion ? [focusRegion] : null),
          },
          badge: region
            ? { name: region.name, totalVolumeTon: region.totalVolumeTon }
            : null,
        };
      }
    }
    const provinceBadge = (pinned?: {
      name: string;
      totalVolumeTon: number;
    }): SourceMapBadge | null =>
      focused
        ? {
            name: names.province(focused.name),
            pinnedName: pinned?.name,
            totalVolumeTon: (pinned ?? focused).totalVolumeTon,
          }
        : null;
    const placement = isPartLevel(level) ? this.data.placement(level) : null;

    if (placement) {
      const pinned = selectedPart
        ? (placement.byProvince
            .get(selectedPart.province)
            ?.get(selectedPart.key) ?? null)
        : null;
      const pinnedRegion = pinned
        ? placement.regions.find((region) => region.code === pinned.code)
        : undefined;

      return {
        content: {
          layer: placement.layer,
          regions: placement.regions,
          selectedCode: pinned?.code ?? null,
          focus: focus(
            pinned
              ? [pinned.code]
              : focusCode
                ? (placement.codesByProvince.get(focusCode) ?? null)
                : null,
          ),
        },
        badge: provinceBadge(pinnedRegion),
      };
    }

    return {
      content: {
        layer: places?.layer ?? null,
        regions: places?.regions ?? [],
        selectedCode: selected
          ? (places?.places.get(selected.name)?.code ?? null)
          : null,
        focus: focus(focusCode ? [focusCode] : null),
      },
      badge: level === "region" ? null : provinceBadge(),
    };
  }

  // Beside the map: the summary of what is selected (the whole country, a
  // province or a region), the level switch and the list at that level.
  private renderDetail(selected: SourceProvince | null) {
    const { language } = this.props;
    const { level } = this.state;
    const region = level === "region" ? this.getSelectedRegion() : undefined;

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
            language={language}
            names={this.data.names()}
            province={selected}
            provinces={this.data.provinces()}
            onShowCountry={this.showCountry}
          />
        )}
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
            province={selected}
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
    const { language, rows } = this.props;
    const t = getDictionary(language).pages.purchasing;

    this.syncData();
    const selected = this.getSelected();
    const { badge, content } = this.getMapContent(selected);
    const isChart = this.state.display === "chart";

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
                onBasemapChange={(basemap) => this.setState({ basemap })}
                onDisplayChange={(display) => this.setState({ display })}
                onRecenter={() =>
                  this.setState((state) => ({ cameraId: state.cameraId + 1 }))
                }
                onShowCountry={this.showCountry}
              />
              {isChart ? (
                <SourceMapChart
                  language={language}
                  level={this.state.level}
                  names={this.data.names()}
                  rows={rows}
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
                  onSelect={this.selectOnMap}
                  onShowCountry={this.showCountry}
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
