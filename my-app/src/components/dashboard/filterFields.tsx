"use client";

import type {
  DashboardFilter,
  DashboardFilterOptions,
} from "@/src/core/models/filter";
import type { Dictionary } from "@/src/i18n/dictionary";
import type { LanguageMode } from "@/src/lib/navigation";

import { Component } from "react";
import clsx from "clsx";

import { MaterialFilter } from "@/src/components/dashboard/materialFilter";
import {
  Autocomplete,
  type AutocompleteOption,
} from "@/src/components/ui/autocomplete";
import { Button } from "@/src/components/ui/button";
import { DatePicker } from "@/src/components/ui/datePicker";
import { Select } from "@/src/components/ui/select";
import { narrowAreaOptions } from "@/src/lib/dashboard/areas";

const periodPresetMonths = [3, 6, 12];
const emptySelection: string[] = [];

type FilterFieldsProps = {
  language: LanguageMode;
  t: Dictionary["filterShell"];
  options: DashboardFilterOptions;
  filter: DashboardFilter;
  onChange: (patch: Partial<DashboardFilter>) => void;
};

// A multiple choice's keys as a filter value: none chosen is no filter.
const keysOrNone = (keys: string[]) => (keys.length ? keys : undefined);

/**
 * The dashboard filter's fields: factories, rubber types, vendors, the areas
 * (each narrowed by the ones above it), the dates, and quick date ranges.
 */
export class FilterFields extends Component<FilterFieldsProps> {
  // The first day of the last `monthCount` months with data, not before the
  // first day with data.
  private getPresetFrom(monthCount: number) {
    const { dateRange, months } = this.props.options;
    const month = months[Math.max(0, months.length - monthCount)];

    if (!month) return undefined;
    const monthStart = `${month}-01`;

    return dateRange.firstDate && dateRange.firstDate > monthStart
      ? dateRange.firstDate
      : monthStart;
  }

  private isPresetActive(monthCount?: number) {
    const { fromDate, toDate } = this.props.filter;

    if (toDate) return false;

    return monthCount ? fromDate === this.getPresetFrom(monthCount) : !fromDate;
  }

  private renderPresetButton(label: string, monthCount?: number) {
    const isActive = this.isPresetActive(monthCount);

    return (
      <Button.Native
        key={label}
        aria-pressed={isActive}
        className={clsx(
          "h-8 rounded-full border px-3.5 text-xs font-bold transition-colors sm:text-sm",
          isActive
            ? "border-accent bg-accent text-accent-foreground"
            : "border-separator bg-surface text-muted hover:border-accent hover:text-accent",
        )}
        type="button"
        onClick={() =>
          this.props.onChange({
            fromDate: monthCount ? this.getPresetFrom(monthCount) : undefined,
            toDate: undefined,
          })
        }
      >
        {label}
      </Button.Native>
    );
  }

  private renderAutocomplete({
    label,
    selected,
    placeholder,
    options,
    searchPlaceholder,
    onChange,
    isDisabled = false,
  }: {
    label: string;
    selected: string[] | undefined;
    placeholder: string;
    options: AutocompleteOption[];
    searchPlaceholder: string;
    onChange: (keys: string[]) => void;
    isDisabled?: boolean;
  }) {
    return (
      <Autocomplete
        bordered
        borderColor="separator"
        borderRadius="lg"
        className="min-w-0"
        formatMultipleSelection={this.props.t.selectMultiple}
        isDisabled={isDisabled}
        label={label}
        options={options}
        placeholder={placeholder}
        searchPlaceholder={searchPlaceholder}
        selectionMode="multiple"
        triggerClassName="bg-field-background shadow-none"
        value={selected ?? emptySelection}
        variant="primary"
        onChange={(keys) =>
          onChange(Array.isArray(keys) ? keys.map(String) : [])
        }
      />
    );
  }

