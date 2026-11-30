"use client";

import type { CustomerGradeModel } from "@/src/core/models/storage";
import type {
  StorageQualityKey,
  StorageQualityLimit,
} from "@/src/core/models/storage";
import type { LanguageMode } from "@/src/lib/navigation";

import { Component, type FormEvent, type ReactNode } from "react";
import { Building2, Pencil, Plus, SlidersHorizontal } from "lucide-react";

import { PriorityPicker } from "@/src/components/pages/storage/priorityPicker";
import { RangeTable } from "@/src/components/pages/storage/rangeInput";
import { Autocomplete } from "@/src/components/ui/autocomplete";
import { Input } from "@/src/components/ui/input";
import {
  defaultStoragePriorities,
  parseStorageTolerances,
  storageGradeKeys,
  storageGradeLimits,
  storageQualityLabels,
} from "@/src/core/domain/storage/quality";
import { getDictionary } from "@/src/i18n/dictionary";

/** A grade as it is being typed. */
export type GradeDraft = {
  id?: number;
  customer: string;
  grade: string;
  factoryCodes: string[];
  priorities: StorageQualityKey[];
  /** Typed text per limit, keyed by `limitId`. */
  limits: Record<string, string>;
  /** Typed tolerance per quality. */
  tolerances: Record<string, string>;
};

export const limitId = ({ key, bound }: Omit<StorageQualityLimit, "value">) =>
  `${key}_${bound}`;

/** A grade to edit, or an empty one to add. */
export const toDraft = (grade?: CustomerGradeModel): GradeDraft => ({
  id: grade?.id,
  customer: grade?.customer ?? "",
  grade: grade?.grade ?? "",
  factoryCodes: grade?.factoryCodes ?? [],
  priorities: grade?.priorities ?? defaultStoragePriorities,
  limits: Object.fromEntries(
    storageGradeLimits.map((field) => [
      limitId(field),
      grade?.limits
        .find((limit) => limitId(limit) === limitId(field))
        ?.value.toString() ?? "",
    ]),
  ),
  tolerances: Object.fromEntries(
    storageGradeKeys.map((key) => [
      key,
      grade?.tolerances[key]?.toString() ?? "",
    ]),
  ),
});

/** The draft's tolerances as numbers; null when one is not zero or more. */
export const draftTolerances = (draft: GradeDraft) =>
  parseStorageTolerances(
    Object.fromEntries(
      storageGradeKeys.flatMap((key) => {
        const text = draft.tolerances[key]?.trim() ?? "";

        return text ? [[key, Number(text)]] : [];
      }),
    ),
  );

/** The draft's limits as numbers; null when one is not a number. */
export const draftLimits = (draft: GradeDraft) => {
  const limits = storageGradeLimits.flatMap((field) => {
    const text = draft.limits[limitId(field)].trim();

    return text ? [{ ...field, value: Number(text) }] : [];
  });

  return limits.some((limit) => !Number.isFinite(limit.value)) ? null : limits;
};

const fieldProps = {
  bordered: true,
  borderColor: "separator",
  borderRadius: "lg",
  className: "gap-1.5 [&_label]:text-sm [&_label]:font-semibold",
  inputClassName: "text-sm",
  wrapperProps: { className: "h-10 bg-field-background" },
} as const;

// shrink-0: clipped for its rounded corners, a section would otherwise be
// squeezed to the form's height instead of the form scrolling.
const sectionClassName =
  "shrink-0 overflow-hidden rounded-xl border border-separator/70 bg-surface";

/** The form's id, so a button outside it can submit it. */
export const gradeFormId = "customer-grade-form";

type GradeFormProps = {
  language: LanguageMode;
  factories: { value: string; label: string }[];
  // The customers already named, offered as the customer is typed.
  customers: string[];
  draft: GradeDraft;
  pending: boolean;
  onChange: (change: Partial<GradeDraft>) => void;
  onSubmit: (event: FormEvent) => void;
};

/**
 * A grade's customer, name and approving factories, its limit for each
 * quality, and which qualities matter most.
 */
