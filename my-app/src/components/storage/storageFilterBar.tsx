"use client";

import type { CustomerGradeModel } from "@/src/core/models/storage/customerGrade.model";
import type { LanguageMode } from "@/src/lib/navigation";

import { Component, useTransition } from "react";
import { usePathname, useRouter } from "next/navigation";
import {
  BadgeCheck,
  CircleAlert,
  LoaderCircle,
  RotateCcw,
  Search,
  Settings2,
  SlidersHorizontal,
} from "lucide-react";

import { Panel, PanelHeader } from "@/src/components/layout/panel";
import { PriorityPicker } from "@/src/components/storage/priorityPicker";
import { RangeInput } from "@/src/components/storage/rangeInput";
import { Button } from "@/src/components/ui/button";
import { Select } from "@/src/components/ui/select";
import { getDictionary } from "@/src/i18n/dictionary";
import {
  buildStorageQuery,
  parseStorageLimits,
  storageGradeLimits,
  storageGradeKeys,
  storageLimitParamKey,
  storageQualityLabels,
  type StorageSearch,
} from "@/src/lib/storageQuality";

type StorageFilterBarProps = {
  factories: { value: string; label: string }[];
  grades: CustomerGradeModel[];
  language: LanguageMode;
  search: StorageSearch;
  onManage: () => void;
};

type StorageFilterBarViewProps = StorageFilterBarProps & {
  isPending: boolean;
  onApply: (query: string) => void;
};

/** The search being edited: limits stay as typed until it is applied. */
type FilterDraft = Omit<StorageSearch, "limits"> & {
  limits: Record<string, string>;
};

type StorageFilterBarState = { draft: FilterDraft; error: string };

// Keys of the "all" choice in the single selects.
const anyKey = "__any";

const toLimitTexts = (limits: StorageSearch["limits"]) =>
  Object.fromEntries(
    storageGradeLimits.map((field) => [
      storageLimitParamKey(field),
      limits
        .find(
          (limit) =>
            storageLimitParamKey(limit) === storageLimitParamKey(field),
        )
        ?.value.toString() ?? "",
    ]),
  );

const toDraft = (search: StorageSearch): FilterDraft => ({
  ...search,
  limits: toLimitTexts(search.limits),
});

const fieldClassName = "gap-1.5 [&_label]:text-sm [&_label]:font-semibold";

class StorageFilterBarView extends Component<
  StorageFilterBarViewProps,
  StorageFilterBarState
