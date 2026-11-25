"use client";

import type { CustomerGradeModel } from "@/src/core/models/storage";
import type {
  StorageQualityKey,
  StorageQualityLimit,
} from "@/src/core/models/storage";
import type { LanguageMode } from "@/src/lib/navigation";

import { Component, type FormEvent } from "react";
import { Pencil, Plus, SlidersHorizontal } from "lucide-react";

import { PriorityPicker } from "@/src/components/pages/storage/priorityPicker";
import { RangeInput } from "@/src/components/pages/storage/rangeInput";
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
        className="flex flex-col gap-5 p-5 lg:overflow-y-auto"
        id={gradeFormId}
        onSubmit={this.props.onSubmit}
      >
        <h3 className="flex items-center gap-2 text-base font-bold">
          {draft.id ? <Pencil size={17} /> : <Plus size={17} />}
          {draft.id ? t.manager.edit : t.manager.add}
        </h3>
        <div className="grid gap-4 sm:grid-cols-2">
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
        {/* shrink-0: clipped for its rounded corners, it would otherwise be
            squeezed to the form's height instead of the form scrolling. */}
        <section className="shrink-0 overflow-hidden rounded-xl border border-separator/70">
          <div className="flex items-start gap-2.5 border-b border-separator/70 bg-surface-secondary/60 px-4 py-3">
            <SlidersHorizontal
              className="mt-0.5 shrink-0 text-accent"
              size={17}
            />
            <div>
              <h4 className="text-sm font-bold">{t.manager.limits}</h4>
              <p className="text-xs text-muted">{t.manager.limitsHint}</p>
            </div>
          </div>
          {/* One block per quality, so MV's two bounds sit side by side. */}
          <div className="grid gap-4 p-4 sm:grid-cols-2 lg:grid-cols-3">
            {storageGradeKeys.map((key) => (
              <RangeInput
                key={key}
                isDisabled={pending}
                label={storageQualityLabels[key]}
                max={draft.limits[limitId({ key, bound: "max" })]}
                maxPlaceholder={t.max}
                min={draft.limits[limitId({ key, bound: "min" })]}
                minPlaceholder={t.min}
                text={t.range}
                tolerance={draft.tolerances[key]}
                toleranceLabel={t.toleranceLabel}
                onChange={({ min, max }) =>
                  onChange({
                    limits: {
                      ...draft.limits,
                      [limitId({ key, bound: "min" })]: min,
                      [limitId({ key, bound: "max" })]: max,
                    },
                  })
                }
                onToleranceChange={(tolerance) =>
                  onChange({
                    tolerances: { ...draft.tolerances, [key]: tolerance },
                  })
                }
              />
            ))}
          </div>
          <div className="border-t border-separator/70 p-4">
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
}
