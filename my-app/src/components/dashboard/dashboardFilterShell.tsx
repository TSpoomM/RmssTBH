"use client";

import { Component, useTransition, type ReactNode } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import clsx from "clsx";

import {
  FilterActions,
  FilterHeader,
  FilterLoadingToast,
  FilterProgressBar,
} from "@/src/components/dashboard/filterShellParts";
import { Select } from "@/src/components/ui/select";
import type {
  DashboardFilter,
  DashboardFilterOptions,
} from "@/src/core/models/dashboard/dashboardFilter.model";
import { formatMonthLabel } from "@/src/lib/chartData";
import { buildFilterQuery } from "@/src/lib/dashboardFilter";

type DashboardFilterShellProps = {
  children: ReactNode;
  filter: DashboardFilter;
  options: DashboardFilterOptions;
};

type FilterShellComponentProps = DashboardFilterShellProps & {
  isPending: boolean;
  onApply: (filter: DashboardFilter) => void;
};

type FilterShellComponentState = {
  draft: DashboardFilter;
};

const allKey = "__all__";

const filterKeys: (keyof DashboardFilter)[] = [
  "factoryCodes",
  "materialDescriptions",
  "fromMonth",
  "toMonth",
];

const isSameValue = (first: unknown, second: unknown) => {
  if (Array.isArray(first) || Array.isArray(second)) {
    const firstList = [...((first as string[] | undefined) ?? [])].sort();
    const secondList = [...((second as string[] | undefined) ?? [])].sort();

    return (
      firstList.length === secondList.length &&
      firstList.every((value, index) => value === secondList[index])
    );
  }

  return (first ?? "") === (second ?? "");
};

const isSameFilter = (first: DashboardFilter, second: DashboardFilter) =>
  filterKeys.every((key) => isSameValue(first[key], second[key]));

const isFilterValueActive = (value: unknown) =>
  Array.isArray(value) ? value.length > 0 : Boolean(value);

const countActiveFilters = (filter: DashboardFilter) =>
  filterKeys.filter((key) => isFilterValueActive(filter[key])).length;

const periodPresets = [
  { months: 3, label: "3 เดือนล่าสุด" },
  { months: 6, label: "6 เดือนล่าสุด" },
  { months: 12, label: "12 เดือนล่าสุด" },
];

// Selections are kept as a draft and only sent to the server when the user
// presses "ตกลง", so changing several fields triggers a single reload.
class FilterShellComponent extends Component<
  FilterShellComponentProps,
  FilterShellComponentState
> {
  state: FilterShellComponentState = {
    draft: this.props.filter,
  };

  componentDidUpdate(prevProps: FilterShellComponentProps) {
    // Once a new filter has been applied (URL changed), start the next draft
    // from it.
    if (!isSameFilter(prevProps.filter, this.props.filter)) {
      this.setState({ draft: this.props.filter });
    }
  }

  private update(patch: Partial<DashboardFilter>) {
    this.setState((state) => ({ draft: { ...state.draft, ...patch } }));
  }

  private isDirty() {
    return !isSameFilter(this.state.draft, this.props.filter);
  }

  private handleApply = () => {
    this.props.onApply(this.state.draft);
  };

  private handleDiscard = () => {
    this.setState({ draft: this.props.filter });
  };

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
    this.setState({ draft: {} });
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
    const { fromMonth, toMonth } = this.state.draft;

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
        isDisabled={this.props.isPending}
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
        isDisabled={this.props.isPending}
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
        disabled={this.props.isPending}
        type="button"
        onClick={() => this.applyPreset(monthCount)}
      >
        {label}
      </button>
    );
  }

  render() {
    const { children, filter, isPending, options } = this.props;
    const { draft } = this.state;
    const isDirty = this.isDirty();
    const draftCount = countActiveFilters(draft);
    const monthOptions = options.months.map((month) => ({
      id: month,
      label: formatMonthLabel(month),
    }));
    const activeCount = countActiveFilters(filter);

    return (
      <div className="flex min-w-0 flex-col gap-5">
        <section
          aria-label="ตัวกรองข้อมูล"
          className="relative flex min-w-0 flex-col gap-4 overflow-hidden rounded-2xl border border-accent/30 bg-surface p-4 shadow-[0_8px_24px_rgba(15,36,23,0.06)] sm:p-5"
        >
          <FilterHeader
            activeCount={activeCount}
            isResetDisabled={isPending || draftCount === 0}
            onReset={this.handleReset}
          />

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {this.renderMultiSelect(
              "โรงงาน",
              draft.factoryCodes,
              "ทุกโรงงาน",
              options.factories.map((factory) => ({
                id: factory.value,
                label: factory.label,
              })),
              this.handleFactoryChange,
            )}
            {this.renderMultiSelect(
              "ประเภทยาง",
              draft.materialDescriptions,
              "ทุกประเภทยาง",
              options.materials.map((material) => ({
                id: material,
                label: material,
              })),
              this.handleMaterialChange,
            )}
            {this.renderSelect(
              "ตั้งแต่เดือน",
              draft.fromMonth,
              "เริ่มต้นข้อมูล",
              monthOptions,
              this.handleFromChange,
            )}
            {this.renderSelect(
              "ถึงเดือน",
              draft.toMonth,
              "ล่าสุด",
              monthOptions,
              this.handleToChange,
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="mr-1 text-xs font-semibold text-muted sm:text-sm">
              ช่วงเวลาด่วน
            </span>
            {periodPresets.map((preset) =>
              this.renderPresetButton(preset.label, preset.months),
            )}
            {this.renderPresetButton("ทั้งหมด")}

            <FilterActions
              isDirty={isDirty}
              isPending={isPending}
              onApply={this.handleApply}
              onDiscard={this.handleDiscard}
            />
          </div>

          {isPending ? <FilterProgressBar /> : null}
        </section>

        <div
          aria-busy={isPending}
          className={clsx(
            "flex min-w-0 flex-col gap-5 transition-[opacity,filter] duration-300",
            isPending && "pointer-events-none opacity-45 blur-[1.5px]",
          )}
        >
          {children}
        </div>

        {isPending ? <FilterLoadingToast /> : null}
      </div>
    );
  }
}

export function DashboardFilterShell(props: DashboardFilterShellProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [isPending, startTransition] = useTransition();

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
      isPending={isPending}
      onApply={handleApply}
    />
  );
}
