"use client";

import type {
  CustomerGradeActions,
  CustomerGradeModel,
} from "@/src/core/models/storage/customerGrade.model";
import type {
  StorageQualityKey,
  StorageQualityLimit,
} from "@/src/core/models/storage/storageLocation.model";
import type { LanguageMode } from "@/src/lib/navigation";

import { Component, type FormEvent } from "react";
import { Modal } from "@heroui/react";
import clsx from "clsx";
import {
  CircleAlert,
  Factory,
  LoaderCircle,
  Pencil,
  Plus,
  Save,
  SlidersHorizontal,
  Trash2,
  X,
} from "lucide-react";

import { LimitPills } from "@/src/components/storage/limitPills";
import { PriorityPicker } from "@/src/components/storage/priorityPicker";
import { RangeInput } from "@/src/components/storage/rangeInput";
import { Button } from "@/src/components/ui/button";
import { Input } from "@/src/components/ui/input";
import { Autocomplete } from "@/src/components/ui/autocomplete";
import { Toast } from "@/src/components/ui/toast";
import { getDictionary } from "@/src/i18n/dictionary";
import {
  defaultStoragePriorities,
  storageGradeKeys,
  storageGradeLimits,
  storageQualityLabels,
} from "@/src/lib/storageQuality";

type CustomerGradeManagerProps = {
  actions: CustomerGradeActions;
  factories: { value: string; label: string }[];
  grades: CustomerGradeModel[];
  language: LanguageMode;
  onClose: () => void;
};

type GradeDraft = {
  id?: number;
  customer: string;
  grade: string;
  factoryCodes: string[];
  priorities: StorageQualityKey[];
  /** Typed text per limit, keyed by `limitId`. */
  limits: Record<string, string>;
};

type CustomerGradeManagerState = {
  draft: GradeDraft;
  pending: boolean;
  error: string;
};

const limitId = ({ key, bound }: Omit<StorageQualityLimit, "value">) =>
  `${key}_${bound}`;

const toDraft = (grade?: CustomerGradeModel): GradeDraft => ({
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
});

const fieldProps = {
  bordered: true,
  borderColor: "separator",
  borderRadius: "lg",
  className: "gap-1.5 [&_label]:text-sm [&_label]:font-semibold",
  inputClassName: "text-sm",
  wrapperProps: { className: "h-10 bg-field-background" },
} as const;

// Adds, edits and deletes customer grades. Saving refreshes the page, so the
// list on the left always shows what is stored.
export class CustomerGradeManager extends Component<
  CustomerGradeManagerProps,
  CustomerGradeManagerState
