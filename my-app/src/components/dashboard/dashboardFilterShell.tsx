"use client";

import type {
  DashboardFilter,
  DashboardFilterOptions,
} from "@/src/core/models/dashboard/dashboardFilter.model";
import type { LanguageMode } from "@/src/lib/navigation";

import { Component, createRef, useTransition, type ReactNode } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import clsx from "clsx";
import { SlidersHorizontal, X } from "lucide-react";

import { Button } from "@/src/components/ui/button";
import {
  FilterHeader,
  FilterLoadingToast,
  FilterProgressBar,
} from "@/src/components/dashboard/filterShellParts";
import { DatePicker } from "@/src/components/ui/datePicker";
import { MaterialFilter } from "@/src/components/dashboard/materialFilter";
import { DashboardSelectionContext } from "@/src/components/layout/kpiTile";
import { DashboardNavigationContext } from "@/src/components/ui/dashboardNavigationContext";
import {
  Autocomplete,
  type AutocompleteOption,
} from "@/src/components/ui/autocomplete";
import { Select } from "@/src/components/ui/select";
import { getDictionary, type Dictionary } from "@/src/i18n/dictionary";
import {
  decodeAreaPath,
  encodeAreaPath,
  normalizeRegionAreaSelections,
} from "@/src/lib/areaFilter";
import { getThaiRegionForProvince } from "@/src/lib/thaiRegions";
import {
  buildFilterQuery,
  parseFilterRecord,
  searchParamsToRecord,
} from "@/src/lib/dashboardFilter";

type DashboardFilterShellProps = {
  children: ReactNode;
  language: LanguageMode;
  options: DashboardFilterOptions;
};

type FilterShellComponentProps = DashboardFilterShellProps & {
  filter: DashboardFilter;
  isPending: boolean;
  onApply: (filter: DashboardFilter) => void;
};

type FilterShellComponentState = {
  isAwayFromTop: boolean;
  isOverlayOpen: boolean;
  filter: DashboardFilter;
};

const filterKeys: (keyof DashboardFilter)[] = [
  "factoryCodes",
  "materialDescriptions",
  "vendors",
  "regions",
  "provinces",
  "districts",
  "subdistricts",
  "fromDate",
  "toDate",
];

const periodPresetMonths = [3, 6, 12];
const emptySelection: string[] = [];

class FilterShellComponent extends Component<
  FilterShellComponentProps,
  FilterShellComponentState