> {
  state: StorageFilterBarState = {
    draft: toDraft(this.props.search),
    error: "",
  };

  // The URL changed (a search was applied, or the page navigated back), so
  // the form shows what is searched for again.
  componentDidUpdate(previous: StorageFilterBarViewProps) {
    if (
      buildStorageQuery(previous.search) !==
      buildStorageQuery(this.props.search)
    ) {
      this.setState({ draft: toDraft(this.props.search), error: "" });
    }
  }

  private getText() {
    return getDictionary(this.props.language).pages.storage;
  }

  private setDraft(change: Partial<FilterDraft>) {
    this.setState(({ draft }) => ({
      draft: { ...draft, ...change },
      error: "",
    }));
  }

  private selectCustomer = (key: string) => {
    const customer = key === anyKey ? null : key;
    const grade = this.props.grades.find(
      (item) => item.id === this.state.draft.gradeId,
    );

    this.setDraft({
      customer,
      gradeId: grade && grade.customer === customer ? grade.id : null,
    });
  };

  // A grade fills in its limits, which can then be changed.
  private selectGrade = (key: string) => {
    const grade = this.props.grades.find((item) => String(item.id) === key);

    if (!grade) {
      this.setDraft({ gradeId: null });

      return;
    }
    this.setDraft({
      customer: grade.customer,
      gradeId: grade.id,
      priorities: grade.priorities,
      limits: toLimitTexts(grade.limits),
    });
  };

  private apply = () => {
    const { draft } = this.state;
    const typed = storageGradeLimits.flatMap((field) => {
      const text = draft.limits[storageLimitParamKey(field)].trim();

      return text ? [{ ...field, value: Number(text) }] : [];
    });
    const limits = parseStorageLimits(typed);

    if (!limits) {
      this.setState({ error: this.getText().filter.invalidLimit });

      return;
    }
    this.props.onApply(buildStorageQuery({ ...draft, limits }));
  };

  private clear = () => {
    this.props.onApply("");
  };

  private renderSelects() {
    const { grades, isPending } = this.props;
    const { draft } = this.state;
    const t = this.getText().filter;
    const customers = [...new Set(grades.map((grade) => grade.customer))];
    const customerGrades = grades.filter(
      (grade) => !draft.customer || grade.customer === draft.customer,
    );

    return (
      <div className="grid gap-4 sm:grid-cols-2">
        <Select
          bordered
          borderColor="separator"
          borderRadius="lg"
          className={fieldClassName}
          isDisabled={isPending}
          label={t.customer}
          options={[
            { id: anyKey, label: t.allCustomers },
            ...customers.map((customer) => ({ id: customer, label: customer })),
          ]}
          selectedKey={draft.customer ?? anyKey}
          triggerClassName="bg-field-background"
          onSelectionChange={this.selectCustomer}
        />
        <Select
          bordered
          borderColor="separator"
          borderRadius="lg"
          className={fieldClassName}
          isDisabled={isPending}
          label={t.grade}
          options={[
            { id: anyKey, label: t.noGrade },
            ...customerGrades.map((grade) => ({
              id: String(grade.id),
              label: draft.customer
                ? grade.grade
                : `${grade.grade} · ${grade.customer}`,
              textValue: `${grade.grade} ${grade.customer}`,
            })),
          ]}
          selectedKey={draft.gradeId ? String(draft.gradeId) : anyKey}
          triggerClassName="bg-field-background"
          onSelectionChange={this.selectGrade}
        />
      </div>
    );
  }

  // Which factories approve the chosen grade: shown, not searched by.
  private renderApproval() {
    const { factories, grades } = this.props;
    const t = this.getText().filter;
    const grade = grades.find((item) => item.id === this.state.draft.gradeId);

    if (!grade) return null;

    return (
      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-success/30 bg-success-soft/40 px-4 py-2.5 text-sm">
        <span className="flex items-center gap-1.5 font-semibold text-success">
          <BadgeCheck size={16} />
          {t.approvedBy(grade.grade)}
        </span>
        {grade.factoryCodes.length ? (
          grade.factoryCodes.map((code) => (
            <span
              key={code}
              className="rounded-md border border-success/30 bg-surface px-2 py-0.5 text-xs font-semibold"
            >
              {factories.find((factory) => factory.value === code)?.label ??
                code}
            </span>
          ))
        ) : (
          <span className="text-muted">{t.noApproval}</span>
        )}
      </div>
    );
  }

  private renderQuality() {
    const { grades, isPending } = this.props;
    const { draft } = this.state;
    const t = this.getText();
    const grade = grades.find((item) => item.id === draft.gradeId);

    return (
      <section className="flex flex-col gap-3 rounded-xl border border-separator/70 bg-surface-secondary/40 p-4">
        <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
          <h3 className="flex items-center gap-2 text-sm font-bold">
            <SlidersHorizontal className="text-accent" size={16} />
            {t.filter.quality}
          </h3>
          <span className="text-xs text-muted">
            {grade ? t.filter.fromGrade(grade.grade) : t.filter.qualityHint}
          </span>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
          {storageGradeKeys.map((quality) => {
            const minKey = storageLimitParamKey({ key: quality, bound: "min" });
            const maxKey = storageLimitParamKey({ key: quality, bound: "max" });

            return (
              <RangeInput
                key={quality}
                isDisabled={isPending}
                label={storageQualityLabels[quality]}
                max={draft.limits[maxKey]}
                maxPlaceholder={t.max}
                min={draft.limits[minKey]}
                minPlaceholder={t.min}
                onChange={({ min, max }) =>
                  this.setDraft({
                    limits: { ...draft.limits, [minKey]: min, [maxKey]: max },
                  })
                }
              />
            );
          })}
        </div>
        <div className="border-t border-separator/70 pt-3">
          <PriorityPicker
            hint={t.priority.hint}
            isDisabled={isPending}
            label={t.priority.label}
            value={draft.priorities}
            onChange={(priorities) => this.setDraft({ priorities })}
          />
        </div>
      </section>
    );
  }

  render() {
    const { isPending, onManage } = this.props;
    const { error } = this.state;
    const t = this.getText().filter;

    return (
      <Panel>
        <PanelHeader
          actions={
            <Button
              bordered
              borderColor="separator"
              borderRadius="xl"
              className="text-accent"
              startContent={<Settings2 size={16} />}
              type="button"
              variant="outline"
              onPress={onManage}
            >
              {t.manage}
            </Button>
          }
          description={t.hint}
          title={t.title}
        />
        <form
          className="flex flex-col gap-4"
          onSubmit={(event) => {
            event.preventDefault();
            this.apply();
          }}
        >
          {this.renderSelects()}
          {this.renderApproval()}
          {this.renderQuality()}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0 flex-1 text-sm">
              {error ? (
                <p className="flex items-start gap-2 text-danger" role="alert">
                  <CircleAlert className="mt-0.5 shrink-0" size={18} />
                  {error}
                </p>
              ) : null}
            </div>
            <div className="flex gap-3">
              <Button
                bordered
                borderColor="separator"
                borderRadius="lg"
                isDisabled={isPending}
                startContent={<RotateCcw size={16} />}
                type="button"
                variant="outline"
                onPress={this.clear}
              >
                {t.clear}
              </Button>
              <Button
                borderRadius="lg"
                className="font-bold"
                isDisabled={isPending}
                startContent={
                  isPending ? (
                    <LoaderCircle className="animate-spin" size={16} />
                  ) : (
                    <Search size={16} />
                  )
                }
                type="submit"
                variant="primary"
              >
                {t.apply}
              </Button>
            </div>
          </div>
        </form>
      </Panel>
    );
  }
}

// The search lives in the URL, so a result can be shared and reloaded.
export function StorageFilterBar(props: StorageFilterBarProps) {
  const router = useRouter();
  const pathname = usePathname();
  const [isPending, startTransition] = useTransition();

  return (
    <StorageFilterBarView
      {...props}
      isPending={isPending}
      onApply={(query) =>
        startTransition(() => {
          router.replace(`${pathname}${query}`, { scroll: false });
        })
      }
    />
  );
}
