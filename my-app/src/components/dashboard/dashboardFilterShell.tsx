"use client";

import { Component, useTransition, type ReactNode } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import clsx from "clsx";
import { SlidersHorizontal, X } from "lucide-react";

import {
  FilterHeader,
  FilterLoadingToast,
  FilterProgressBar,
} from "@/src/components/dashboard/filterShellParts";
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
  expanded: boolean;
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
  private autoCollapseEnabled = true;

  state: FilterShellComponentState = {
    expanded: true,
    filter: this.props.filter,
  };

  componentDidMount() {
    window.addEventListener("scroll", this.handleScroll, { passive: true });
    this.handleScroll();
  }

  componentWillUnmount() {
    window.removeEventListener("scroll", this.handleScroll);
  }

  private handleScroll = () => {
    if (
      this.autoCollapseEnabled &&
      window.scrollY >= 120 &&
      this.state.expanded &&
      !document.querySelector('[data-slot="select-popover"]')
    ) {
      this.autoCollapseEnabled = false;
      this.setState({ expanded: false });
    }
  };

  private toggleExpanded = (expanded: boolean) => {
    // Opening the panel changes page height, so ignore scroll events it causes.
    this.autoCollapseEnabled = false;
    this.setState({ expanded });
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

  render() {
    const { children, isPending, language, options } = this.props;
    const { filter } = this.state;
    const t = this.getDictionary();
    const monthOptions = options.months.map((month) => ({
      id: month,
      label: formatMonthLabel(month, language),
    }));
    const activeCount = countActiveFilters(filter);

    return (
      <div className="flex min-w-0 flex-col gap-5">
        <section
          aria-label={t.header.title}
          className={clsx("sticky top-14 z-30 flex flex-col gap-4 rounded-2xl border border-accent/30 bg-surface p-3 shadow-[0_8px_24px_rgba(15,36,23,0.12)] lg:top-3", this.state.expanded ? "w-full min-w-0 sm:p-5" : "w-fit self-start")}
        >
          <button
            aria-expanded={this.state.expanded}
            aria-label={t.header.title}
            className={clsx("flex items-center gap-2 font-bold text-accent", this.state.expanded && "hidden")}
            type="button"
            onClick={() => this.toggleExpanded(true)}
          >
            <SlidersHorizontal size={20} />
            {activeCount > 0 ? <span className="rounded-full bg-accent-soft px-2 text-xs">{activeCount}</span> : null}
          </button>
          {this.state.expanded ? <>
          <div className="flex items-start justify-between gap-2">
          <FilterHeader
            activeCount={activeCount}
            isResetDisabled={activeCount === 0}
            t={t}
            onReset={this.handleReset}
          />
          <button aria-label={language === "th" ? "ย่อตัวกรอง" : "Collapse filters"} className="grid size-9 shrink-0 place-items-center rounded-lg hover:bg-accent-soft" type="button" onClick={() => this.toggleExpanded(false)}><X size={18} /></button>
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
            {this.renderMultiSelect(
              t.materialLabel,
              filter.materialDescriptions,
              t.allMaterials,
              options.materials.map((material) => ({
                id: material,
                label: material,
              })),
              this.handleMaterialChange,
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
          </> : null}

          {isPending ? <FilterProgressBar /> : null}
        </section>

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
