"use client";

import type { Ref } from "react";
import type {
  SourceProvince,
  SourceRegion,
} from "@/src/core/domain/areas/sources";
import type { LanguageMode } from "@/src/lib/navigation";
import type { AreaRankItem } from "./areaRankList";
import type { ListLevel, PartEntry, PartRef, SourceMapData } from "./data";

import { Component } from "react";
import { MapPinOff } from "lucide-react";

import { AreaRankList } from "./areaRankList";
import { isPartLevel } from "./data";

import { MaterialLabel } from "@/src/components/ui/materialLabel";
import { partKey } from "@/src/core/domain/areas/sources";
import { getDictionary } from "@/src/i18n/dictionary";
import { integerFormatter } from "@/src/lib/formatters";
import { Button } from "@/src/components/ui/button";

type ProvinceListProps = {
  data: SourceMapData;
  language: LanguageMode;
  selected: SourceProvince | null;
  listRef: Ref<HTMLOListElement>;
  /** Only these provinces (a drilled-in region's), by name. */
  only?: Set<string>;
  onSelect: (province: string) => void;
};

/** Every province, largest first; picking one zooms the map to it. */
export class ProvinceList extends Component<ProvinceListProps> {
  render() {
    const { data, language, only, onSelect, selected } = this.props;
    const provinces = data
      .provinces()
      .filter((province) => !only || only.has(province.name));
    const names = data.names();

    return (
      <AreaRankList
        items={provinces.map(
          (province): AreaRankItem => ({
            key: province.name,
            name: names.province(province.name),
            totalVolumeTon: province.totalVolumeTon,
            isSelected: province === selected,
            onSelect: () => onSelect(province.name),
          }),
        )}
        largest={provinces[0]?.totalVolumeTon ?? 0}
        listRef={this.props.listRef}
        tonUnit={getDictionary(language).charts.tonUnit}
        total={
          only
            ? provinces.reduce(
                (sum, province) => sum + province.totalVolumeTon,
                0,
              )
            : data.total()
        }
      />
    );
  }
}

type RegionListProps = {
  regions: SourceRegion[];
  selected: SourceRegion | undefined;
  language: LanguageMode;
  onSelect: (code: string) => void;
};

/** Every region, largest first; picking one zooms the map to it. */
export class RegionList extends Component<RegionListProps> {
  render() {
    const { language, onSelect, regions, selected } = this.props;

    return (
      <AreaRankList
        items={regions.map(
          (region): AreaRankItem => ({
            key: region.code,
            name: region.name,
            totalVolumeTon: region.totalVolumeTon,
            isSelected: region === selected,
            onSelect: () => onSelect(region.code),
          }),
        )}
        largest={regions[0]?.totalVolumeTon ?? 0}
        tonUnit={getDictionary(language).charts.tonUnit}
        total={regions.reduce((sum, region) => sum + region.totalVolumeTon, 0)}
      />
    );
  }
}

type PartListProps = {
  data: SourceMapData;
  language: LanguageMode;
  // The province whose parts are listed, or null for the whole country's.
  province: SourceProvince | null;
  level: ListLevel;
  // How many of the whole country's parts are shown.
  limit: number;
  // Only the parts of these provinces (a region drilled into), when given.
  only?: Set<string>;
  selectedPart: PartRef | null;
  listRef: Ref<HTMLOListElement>;
  onSelectPart: (part: PartRef) => void;
  onShowMore: () => void;
};

/**
 * The districts, subdistricts or rubber types of a province, or of the whole
 * country (each named with its province, the longest lists a page at a
 * time). Districts and subdistricts can be pinned on the map; one whose name
 * matches nothing on the map says so.
 */
export class PartList extends Component<PartListProps> {
  // One part's row: its name, where it is, and whether it can be pinned.
  private toItem(
    { province: provinceName, part }: PartEntry,
    isCountry: boolean,
  ): AreaRankItem {
    const { data, language, level, selectedPart } = this.props;
    const t = getDictionary(language).pages.purchasing;
    const names = data.names();
    const placement = isPartLevel(level) ? data.placement(level) : null;
    const key = partKey(part);
    const placed =
      provinceName === null
        ? undefined
        : placement?.byProvince.get(provinceName);
    const canPin = Boolean(placed?.has(key));
    const isNotOnMap = Boolean(placed) && part.name !== null && !canPin;
    // Where the part is: its district, and its province when the list
    // covers the whole country.
    const where = [
      level === "subdistrict"
        ? `${t.mapLevelDistrict} ${names.district(provinceName, part.district) ?? t.mapUnknown}`
        : null,
      isCountry && provinceName !== null ? names.province(provinceName) : null,
    ].filter(Boolean);

    return {
      key: `${level}-${provinceName ?? ""}-${key}`,
      name:
        part.name === null ? (
          <span className="text-muted">{t.mapUnknown}</span>
        ) : level === "material" ? (
          <MaterialLabel name={part.name} />
        ) : level === "district" ? (
          names.district(provinceName, part.name)
        ) : (
          names.subdistrict(provinceName, part.district, part.name)
        ),
      detail:
        where.length > 0 || isNotOnMap ? (
          <>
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
          </>
        ) : undefined,
      totalVolumeTon: part.totalVolumeTon,
      isSelected:
        canPin &&
        selectedPart?.province === provinceName &&
        selectedPart.key === key,
      onSelect:
        canPin && provinceName !== null
          ? () => this.props.onSelectPart({ province: provinceName, key })
          : undefined,
    };
  }

  render() {
    const { data, language, level, limit, only, province } = this.props;
    const dictionary = getDictionary(language);
    const t = dictionary.pages.purchasing;
    const isCountry = province === null;
    const all: PartEntry[] = province
      ? {
          district: province.districts,
          subdistrict: province.subdistricts,
          material: province.materials,
        }[level].map((part) => ({ province: province.name, part }))
      : only
        ? data
            .allPartsAt(level)
            .filter(
              (entry) => entry.province !== null && only.has(entry.province),
            )
        : data.allPartsAt(level);
    const entries = isCountry ? all.slice(0, limit) : all;

    if (entries.length === 0) {
      return (
        <p className="grid min-h-32 place-items-center rounded-xl border border-dashed border-separator text-sm font-semibold text-muted">
          {t.mapNoData}
        </p>
      );
    }

    return (
      <AreaRankList
        highlightFirst
        solidBars
        stripeStatic
        footer={
          isCountry && all.length > entries.length ? (
            <Button.Native
              className="w-full rounded-xl border border-dashed border-separator px-3 py-2 text-sm font-semibold text-muted transition-colors hover:border-accent hover:text-accent"
              type="button"
              onClick={this.props.onShowMore}
            >
              {t.mapShowMore(
                integerFormatter.format(entries.length),
                integerFormatter.format(all.length),
              )}
            </Button.Native>
          ) : undefined
        }
        items={entries.map((entry) => this.toItem(entry, isCountry))}
        largest={all[0]?.part.totalVolumeTon ?? 0}
        listRef={this.props.listRef}
        tonUnit={dictionary.charts.tonUnit}
        total={
          province
            ? province.totalVolumeTon
            : only
              ? all.reduce((sum, entry) => sum + entry.part.totalVolumeTon, 0)
              : data.total()
        }
      />
    );
  }
}
