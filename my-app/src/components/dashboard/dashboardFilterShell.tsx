"use client";

import { Component, createRef, useTransition, type ReactNode } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import clsx from "clsx";
import { SlidersHorizontal, X } from "lucide-react";

import {
  FilterHeader,
  FilterLoadingToast,
  FilterProgressBar,
} from "@/src/components/dashboard/filterShellParts";
import { Autocomplete } from "@/src/components/ui/autocomplete";
import { Select } from "@/src/components/ui/select";
import type {
  DashboardFilter,
  DashboardFilterOptions,
} from "@/src/core/models/dashboard/dashboardFilter.model";
import { getDictionary, type Dictionary } from "@/src/i18n/dictionary";
import { formatMonthLabel } from "@/src/lib/chartData";
import { buildFilterQuery, parseFilterRecord, searchParamsToRecord } from "@/src/lib/dashboardFilter";
import type { LanguageMode } from "@/src/lib/navigation";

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

const allKey = "__all__";

const filterKeys: (keyof DashboardFilter)[] = [
  "factoryCodes",
  "materialDescriptions",
  "fromMonth",
  "toMonth",
];

const isFilterValueActive = (value: unknown) =>
  Array.isArray(value) ? value.length > 0 : Boolean(value);

const countActiveFilters = (filter: DashboardFilter) =>
  filterKeys.filter((key) => isFilterValueActive(filter[key])).length;

const periodPresetMonths = [3, 6, 12];

class FilterShellComponent extends Component<
  FilterShellComponentProps,
  FilterShellComponentState
> {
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
    if (buildFilterQuery(prevProps.filter) !== buildFilterQuery(this.props.filter) &&
        buildFilterQuery(this.state.filter) !== buildFilterQuery(this.props.filter)) {
      this.setState({ filter: this.props.filter });
    }
  }

  private getDictionary(): Dictionary["filterShell"] {
    return getDictionary(this.props.language).filterShell;
  }

  private update(patch: Partial<DashboardFilter>) {
    this.setState((state) => ({ filter: { ...state.filter, ...patch } }), () => {
      this.props.onApply(this.state.filter);
    });
  }

  private handleFactoryChange = (keys: string[]) => {
    this.update({ factoryCodes: keys.length ? keys : undefined });
  };

  private handleMaterialChange = (keys: string[]) => {
    this.update({ materialDescriptions: keys.length ? keys : undefined });
  };

  private handleFromChange = (key: string) => {
    this.update({ fromMonth: key === allKey ? undefined : key });
  };

  private handleToChange = (key: string) => {
    this.update({ toMonth: key === allKey ? undefined : key });
  };

  private handleReset = () => {
    this.setState({ filter: {} });
    this.props.onApply({});
  };

  private getPresetFrom(monthCount: number) {
    const { months } = this.props.options;

    return months[Math.max(0, months.length - monthCount)];
  }

  private applyPreset(monthCount?: number) {
    this.update({
      fromMonth: monthCount ? this.getPresetFrom(monthCount) : undefined,
      toMonth: undefined,
    });
  }

  private isPresetActive(monthCount?: number) {
    const { fromMonth, toMonth } = this.state.filter;

    if (toMonth) {
      return false;
    }

    return monthCount
      ? fromMonth === this.getPresetFrom(monthCount)
      : !fromMonth;
  }

  private renderSelect(
    label: string,
    selectedKey: string | undefined,
    allLabel: string,
    options: { id: string; label: string }[],
    onChange: (key: string) => void,
  ) {
    return (
      <Select
        bordered
        borderColor="separator"
        borderRadius="lg"
        className="min-w-0"
        label={label}
        options={[{ id: allKey, label: allLabel }, ...options]}
        selectedKey={selectedKey ?? allKey}
        triggerClassName="bg-field-background"
        onSelectionChange={onChange}
      />
    );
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
        triggerClassName="bg-field-background"
        onMultiSelectionChange={onChange}
      />
    );
  }

  private renderMaterialAutocomplete(
    label: string,
    selectedKeys: string[] | undefined,
    placeholder: string,
    options: { id: string; label: string }[],
  ) {
    return (
      <Autocomplete
        bordered
        borderColor="separator"
        borderRadius="lg"
        className="min-w-0"
        label={label}
        options={options}
        placeholder={placeholder}
        searchPlaceholder={this.props.language === "th" ? "ค้นหาประเภทยาง…" : "Search rubber types…"}
        selectionMode="multiple"
        triggerClassName="bg-field-background"
        value={selectedKeys ?? []}
        onChange={(keys) =>
          this.handleMaterialChange(Array.isArray(keys) ? keys.map(String) : [])
        }
      />
    );
  }

  private renderPresetButton(label: string, monthCount?: number) {
    const isActive = this.isPresetActive(monthCount);

    return (
      <button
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
      </button>
    );
  }

  private renderFilterPanel(isFloating: boolean) {
    const { isPending, language, options } = this.props;
    const { filter } = this.state;
    const t = this.getDictionary();
    const monthOptions = options.months.map((month) => ({
      id: month,
      label: formatMonthLabel(month, language),
    }));
    const activeCount = countActiveFilters(filter);

    return (
      <section
        ref={isFloating ? undefined : this.topPanelRef}
        aria-hidden={!isFloating && this.state.isAwayFromTop ? true : undefined}
        aria-label={t.header.title}
        className={clsx(
          "relative flex min-w-0 flex-col gap-4 rounded-2xl border border-accent/30 bg-surface p-3 shadow-[0_8px_24px_rgba(15,36,23,0.12)] sm:p-5",
          isFloating ? "max-h-[calc(100dvh-5rem)] w-full overflow-y-auto" : "w-full",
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
              <button
                aria-label={language === "th" ? "ปิดตัวกรอง" : "Close filters"}
                className="grid size-9 shrink-0 place-items-center rounded-lg hover:bg-accent-soft"
                type="button"
                onClick={this.toggleOverlay}
              >
                <X size={18} />
              </button>
            ) : null}
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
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
            {this.renderMaterialAutocomplete(
              t.materialLabel,
              filter.materialDescriptions,
              t.allMaterials,
              options.materials.map((material) => ({
                id: material,
                label: material,
              })),
            )}
            {this.renderSelect(
              t.fromMonthLabel,
              filter.fromMonth,
              t.fromMonthPlaceholder,
              monthOptions,
              this.handleFromChange,
            )}
            {this.renderSelect(
              t.toMonthLabel,
              filter.toMonth,
              t.toMonthPlaceholder,
              monthOptions,
              this.handleToChange,
            )}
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
    const activeCount = countActiveFilters(filter);

    return (
      <div className="flex min-w-0 flex-col gap-5">
        {this.renderFilterPanel(false)}

        {isAwayFromTop && !isOverlayOpen ? (
          <button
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
          </button>
        ) : null}

        {isAwayFromTop && isOverlayOpen ? (
          <div className="fixed inset-0 z-40">
            <button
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

        <div
          aria-busy={isPending}
          className="flex min-w-0 flex-col gap-5"
        >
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
  const filter = parseFilterRecord(searchParamsToRecord(new URLSearchParams(searchParams)));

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
    <FilterShellComponent
      {...props}
      filter={filter}
      isPending={isPending}
      onApply={handleApply}
    />
  );
}