  render() {
    const { filter, language, onChange, options, t } = this.props;
    const areas = narrowAreaOptions(options, filter);
    const labelled = (
      items: { value: string; label: string; localLabel: string }[],
    ) =>
      items.map((item) => ({
        id: item.value,
        label: language === "th" ? item.localLabel : item.label,
      }));
    const hasProvinces = (filter.provinces ?? []).length > 0;
    const hasDistricts = (filter.districts ?? []).length > 0;

    return (
      <>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
          <Select
            bordered
            borderColor="separator"
            borderRadius="lg"
            className="min-w-0"
            formatMultipleSelection={t.selectMultiple}
            label={t.factoryLabel}
            options={options.factories.map((factory) => ({
              id: factory.value,
              label: factory.label,
            }))}
            placeholder={t.allFactories}
            selectedKeys={filter.factoryCodes ?? []}
            selectionMode="multiple"
            triggerClassName="bg-field-background shadow-none"
            variant="primary"
            onMultiSelectionChange={(keys) =>
              onChange({ factoryCodes: keysOrNone(keys) })
            }
          />
          <MaterialFilter
            formatMultipleSelection={t.selectMultiple}
            label={t.materialLabel}
            materials={options.materials}
            placeholder={t.allMaterials}
            selected={filter.materialDescriptions ?? []}
            onChange={(keys) =>
              onChange({ materialDescriptions: keysOrNone(keys) })
            }
          />
          {this.renderAutocomplete({
            label: t.vendorLabel,
            selected: filter.vendors,
            placeholder: t.allVendors,
            options: options.vendors.map((vendor) => ({
              id: vendor.value,
              label: vendor.label,
              description: vendor.value,
              textValue: `${vendor.label} ${vendor.value}`,
            })),
            searchPlaceholder: t.searchVendor,
            onChange: (keys) => onChange({ vendors: keysOrNone(keys) }),
          })}
          {this.renderAutocomplete({
            label: t.regionLabel,
            selected: filter.regions,
            placeholder: t.allRegions,
            options: labelled(options.regions),
            searchPlaceholder: t.searchRegion,
            onChange: (keys) => onChange({ regions: keysOrNone(keys) }),
          })}
          {this.renderAutocomplete({
            label: t.provinceLabel,
            selected: filter.provinces,
            placeholder: t.allProvinces,
            options: labelled(areas.provinces),
            searchPlaceholder: t.searchProvince,
            onChange: (keys) => onChange({ provinces: keysOrNone(keys) }),
          })}
          {this.renderAutocomplete({
            label: t.districtLabel,
            selected: filter.districts,
            placeholder: hasProvinces ? t.allDistricts : t.selectProvinceFirst,
            options: labelled(areas.districts),
            searchPlaceholder: t.searchDistrict,
            onChange: (keys) => onChange({ districts: keysOrNone(keys) }),
            isDisabled: !hasProvinces,
          })}
          {this.renderAutocomplete({
            label: t.subdistrictLabel,
            selected: filter.subdistricts,
            placeholder: hasDistricts
              ? t.allSubdistricts
              : t.selectDistrictFirst,
            options: labelled(areas.subdistricts),
            searchPlaceholder: t.searchSubdistrict,
            onChange: (keys) => onChange({ subdistricts: keysOrNone(keys) }),
            isDisabled: !hasDistricts,
          })}
          <DatePicker
            label={t.fromDateLabel}
            language={language}
            maxDate={options.dateRange.lastDate}
            minDate={options.dateRange.firstDate}
            placeholder={t.fromDatePlaceholder}
            value={filter.fromDate}
            onChange={(date) => onChange({ fromDate: date })}
          />
          <DatePicker
            label={t.toDateLabel}
            language={language}
            maxDate={options.dateRange.lastDate}
            minDate={options.dateRange.firstDate}
            placeholder={t.toDatePlaceholder}
            value={filter.toDate}
            onChange={(date) => onChange({ toDate: date })}
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="mr-1 text-xs font-semibold text-muted sm:text-sm">
            {t.quickRange}
          </span>
          {periodPresetMonths.map((months) =>
            this.renderPresetButton(t.presetMonths(months), months),
          )}
          {this.renderPresetButton(t.presetAll)}
        </div>
      </>
    );
  }
}