> {
  private static countActiveFilters(filter: DashboardFilter) {
    return filterKeys.filter((key) => {
      const value = filter[key];

      return Array.isArray(value) ? value.length > 0 : Boolean(value);
    }).length;
  }
  private topPanelRef = createRef<HTMLElement>();

  state: FilterShellComponentState = {
    isAwayFromTop: false,
    isOverlayOpen: false,
    filter: this.props.filter,
  };

  componentDidMount() {
    window.addEventListener("scroll", this.handleScroll, { passive: true });
    window.addEventListener("resize", this.handleScroll);
    window.addEventListener("keydown", this.handleKeyDown);
    this.handleScroll();
  }

  componentWillUnmount() {
    window.removeEventListener("scroll", this.handleScroll);
    window.removeEventListener("resize", this.handleScroll);
    window.removeEventListener("keydown", this.handleKeyDown);
  }

  private handleScroll = () => {
    const panel = this.topPanelRef.current;

    if (!panel) {
      return;
    }

    const topOffset = window.innerWidth < 1024 ? 56 : 0;
    const isAwayFromTop = panel.getBoundingClientRect().bottom <= topOffset;

    if (isAwayFromTop !== this.state.isAwayFromTop) {
      this.setState({
        isAwayFromTop,
        isOverlayOpen: isAwayFromTop && this.state.isOverlayOpen,
      });
    }
  };

  private handleKeyDown = (event: KeyboardEvent) => {
    if (event.key === "Escape" && this.state.isOverlayOpen) {
      this.setState({ isOverlayOpen: false });
    }
  };

  private toggleOverlay = () => {
    this.setState((state) => ({ isOverlayOpen: !state.isOverlayOpen }));
  };

  componentDidUpdate(prevProps: FilterShellComponentProps) {
    if (
      buildFilterQuery(prevProps.filter) !==
        buildFilterQuery(this.props.filter) &&
      buildFilterQuery(this.state.filter) !==
        buildFilterQuery(this.props.filter)
    ) {
      this.setState({ filter: this.props.filter });
    }
  }

  private getDictionary(): Dictionary["filterShell"] {
    return getDictionary(this.props.language).filterShell;
  }

  private update(patch: Partial<DashboardFilter>) {
    this.setState(
      (state) => {
        const filter = { ...state.filter, ...patch };

        return {
          filter: {
            ...filter,
            ...normalizeRegionAreaSelections(
              filter.regions,
              filter.provinces,
              filter.districts,
              filter.subdistricts,
            ),
          },
        };
      },
      () => {
        this.props.onApply(this.state.filter);
      },
    );
  }

  private handleFactoryChange = (keys: string[]) => {
    this.update({ factoryCodes: keys.length ? keys : undefined });
  };

  private handleMaterialChange = (keys: string[]) => {
    this.update({ materialDescriptions: keys.length ? keys : undefined });
  };

  private handleVendorChange = (keys: string[]) => {
    this.update({ vendors: keys.length ? keys : undefined });
  };

  private handleRegionChange = (keys: string[]) => {
    this.update({ regions: keys.length ? keys : undefined });
  };

  private handleProvinceChange = (keys: string[]) => {
    this.update({ provinces: keys.length ? keys : undefined });
  };

  private handleDistrictChange = (keys: string[]) => {
    this.update({ districts: keys.length ? keys : undefined });
  };

  private handleSubdistrictChange = (keys: string[]) => {
    this.update({ subdistricts: keys.length ? keys : undefined });
  };

  private handleFromChange = (date: string | undefined) => {
    this.update({ fromDate: date });
  };

  private handleToChange = (date: string | undefined) => {
    this.update({ toDate: date });
  };

  private handleReset = () => {
    this.setState({ filter: {} });
    this.props.onApply({});
  };

  private getPresetFrom(monthCount: number) {
    const { months } = this.props.options;

    const month = months[Math.max(0, months.length - monthCount)];
    const firstDate = this.props.options.dateRange.firstDate;

    if (!month) return undefined;
    const monthStart = `${month}-01`;

    return firstDate && firstDate > monthStart ? firstDate : monthStart;
  }

  private applyPreset(monthCount?: number) {
    this.update({
      fromDate: monthCount ? this.getPresetFrom(monthCount) : undefined,
      toDate: undefined,
    });
  }

  private isPresetActive(monthCount?: number) {
    const { fromDate, toDate } = this.state.filter;

    if (toDate) {
      return false;
    }

    return monthCount ? fromDate === this.getPresetFrom(monthCount) : !fromDate;
  }

  private renderMultiSelect(
    label: string,
    selectedKeys: string[] | undefined,
    placeholder: string,
    options: { id: string; label: string }[],
    onChange: (keys: string[]) => void,
  ) {
    return (
      <Select
        bordered
        borderColor="separator"
        borderRadius="lg"
        className="min-w-0"
        formatMultipleSelection={this.getDictionary().selectMultiple}
        label={label}
        options={options}
        placeholder={placeholder}
        selectedKeys={selectedKeys ?? []}
        selectionMode="multiple"
        triggerClassName="bg-field-background shadow-none"
        variant="primary"
        onMultiSelectionChange={onChange}
      />
    );
  }

  private renderAutocomplete(
    label: string,
    selectedKeys: string[] | undefined,
    placeholder: string,
    options: AutocompleteOption[],
    searchPlaceholder: string,
    onChange: (keys: string[]) => void,
    isDisabled = false,
  ) {
    return (
      <Autocomplete
        bordered
        borderColor="separator"
        borderRadius="lg"
        className="min-w-0"
        formatMultipleSelection={this.getDictionary().selectMultiple}
        isDisabled={isDisabled}
        label={label}
        options={options}
        placeholder={placeholder}
        searchPlaceholder={searchPlaceholder}
        selectionMode="multiple"
        triggerClassName="bg-field-background shadow-none"
        value={selectedKeys ?? emptySelection}
        variant="primary"
        onChange={(keys) =>
          onChange(Array.isArray(keys) ? keys.map(String) : [])
        }
      />
    );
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
        onClick={() => this.applyPreset(monthCount)}
      >
        {label}
      </Button.Native>
    );
  }

  private renderFilterPanel(isFloating: boolean) {
    const { isPending, language, options } = this.props;
    const { filter } = this.state;
    const t = this.getDictionary();
    const activeCount = FilterShellComponent.countActiveFilters(filter);
    const selectedRegions = new Set(filter.regions ?? []);
    const provinceOptions = selectedRegions.size
      ? options.provinces.filter((option) =>
          selectedRegions.has(getThaiRegionForProvince(option.value) ?? ""),
        )
      : options.provinces;
    const selectedProvinces = new Set(filter.provinces ?? []);
    const selectedDistricts = new Set(filter.districts ?? []);
    const districtOptions = options.districts.filter((option) => {
      const path = decodeAreaPath(option.value, 2);

      return path && selectedProvinces.has(path[0]);
    });
    const subdistrictOptions = options.subdistricts.filter((option) => {
      const path = decodeAreaPath(option.value, 3);

      return path && selectedDistricts.has(encodeAreaPath(path.slice(0, 2)));
    });

    return (
      <section
        ref={isFloating ? undefined : this.topPanelRef}
        aria-hidden={!isFloating && this.state.isAwayFromTop ? true : undefined}
        aria-label={t.header.title}
        className={clsx(
          "relative flex min-w-0 flex-col gap-4 rounded-2xl border border-accent/30 bg-surface p-3 shadow-[0_8px_24px_rgba(15,36,23,0.12)] sm:p-5",
          isFloating
            ? "max-h-[calc(100dvh-5rem)] w-full overflow-y-auto"
            : "w-full",
        )}
        inert={!isFloating && this.state.isAwayFromTop}
      >
        <div className="flex items-start justify-between gap-2">
          <FilterHeader
            activeCount={activeCount}
            isResetDisabled={activeCount === 0}
            t={t}
            onReset={this.handleReset}
          />
          {isFloating ? (
            <Button.Native
              aria-label={language === "th" ? "ปิดตัวกรอง" : "Close filters"}
              className="grid size-9 shrink-0 place-items-center rounded-lg hover:bg-accent-soft"
              type="button"
              onClick={this.toggleOverlay}
            >
              <X size={18} />
            </Button.Native>
          ) : null}
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {this.renderMultiSelect(
            t.factoryLabel,
            filter.factoryCodes,
            t.allFactories,
            options.factories.map((factory) => ({
              id: factory.value,
              label: factory.label,
            })),
            this.handleFactoryChange,
          )}
          <MaterialFilter
            formatMultipleSelection={t.selectMultiple}
            label={t.materialLabel}
            materials={options.materials}
            placeholder={t.allMaterials}
            selected={filter.materialDescriptions ?? []}
            onChange={this.handleMaterialChange}
          />
          {this.renderAutocomplete(
            t.vendorLabel,
            filter.vendors,
            t.allVendors,
            options.vendors.map((vendor) => ({
              id: vendor.value,
              label: vendor.label,
              description: vendor.value,
              textValue: `${vendor.label} ${vendor.value}`,
            })),
            t.searchVendor,
            this.handleVendorChange,
          )}
          {this.renderAutocomplete(
            t.regionLabel,
            filter.regions,
            t.allRegions,
            options.regions.map((region) => ({
              id: region.value,
              label: language === "th" ? region.localLabel : region.label,
            })),
            t.searchRegion,
            this.handleRegionChange,
          )}
          {this.renderAutocomplete(
            t.provinceLabel,
            filter.provinces,
            t.allProvinces,
            provinceOptions.map((province) => ({
              id: province.value,
              label: language === "th" ? province.localLabel : province.label,
            })),
            t.searchProvince,
            this.handleProvinceChange,
          )}
          {this.renderAutocomplete(
            t.districtLabel,
            filter.districts,
            selectedProvinces.size ? t.allDistricts : t.selectProvinceFirst,
            districtOptions.map((district) => ({
              id: district.value,
              label: language === "th" ? district.localLabel : district.label,
            })),
            t.searchDistrict,
            this.handleDistrictChange,
            selectedProvinces.size === 0,
          )}
          {this.renderAutocomplete(
            t.subdistrictLabel,
            filter.subdistricts,
            selectedDistricts.size ? t.allSubdistricts : t.selectDistrictFirst,
            subdistrictOptions.map((subdistrict) => ({
              id: subdistrict.value,
              label:
                language === "th" ? subdistrict.localLabel : subdistrict.label,
            })),
            t.searchSubdistrict,
            this.handleSubdistrictChange,
            selectedDistricts.size === 0,
          )}
          <DatePicker
            label={t.fromDateLabel}
            language={language}
            maxDate={options.dateRange.lastDate}
            minDate={options.dateRange.firstDate}
            placeholder={t.fromDatePlaceholder}
            value={filter.fromDate}
            onChange={this.handleFromChange}
          />
          <DatePicker
            label={t.toDateLabel}
            language={language}
            maxDate={options.dateRange.lastDate}
            minDate={options.dateRange.firstDate}
            placeholder={t.toDatePlaceholder}
            value={filter.toDate}
            onChange={this.handleToChange}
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

        {isPending ? <FilterProgressBar /> : null}
      </section>
    );
  }

  render() {
    const { children, isPending, language } = this.props;
    const { filter, isAwayFromTop, isOverlayOpen } = this.state;
    const t = this.getDictionary();
    const activeCount = FilterShellComponent.countActiveFilters(filter);

    return (
      <div className="flex min-w-0 flex-col gap-5">
        {this.renderFilterPanel(false)}

        {isAwayFromTop && !isOverlayOpen ? (
          <Button.Native
            aria-expanded={false}
            aria-label={t.header.title}
            className="fixed right-4 top-16 z-40 flex size-12 items-center justify-center rounded-xl border border-accent/30 bg-surface text-accent shadow-lg lg:right-8 lg:top-4"
            type="button"
            onClick={this.toggleOverlay}
          >
            <SlidersHorizontal size={20} />
            {activeCount > 0 ? (
              <span className="absolute -right-1 -top-1 grid size-5 place-items-center rounded-full bg-accent text-[11px] font-bold text-accent-foreground">
                {activeCount}
              </span>
            ) : null}
          </Button.Native>
        ) : null}

        {isAwayFromTop && isOverlayOpen ? (
          <div className="fixed inset-0 z-40">
            <Button.Native
              aria-label={language === "th" ? "ปิดตัวกรอง" : "Close filters"}
              className="absolute inset-0 bg-black/20"
              type="button"
              onClick={this.toggleOverlay}
            />
            <div className="absolute left-4 right-4 top-16 sm:left-auto sm:w-[min(48rem,calc(100vw-2rem))] lg:right-8 lg:top-4">
              {this.renderFilterPanel(true)}
            </div>
          </div>
        ) : null}

        <div aria-busy={isPending} className="flex min-w-0 flex-col gap-5">
          {children}
        </div>

        {isPending ? <FilterLoadingToast t={t} /> : null}
      </div>
    );
  }
}

export function DashboardFilterShell(props: DashboardFilterShellProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [isPending, startTransition] = useTransition();
  const filter = parseFilterRecord(
    searchParamsToRecord(new URLSearchParams(searchParams)),
  );

  const handleApply = (filter: DashboardFilter) => {
    startTransition(() => {
      router.replace(
        `${pathname}${buildFilterQuery(filter, new URLSearchParams(searchParams))}`,
        {
          scroll: false,
        },
      );
    });
  };

  return (
    <DashboardNavigationContext.Provider
      value={{ router, pathname, searchParams }}
    >
      <DashboardSelectionContext.Provider value={filter}>
        <FilterShellComponent
          {...props}
          filter={filter}
          isPending={isPending}
          onApply={handleApply}
        />
      </DashboardSelectionContext.Provider>
    </DashboardNavigationContext.Provider>
  );
}
