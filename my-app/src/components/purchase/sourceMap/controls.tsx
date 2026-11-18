"use client";

import type { LucideIcon } from "lucide-react";
import type { LanguageMode } from "@/src/lib/navigation";
import type { SourceMapBasemap } from "@/src/components/purchase/sourceMap/renderer";
import type { Level } from "./data";

import { Component } from "react";
import clsx from "clsx";
import {
  ChartBarStacked,
  Globe,
  LocateFixed,
  Map as MapIcon,
  MapPin,
  Package,
  Satellite,
  Signpost,
  Sun,
  ZoomOut,
} from "lucide-react";

import { getDictionary } from "@/src/i18n/dictionary";

/** The map, or a stacked bar chart of the largest areas at the same level. */
export type SourceMapDisplay = "map" | "chart";

const switchClass = (isActive: boolean) =>
  clsx(
    "inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-sm font-bold transition-colors",
    isActive
      ? "bg-accent text-accent-foreground shadow-sm"
      : "text-muted hover:bg-accent-soft hover:text-accent",
  );
const toolButtonClass =
  "inline-flex h-9 items-center gap-1.5 rounded-xl border border-separator px-3 text-sm font-bold text-muted transition-colors hover:bg-accent-soft hover:text-accent";

type SwitchOption<Id extends string> = {
  id: Id;
  label: string;
  icon: LucideIcon;
};

type SwitchGroupProps<Id extends string> = {
  label: string;
  options: SwitchOption<Id>[];
  value: Id;
  onChange: (id: Id) => void;
};

/** A row of buttons of which one is on. */
class SwitchGroup<Id extends string> extends Component<SwitchGroupProps<Id>> {
  render() {
    const { label, onChange, options, value } = this.props;

    return (
      <div
        aria-label={label}
        className="inline-flex w-max max-w-full flex-wrap rounded-xl border border-separator bg-surface-secondary p-1"
        role="group"
      >
        {options.map(({ id, label: optionLabel, icon: Icon }) => (
          <button
            key={id}
            aria-pressed={value === id}
            className={switchClass(value === id)}
            type="button"
            onClick={() => onChange(id)}
          >
            <Icon size={15} strokeWidth={2.3} />
            {optionLabel}
          </button>
        ))}
      </div>
    );
  }
}

type SourceMapToolbarProps = {
  language: LanguageMode;
  display: SourceMapDisplay;
  basemap: SourceMapBasemap;
  onDisplayChange: (display: SourceMapDisplay) => void;
  onBasemapChange: (basemap: SourceMapBasemap) => void;
  // Back to the area last zoomed to, undoing any rotating and panning since.
  onRecenter: () => void;
  onShowCountry: () => void;
};

/** Map or chart, the base map, and the camera buttons over the map. */
export class SourceMapToolbar extends Component<SourceMapToolbarProps> {
  render() {
    const { basemap, display, language } = this.props;
    const t = getDictionary(language).pages.purchasing;
    const isMap = display === "map";

    return (
      <div className="mb-3 flex min-w-0 flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 flex-wrap gap-2">
          <SwitchGroup
            label={t.mapDisplayLabel}
            options={[
              { id: "map", label: t.mapDisplayMap, icon: MapIcon },
              { id: "chart", label: t.mapDisplayChart, icon: ChartBarStacked },
            ]}
            value={display}
            onChange={this.props.onDisplayChange}
          />
          {isMap ? (
            <>
              <SwitchGroup
                label={t.mapBasemapLabel}
                options={[
                  { id: "light", label: t.mapBasemapLight, icon: Sun },
                  {
                    id: "satellite",
                    label: t.mapBasemapSatellite,
                    icon: Satellite,
                  },
                ]}
                value={basemap}
                onChange={this.props.onBasemapChange}
              />
            </>
          ) : null}
        </div>
        {isMap ? (
          <div className="flex flex-wrap gap-2">
            <button
              className={toolButtonClass}
              title={t.mapRecenterHint}
              type="button"
              onClick={this.props.onRecenter}
            >
              <LocateFixed size={15} strokeWidth={2.3} />
              {t.mapRecenter}
            </button>
            <button
              className={toolButtonClass}
              type="button"
              onClick={this.props.onShowCountry}
            >
              <ZoomOut size={15} strokeWidth={2.3} />
              {t.mapShowCountry}
            </button>
          </div>
        ) : null}
      </div>
    );
  }
}

const levelIcons: Record<Level, LucideIcon> = {
  region: Globe,
  province: MapPin,
  district: MapIcon,
  subdistrict: Signpost,
  material: Package,
};

type SourceMapLevelSwitchProps = {
  language: LanguageMode;
  level: Level;
  onChange: (level: Level) => void;
};

/** Region, province, district, subdistrict or rubber type. */
export class SourceMapLevelSwitch extends Component<SourceMapLevelSwitchProps> {
  render() {
    const t = getDictionary(this.props.language).pages.purchasing;
    const labels: Record<Level, string> = {
      region: t.mapLevelRegion,
      province: t.mapLevelProvince,
      district: t.mapLevelDistrict,
      subdistrict: t.mapLevelSubdistrict,
      material: t.mapLevelMaterial,
    };

    return (
      <SwitchGroup
        label={t.mapLevelLabel}
        options={(Object.keys(labels) as Level[]).map((level) => ({
          id: level,
          label: labels[level],
          icon: levelIcons[level],
        }))}
        value={this.props.level}
        onChange={this.props.onChange}
      />
    );
  }
}
