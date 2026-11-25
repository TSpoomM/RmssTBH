"use client";

import type {
  CustomerGradeActions,
  CustomerGradeModel,
} from "@/src/core/models/storage";
import type { LanguageMode } from "@/src/lib/navigation";

import { Component, type FormEvent } from "react";
import { Modal } from "@heroui/react";
import { CircleAlert, LoaderCircle, Save, X } from "lucide-react";

import {
  draftLimits,
  draftTolerances,
  GradeForm,
  gradeFormId,
  toDraft,
  type GradeDraft,
} from "@/src/components/pages/storage/gradeForm";
import { GradeList } from "@/src/components/pages/storage/gradeList";
import { Button } from "@/src/components/ui/button";
import { Toast } from "@/src/components/ui/toast";
import { getDictionary } from "@/src/i18n/dictionary";

type CustomerGradeManagerProps = {
  actions: CustomerGradeActions;
  factories: { value: string; label: string }[];
  grades: CustomerGradeModel[];
  language: LanguageMode;
  onClose: () => void;
};

type CustomerGradeManagerState = {
  draft: GradeDraft;
  pending: boolean;
  error: string;
};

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
    const limits = draftLimits(draft);
    const tolerances = draftTolerances(draft);

    if (!limits) {
      this.setState({ error: t.actions.invalidLimit });

      return;
    }
    if (!tolerances) {
      this.setState({ error: t.actions.invalidTolerance });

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
            tolerances,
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
                <GradeList
                  editingId={draft.id}
                  factoryLabel={this.factoryLabel}
                  grades={this.props.grades}
                  language={this.props.language}
                  pending={pending}
                  onAdd={() => this.setState({ draft: toDraft(), error: "" })}
                  onDelete={(grade) => void this.delete(grade)}
                  onEdit={(grade) =>
                    this.setState({ draft: toDraft(grade), error: "" })
                  }
                />
                <GradeForm
                  customers={[
                    ...new Set(
                      this.props.grades.map((grade) => grade.customer),
                    ),
                  ]}
                  draft={draft}
                  factories={this.props.factories}
                  language={this.props.language}
                  pending={pending}
                  onChange={(change) => this.setDraft(change)}
                  onSubmit={this.handleSubmit}
                />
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
                    form={gradeFormId}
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