> {
  state: CustomerGradeManagerState = {
    draft: toDraft(),
    pending: false,
    error: "",
  };
  private mounted = false;

  componentDidMount() {
    this.mounted = true;
  }

  componentWillUnmount() {
    this.mounted = false;
  }

  private getText() {
    return getDictionary(this.props.language).pages.storage;
  }

  private factoryLabel = (code: string) =>
    this.props.factories.find((factory) => factory.value === code)?.label ??
    code;

  private setDraft(change: Partial<GradeDraft>) {
    this.setState(({ draft }) => ({ draft: { ...draft, ...change } }));
  }

  private async run(
    action: () => ReturnType<CustomerGradeActions["saveCustomerGrade"]>,
    success: string,
  ) {
    this.setState({ pending: true, error: "" });
    const result = await action();

    if (result.ok) Toast.alert({ status: "success", title: success });
    if (!this.mounted) return false;
    this.setState({ pending: false, error: result.ok ? "" : result.error });

    return result.ok;
  }

  private handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const { draft } = this.state;
    const t = this.getText();
    const limits = storageGradeLimits.flatMap((field) => {
      const text = draft.limits[limitId(field)].trim();

      return text ? [{ ...field, value: Number(text) }] : [];
    });

    if (limits.some((limit) => !Number.isFinite(limit.value))) {
      this.setState({ error: t.actions.invalidLimit });

      return;
    }
    const saved = await this.run(
      () =>
        this.props.actions.saveCustomerGrade(
          {
            id: draft.id,
            customer: draft.customer,
            grade: draft.grade,
            factoryCodes: draft.factoryCodes,
            limits,
            priorities: draft.priorities,
          },
          this.props.language,
        ),
      t.manager.saved,
    );

    if (saved) this.setState({ draft: toDraft() });
  };

  private async delete(grade: CustomerGradeModel) {
    const t = this.getText().manager;

    if (!window.confirm(t.deleteConfirm(grade.customer, grade.grade))) return;
    const deleted = await this.run(
      () =>
        this.props.actions.deleteCustomerGrade(grade.id, this.props.language),
      t.deleted,
    );

    if (deleted && this.state.draft.id === grade.id) {
      this.setState({ draft: toDraft() });
    }
  }

  private close = () => {
    if (!this.state.pending) this.props.onClose();
  };

  private renderList() {
    const { grades } = this.props;
    const { draft, pending } = this.state;
    const t = this.getText();

    return (
      <aside className="flex flex-col gap-3 bg-surface-secondary/40 p-5 lg:overflow-y-auto lg:border-r lg:border-separator/70">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-bold">
            {t.manager.list}{" "}
            <span className="font-normal text-muted">({grades.length})</span>
          </h3>
          <Button
            bordered
            borderColor="separator"
            borderRadius="lg"
            className="text-accent"
            isDisabled={pending || !draft.id}
            size="sm"
            startContent={<Plus size={15} />}
            type="button"
            variant="outline"
            onPress={() => this.setState({ draft: toDraft(), error: "" })}
          >
            {t.manager.add}
          </Button>
        </div>
        {grades.length ? (
          <ul className="flex flex-col gap-2">
            {grades.map((grade) => {
              const isEditing = grade.id === draft.id;

              return (
                <li
                  key={grade.id}
                  aria-current={isEditing ? "true" : undefined}
                  className={clsx(
                    "flex flex-col gap-2 rounded-xl border bg-surface p-3",
                    isEditing
                      ? "border-accent ring-1 ring-accent/40"
                      : "border-separator/70",
                  )}
                >
                  <span className="flex items-start gap-2">
                    {/* Wrapped, not truncated: long grade names and several
                        factories are common. */}
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-bold break-words">
                        {grade.customer} · {grade.grade}
                      </span>
                      <span className="mt-0.5 flex items-start gap-1 text-xs text-muted">
                        <Factory className="mt-0.5 shrink-0" size={12} />
                        <span className="min-w-0 break-words">
                          {grade.factoryCodes.map(this.factoryLabel).join(", ")}
                        </span>
                      </span>
                    </span>
                    <Button.Native
                      aria-label={`${t.manager.editItem} ${grade.grade}`}
                      className="rounded-lg p-1.5 text-muted hover:bg-accent-soft hover:text-accent disabled:opacity-40"
                      disabled={pending}
                      onClick={() =>
                        this.setState({ draft: toDraft(grade), error: "" })
                      }
                    >
                      <Pencil size={15} />
                    </Button.Native>
                    <Button.Native
                      aria-label={`${t.manager.deleteItem} ${grade.grade}`}
                      className="rounded-lg p-1.5 text-muted hover:bg-danger-soft hover:text-danger disabled:opacity-40"
                      disabled={pending}
                      onClick={() => void this.delete(grade)}
                    >
                      <Trash2 size={15} />
                    </Button.Native>
                  </span>
                  <LimitPills limits={grade.limits} none={t.filter.noLimits} />
                  {grade.priorities.length ? (
                    <span className="text-xs text-muted">
                      {t.priority.label}:{" "}
                      <span className="font-semibold text-foreground">
                        {grade.priorities
                          .map((key) => storageQualityLabels[key])
                          .join(" → ")}
                      </span>
                    </span>
                  ) : null}
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="rounded-xl border border-dashed border-separator px-4 py-6 text-center text-sm text-muted">
            {t.manager.empty}
          </p>
        )}
      </aside>
    );
  }

  private renderForm() {
    const { factories, grades } = this.props;
    const { draft, pending } = this.state;
    const t = this.getText();
    const customers = [...new Set(grades.map((grade) => grade.customer))];

    return (
      <form
        className="flex flex-col gap-5 p-5 lg:overflow-y-auto"
        id="customer-grade-form"
        onSubmit={this.handleSubmit}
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
            onChange={(customer) => this.setDraft({ customer })}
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
            onChange={(grade) => this.setDraft({ grade })}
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
              this.setDraft({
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
                onChange={({ min, max }) =>
                  this.setDraft({
                    limits: {
                      ...draft.limits,
                      [limitId({ key, bound: "min" })]: min,
                      [limitId({ key, bound: "max" })]: max,
                    },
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
              onChange={(priorities) => this.setDraft({ priorities })}
            />
          </div>
        </section>
      </form>
    );
  }

  render() {
    const t = this.getText();
    const { draft, error, pending } = this.state;

    return (
      <Modal.Backdrop isOpen onOpenChange={(open) => !open && this.close()}>
        <Modal.Container placement="center" scroll="inside" size="lg">
          <Modal.Dialog className="h-[min(92dvh,48rem)] w-full max-w-full p-0 sm:max-w-6xl">
            <div className="flex min-h-0 flex-1 flex-col">
              <div className="flex shrink-0 items-start justify-between gap-3 border-b border-separator/70 px-5 py-4">
                <Modal.Heading className="text-lg font-bold text-foreground">
                  {t.manager.title}
                </Modal.Heading>
                <Button.Native
                  aria-label={t.manager.close}
                  className="rounded-lg p-2 text-muted hover:bg-surface-secondary disabled:opacity-40"
                  disabled={pending}
                  onClick={this.close}
                >
                  <X size={18} />
                </Button.Native>
              </div>
              {/* The row is capped at the dialog's height, so each column
                  scrolls on its own rather than being cut off. */}
              <div className="min-h-0 flex-1 overflow-y-auto lg:grid lg:grid-cols-[22rem_minmax(0,1fr)] lg:grid-rows-[minmax(0,1fr)] lg:overflow-hidden">
                {this.renderList()}
                {this.renderForm()}
              </div>
              <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-t border-separator/70 px-5 py-4">
                <div className="min-w-0 flex-1 text-sm">
                  {error ? (
                    <p
                      className="flex items-start gap-2 text-danger"
                      role="alert"
                    >
                      <CircleAlert className="mt-0.5 shrink-0" size={18} />
                      {error}
                    </p>
                  ) : null}
                </div>
                <div className="flex gap-3">
                  {draft.id ? (
                    <Button
                      bordered
                      borderColor="separator"
                      borderRadius="lg"
                      isDisabled={pending}
                      type="button"
                      variant="outline"
                      onPress={() =>
                        this.setState({ draft: toDraft(), error: "" })
                      }
                    >
                      {t.manager.cancelEdit}
                    </Button>
                  ) : (
                    <Button
                      bordered
                      borderColor="separator"
                      borderRadius="lg"
                      isDisabled={pending}
                      type="button"
                      variant="outline"
                      onPress={this.close}
                    >
                      {t.manager.close}
                    </Button>
                  )}
                  <Button
                    borderRadius="lg"
                    className="font-bold"
                    form="customer-grade-form"
                    isDisabled={pending}
                    startContent={
                      pending ? (
                        <LoaderCircle className="animate-spin" size={16} />
                      ) : (
                        <Save size={16} />
                      )
                    }
                    type="submit"
                    variant="primary"
                  >
                    {t.manager.save}
                  </Button>
                </div>
              </div>
            </div>
          </Modal.Dialog>
        </Modal.Container>
      </Modal.Backdrop>
    );
  }
}
