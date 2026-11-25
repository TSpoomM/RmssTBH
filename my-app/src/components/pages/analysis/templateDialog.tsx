"use client";

import type {
  AnalysisViewModel,
  AnalysisViewScope,
} from "@/src/core/models/analysis";
import type { LanguageMode } from "@/src/lib/navigation";

import { Component } from "react";
import { LoaderCircle, Lock, Users } from "lucide-react";

import { Button } from "@/src/components/ui/button";
import { Input } from "@/src/components/ui/input";
import { SegmentedControl } from "@/src/components/ui/segmented";
import { getDictionary } from "@/src/i18n/dictionary";
import { Modal } from "@/src/components/ui/modal";

/** Why the dialog is open: save the page, copy the open template, or start one. */
export type TemplateDialogMode = "save" | "copy" | "create";

export type TemplateDialogResult = {
  /** Over the open template, or as a new one. */
  target: "overwrite" | "new";
  name: string;
  scope: AnalysisViewScope;
  /** A new template's charts: none yet, or those on the page. */
  start: "blank" | "current";
};

type TemplateDialogProps = {
  mode: TemplateDialogMode;
  /** The template open on the page, if any. */
  active?: AnalysisViewModel;
  /** The name a new template starts with. */
  newName: string;
  /** Only admins and above make or keep a template shared. */
  canManageShared: boolean;
  language: LanguageMode;
  onCancel: () => void;
  /** True once saved; the dialog then closes. */
  onSubmit: (result: TemplateDialogResult) => Promise<boolean>;
};

type TemplateDialogState = TemplateDialogResult & { isSubmitting: boolean };

/**
 * Saving a report template: over the open one or as a new one, its name,
 * and whether everyone sees it (shared) or only its maker (personal).
 */
export class TemplateDialog extends Component<
  TemplateDialogProps,
  TemplateDialogState
> {
  constructor(props: TemplateDialogProps) {
    super(props);
    const { active, mode, newName } = props;
    // Only its maker saves over a template; anyone else saves a new one.
    const target = mode === "save" && active?.canEdit ? "overwrite" : "new";

    this.state = {
      target,
      name: target === "overwrite" && active ? active.name : newName,
      scope: target === "overwrite" && active ? active.scope : "personal",
      start: mode === "create" ? "blank" : "current",
      isSubmitting: false,
    };
  }

  private setTarget = (target: TemplateDialogResult["target"]) => {
    const { active, newName } = this.props;

    this.setState({
      target,
      name: target === "overwrite" && active ? active.name : newName,
      scope: target === "overwrite" && active ? active.scope : this.state.scope,
    });
  };

  private handleSubmit = async () => {
    if (this.state.isSubmitting) return;
    this.setState({ isSubmitting: true });
    const { isSubmitting: _, ...result } = this.state;
    const isSaved = await this.props.onSubmit({
      ...result,
      name: result.name.trim(),
    });

    if (!isSaved) this.setState({ isSubmitting: false });
  };

  private renderField(label: string, children: React.ReactNode) {
    return (
      <div className="flex flex-col gap-1.5">
        <span className="text-sm font-semibold text-foreground">{label}</span>
        {children}
      </div>
    );
  }

  render() {
    const { active, language, mode, onCancel } = this.props;
    const { isSubmitting, name, scope, start, target } = this.state;
    const t = getDictionary(language).analysis.savedViews.dialog;
    const title =
      mode === "copy"
        ? t.copyTitle
        : mode === "create"
          ? t.createTitle
          : t.saveTitle;

    return (
      <Modal.Backdrop isOpen onOpenChange={(open) => !open && onCancel()}>
        <Modal.Container placement="center" size="md">
          <Modal.Dialog className="p-0">
            <div className="flex flex-col gap-5 p-6">
              <Modal.Heading className="text-lg font-bold text-foreground">
                {title}
              </Modal.Heading>

              {mode === "save" && active && !active.canEdit ? (
                <p className="rounded-xl bg-[var(--default)] px-3 py-2.5 text-sm text-muted">
                  {t.notYours(
                    // A shared one is the admins' to change, whoever made it.
                    active.scope === "shared" ? null : active.createdBy,
                  )}
                </p>
              ) : null}

              {mode === "save" && active?.canEdit
                ? this.renderField(
                    t.target,
                    <SegmentedControl
                      aria-label={t.target}
                      options={[
                        { id: "overwrite", label: t.overwrite(active.name) },
                        { id: "new", label: t.asNew },
                      ]}
                      value={target}
                      onChange={this.setTarget}
                    />,
                  )
                : null}

              {mode === "create"
                ? this.renderField(
                    t.start,
                    <SegmentedControl
                      aria-label={t.start}
                      options={[
                        { id: "blank", label: t.startBlank },
                        { id: "current", label: t.startCurrent },
                      ]}
                      value={start}
                      onChange={(next) => this.setState({ start: next })}
                    />,
                  )
                : null}

              {this.renderField(
                t.name,
                <Input
                  bordered
                  aria-label={t.name}
                  borderColor="separator"
                  borderRadius="xl"
                  inputClassName="min-w-0 text-sm font-semibold placeholder:font-normal"
                  inputProps={{
                    autoFocus: true,
                    maxLength: 80,
                    onKeyDown: (
                      event: React.KeyboardEvent<HTMLInputElement>,
                    ) => {
                      if (event.key === "Enter") void this.handleSubmit();
                    },
                  }}
                  isDisabled={isSubmitting}
                  placeholder={t.namePlaceholder}
                  value={name}
                  variant="primary"
                  wrapperProps={{ className: "h-10 bg-field-background" }}
                  onChange={(next) => this.setState({ name: next })}
                />,
              )}

              {this.renderField(
                t.scope,
                <>
                  <SegmentedControl
                    aria-label={t.scope}
                    options={[
                      {
                        id: "shared",
                        isDisabled: !this.props.canManageShared,
                        label:
                          getDictionary(language).analysis.savedViews
                            .scopeFilter.shared,
                        icon: Users,
                      },
                      {
                        id: "personal",
                        label:
                          getDictionary(language).analysis.savedViews
                            .scopeFilter.personal,
                        icon: Lock,
                      },
                    ]}
                    value={scope}
                    onChange={(next) => this.setState({ scope: next })}
                  />
                  <p className="text-xs text-muted">
                    {scope === "shared" ? t.sharedHint : t.personalHint}
                    {this.props.canManageShared
                      ? null
                      : ` ${t.sharedAdminOnly}`}
                  </p>
                </>,
              )}

              <div className="flex justify-end gap-2 pt-1">
                <Button
                  borderRadius="lg"
                  isDisabled={isSubmitting}
                  variant="outline"
                  onPress={onCancel}
                >
                  {t.cancel}
                </Button>
                <Button
                  borderRadius="lg"
                  className="font-bold"
                  isDisabled={isSubmitting || !name.trim()}
                  startContent={
                    isSubmitting ? (
                      <LoaderCircle className="animate-spin" size={16} />
                    ) : undefined
                  }
                  variant="primary"
                  onPress={this.handleSubmit}
                >
                  {t.submit}
                </Button>
              </div>
            </div>
          </Modal.Dialog>
        </Modal.Container>
      </Modal.Backdrop>
    );
  }
}
