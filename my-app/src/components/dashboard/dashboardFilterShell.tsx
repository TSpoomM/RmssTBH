"use client";

import { Component, useTransition, type ReactNode } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import clsx from "clsx";
import {
  Check,
  LoaderCircle,
  RotateCcw,
  SlidersHorizontal,
  Undo2,
} from "lucide-react";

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
  "factoryCode",
  "materialDescription",
  "fromMonth",
  "toMonth",
];

const isSameFilter = (first: DashboardFilter, second: DashboardFilter) =>
  filterKeys.every((key) => (first[key] ?? "") === (second[key] ?? ""));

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

  private handleFactoryChange = (key: string) => {
    this.update({ factoryCode: key === allKey ? undefined : key });
  };

  private handleMaterialChange = (key: string) => {
    this.update({ materialDescription: key === allKey ? undefined : key });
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
    const draftCount = Object.values(draft).filter(Boolean).length;
    const monthOptions = options.months.map((month) => ({
      id: month,
      label: formatMonthLabel(month),
    }));
    const activeCount = Object.values(filter).filter(Boolean).length;

    return (
      <div className="flex min-w-0 flex-col gap-5">
        <section
          aria-label="ตัวกรองข้อมูล"
          className="relative flex min-w-0 flex-col gap-4 overflow-hidden rounded-2xl border border-accent/30 bg-surface p-4 shadow-[0_8px_24px_rgba(15,36,23,0.06)] sm:p-5"
        >
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="grid size-10 place-items-center rounded-xl bg-accent-soft text-accent">
                <SlidersHorizontal size={20} strokeWidth={2.2} />
              </span>
              <div>
                <p className="text-base font-bold leading-tight text-foreground">
                  ตัวกรองข้อมูล
                </p>
                <p className="text-xs text-muted sm:text-sm">
                  {activeCount > 0
                    ? `ใช้ตัวกรอง ${activeCount} รายการ ทุกกราฟในหน้านี้โหลดตามตัวกรอง`
                    : "แสดงข้อมูลทั้งหมด เลือกตัวกรองแล้วกด “ตกลง” เพื่อโหลดทุกกราฟในหน้านี้"}
                </p>
              </div>
            </div>
            <button
              className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg border border-separator px-3 text-sm font-semibold text-muted transition-colors hover:border-danger hover:text-danger disabled:opacity-40"
              disabled={isPending || draftCount === 0}
              type="button"
              onClick={this.handleReset}
            >
              <RotateCcw size={15} />
              <span className="hidden sm:inline">ล้างตัวกรอง</span>
            </button>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {this.renderSelect(
              "โรงงาน",
              draft.factoryCode,
              "ทุกโรงงาน",
              options.factories.map((factory) => ({
                id: factory.value,
                label: factory.label,
              })),
              this.handleFactoryChange,
            )}
            {this.renderSelect(
              "ประเภทยาง",
              draft.materialDescription,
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

            <div className="ml-auto flex w-full items-center justify-end gap-2 pt-1 sm:w-auto sm:pt-0">
              {isDirty ? (
                <span className="mr-1 hidden text-xs font-semibold text-warning md:inline">
                  มีตัวกรองที่ยังไม่ได้กดตกลง
                </span>
              ) : null}
              <button
                className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-separator px-4 text-sm font-semibold text-muted transition-colors hover:text-foreground disabled:opacity-40"
                disabled={isPending || !isDirty}
                type="button"
                onClick={this.handleDiscard}
              >
                <Undo2 size={16} />
                ยกเลิก
              </button>
              <button
                className={clsx(
                  "inline-flex h-10 items-center gap-1.5 rounded-xl px-5 text-sm font-bold shadow-sm transition-colors disabled:cursor-not-allowed disabled:opacity-40",
                  isDirty
                    ? "bg-accent text-accent-foreground hover:bg-accent-hover"
                    : "bg-surface-tertiary text-muted",
                )}
                disabled={isPending || !isDirty}
                type="button"
                onClick={this.handleApply}
              >
                {isPending ? (
                  <LoaderCircle className="animate-spin" size={16} />
                ) : (
                  <Check size={16} strokeWidth={2.6} />
                )}
                ตกลง
              </button>
            </div>
          </div>

          {isPending ? (
            <span
              aria-hidden
              className="absolute inset-x-0 bottom-0 h-1 overflow-hidden bg-accent-soft"
            >
              <span className="block h-full w-1/3 animate-[filter-progress_1.1s_ease-in-out_infinite] rounded-full bg-accent" />
            </span>
          ) : null}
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

        {isPending ? (
          <div
            className="fixed inset-x-0 bottom-6 z-50 flex justify-center px-4"
            role="status"
          >
            <span className="inline-flex items-center gap-2.5 rounded-full bg-[var(--sidebar)] px-5 py-3 text-sm font-semibold text-[var(--sidebar-foreground)] shadow-xl">
              <LoaderCircle className="animate-spin" size={18} />
              กำลังโหลดข้อมูลตามตัวกรอง…
            </span>
          </div>
        ) : null}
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