export class GradeForm extends Component<GradeFormProps> {
  render() {
    const { customers, draft, factories, onChange, pending } = this.props;
    const t = getDictionary(this.props.language).pages.storage;

    return (
      <form
        className="flex flex-col gap-4 p-5 lg:overflow-y-auto"
        id={gradeFormId}
        onSubmit={this.props.onSubmit}
      >
        <div className="flex items-center gap-3">
          <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent">
            {draft.id ? <Pencil size={17} /> : <Plus size={17} />}
          </span>
          <div className="min-w-0">
            <h3 className="text-base font-bold">
              {draft.id ? t.manager.edit : t.manager.add}
            </h3>
            {draft.id ? (
              <p className="truncate text-xs text-muted">
                {draft.customer} · {draft.grade}
              </p>
            ) : null}
          </div>
        </div>
        <section className={sectionClassName}>
          {this.renderSectionHeader(<Building2 size={16} />, t.manager.details)}
          <div className="grid gap-4 p-4 sm:grid-cols-2">
            <Input
              {...fieldProps}
              isRequired
              inputProps={{ list: "customer-grade-customers", maxLength: 120 }}
              isDisabled={pending}
              label={t.manager.customer}
              value={draft.customer}
              onChange={(customer) => onChange({ customer })}
            />
            <datalist id="customer-grade-customers">
              {customers.map((customer) => (
                <option key={customer} value={customer} />
              ))}
            </datalist>
            <Input
              {...fieldProps}
              isRequired
              inputProps={{ maxLength: 80 }}
              isDisabled={pending}
              label={t.manager.grade}
              value={draft.grade}
              onChange={(grade) => onChange({ grade })}
            />
            <Autocomplete
              bordered
              borderColor="separator"
              borderRadius="lg"
              className="gap-1.5 sm:col-span-2 [&_label]:text-sm [&_label]:font-semibold"
              emptyContent={t.filter.noResult}
              formatMultipleSelection={t.manager.factoriesSelected}
              isDisabled={pending}
              label={t.manager.factory}
              options={factories.map((factory) => ({
                id: factory.value,
                label: factory.label,
              }))}
              placeholder={t.manager.chooseFactory}
              searchPlaceholder={t.manager.searchFactory}
              selectionMode="multiple"
              triggerClassName="bg-field-background text-sm shadow-none"
              value={draft.factoryCodes}
              onChange={(keys) =>
                onChange({
                  factoryCodes: Array.isArray(keys) ? keys.map(String) : [],
                })
              }
            />
          </div>
        </section>
        <section className={sectionClassName}>
          {this.renderSectionHeader(
            <SlidersHorizontal size={16} />,
            t.manager.limits,
            t.manager.limitsHint,
          )}
          <div className="p-3">
            <RangeTable
              headings={{
                quality: t.filter.quality,
                min: t.min,
                max: t.max,
                tolerance: t.toleranceLabel,
              }}
              isDisabled={pending}
              rows={storageGradeKeys.map((key) => ({
                key,
                label: storageQualityLabels[key],
                min: draft.limits[limitId({ key, bound: "min" })],
                max: draft.limits[limitId({ key, bound: "max" })],
                tolerance: draft.tolerances[key] ?? "",
              }))}
              text={t.range}
              onChange={(key, { min, max }) =>
                onChange({
                  limits: {
                    ...draft.limits,
                    [limitId({ key: key as StorageQualityKey, bound: "min" })]:
                      min,
                    [limitId({ key: key as StorageQualityKey, bound: "max" })]:
                      max,
                  },
                })
              }
              onToleranceChange={(key, tolerance) =>
                onChange({
                  tolerances: { ...draft.tolerances, [key]: tolerance },
                })
              }
            />
          </div>
        </section>
        <section className={sectionClassName}>
          <div className="p-4">
            <PriorityPicker
              clearLabel={t.priority.clear}
              hint={t.priority.hint}
              isDisabled={pending}
              label={t.priority.label}
              presetsLabel={t.priority.presets}
              value={draft.priorities}
              onChange={(priorities) => onChange({ priorities })}
            />
          </div>
        </section>
      </form>
    );
  }

  private renderSectionHeader(icon: ReactNode, title: string, hint?: string) {
    return (
      <div className="flex items-start gap-2.5 border-b border-separator/70 bg-surface-secondary/60 px-4 py-3">
        <span className="mt-0.5 shrink-0 text-accent">{icon}</span>
        <div className="min-w-0">
          <h4 className="text-sm font-bold">{title}</h4>
          {hint ? <p className="text-xs text-muted">{hint}</p> : null}
        </div>
      </div>
    );
  }
}
