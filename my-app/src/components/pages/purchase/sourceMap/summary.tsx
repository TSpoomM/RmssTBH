"use client";

import type { ReactNode } from "react";
import type { AreaNamer } from "@/src/core/domain/areas/names";
import type {
  SourceAreaShare,
  SourceProvince,
  SourceRegion,
} from "@/src/core/domain/areas/sources";
import type { LanguageMode } from "@/src/lib/navigation";

import { Component } from "react";
import clsx from "clsx";
import { Globe, MapPin } from "lucide-react";

import { KpiTile } from "@/src/components/layout/kpiTile";
import { getDictionary } from "@/src/i18n/dictionary";
import { integerFormatter, percentFormatter } from "@/src/lib/formatters";
import { Button } from "@/src/components/ui/button";

const share = (volume: number, of: number) =>
  percentFormatter.format(of > 0 ? (volume / of) * 100 : 0);

// A six-digit volume (a region's, or the whole country's) needs a full row.
const isWide = (volume: number) => volume >= 100000;

type SummaryHeaderProps = {
  icon: ReactNode;
  eyebrow: string;
  title: string;
  action?: ReactNode;
};

/** The icon, rank or count line and name above an area's tiles. */
class SummaryHeader extends Component<SummaryHeaderProps> {
  render() {
    const { action, eyebrow, icon, title } = this.props;

    return (
      <div className="flex min-w-0 items-center gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent">
          {icon}
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-xs font-semibold text-muted">{eyebrow}</p>
          <h3
            className="truncate text-lg font-bold text-foreground"
            title={title}
          >
            {title}
          </h3>
        </div>
        {action}
      </div>
    );
  }
}

type AreaSummaryProps = {
  language: LanguageMode;
  names: AreaNamer;
  provinces: SourceProvince[];
  // The province shown, or null for the whole country.
  province: SourceProvince | null;
  // The country's main rubber type, summed over the provinces.
  countryTopMaterial: SourceAreaShare | undefined;
  /** Names a part of a province (a district) summed as `province`. */
  title?: string;
  eyebrow?: string;
  onShowCountry: () => void;
};

/**
 * The selected province, or the whole country: its share, volume, main
 * rubber type and how many districts and subdistricts supply it.
 */
export class AreaSummary extends Component<AreaSummaryProps> {
  render() {
    const { language, names, province, provinces } = this.props;
    const dictionary = getDictionary(language);
    const t = dictionary.pages.purchasing;
    const total = provinces.reduce((sum, item) => sum + item.totalVolumeTon, 0);
    const volume = province ? province.totalVolumeTon : total;
    const topMaterial = province
      ? province.materials[0]
      : this.props.countryTopMaterial;
    const known = (parts: SourceAreaShare[]) =>
      parts.filter((part) => part.name !== null).length;
    const count = (pick: (item: SourceProvince) => SourceAreaShare[]) =>
      province
        ? known(pick(province))
        : provinces.reduce((sum, item) => sum + known(pick(item)), 0);
    const wide = isWide(volume);

    return (
      <>
        <SummaryHeader
          action={
            province ? (
              <Button.Native
                className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg border border-separator px-2.5 text-xs font-bold text-muted transition-colors hover:bg-accent-soft hover:text-accent"
                type="button"
                onClick={this.props.onShowCountry}
              >
                <Globe size={14} strokeWidth={2.3} />
                {t.mapCountryBack}
              </Button.Native>
            ) : undefined
          }
          eyebrow={
            this.props.eyebrow ??
            (province
              ? `#${provinces.indexOf(province) + 1} · ${t.mapShare(share(province.totalVolumeTon, total))}`
              : t.mapCountryHint(integerFormatter.format(provinces.length)))
          }
          icon={province ? <MapPin size={19} /> : <Globe size={19} />}
          title={
            this.props.title ?? names.province(province?.name) ?? t.mapCountry
          }
        />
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
      </>
    );
  }
}

type RegionSummaryProps = {
  language: LanguageMode;
  names: AreaNamer;
  regions: SourceRegion[];
  region: SourceRegion;
};

/** The selected region: its share, volume, main rubber type and province. */
export class RegionSummary extends Component<RegionSummaryProps> {
  render() {
    const { language, names, region, regions } = this.props;
    const dictionary = getDictionary(language);
    const t = dictionary.pages.purchasing;
    const total = regions.reduce((sum, item) => sum + item.totalVolumeTon, 0);
    const topMaterial = region.materials[0];
    const topProvince = region.provinces[0];

    return (
      <>
        <SummaryHeader
          eyebrow={`#${regions.indexOf(region) + 1} · ${t.mapShare(share(region.totalVolumeTon, total))}`}
          icon={<Globe size={19} />}
          title={region.name}
        />
        <div className="grid min-w-0 grid-cols-2 gap-3">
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
            hint={names.province(topProvince?.name) ?? undefined}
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
      </>
    );
  }
}
