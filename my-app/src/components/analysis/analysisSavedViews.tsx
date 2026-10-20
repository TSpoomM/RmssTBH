"use client";

import { Component, useTransition, type ChangeEvent } from "react";
import { useRouter } from "next/navigation";
import clsx from "clsx";
import { Bookmark, Check, LoaderCircle, Save, Trash2 } from "lucide-react";

import { Select } from "@/src/components/ui/select";
import { Toast } from "@/src/components/ui/toast";
import type { AnalysisViewModel } from "@/src/core/models/analysis/analysisWidget.model";
import { getDictionary } from "@/src/i18n/dictionary";
import { sanitizeAnalysisQuery } from "@/src/lib/analysisWidgets";
import type { LanguageMode } from "@/src/lib/navigation";
import {
  deleteAnalysisView,
  saveAnalysisView,
} from "@/src/app/(dashboard)/analysis/actions";

type AnalysisSavedViewsProps = {
  currentSearch: string;
  isDisabled: boolean;
  language: LanguageMode;
  savedViews: AnalysisViewModel[];
};

type SavedViewsComponentProps = AnalysisSavedViewsProps & {
  isPending: boolean;
  onDelete: (view: AnalysisViewModel) => Promise<boolean>;
  onLoad: (view: AnalysisViewModel) => void;
  onSave: (name: string) => Promise<boolean>;
};

type SavedViewsComponentState = {
  isConfirmingDelete: boolean;
  isSubmitting: boolean;
  name: string;
};

// The picker is an action menu: it always shows this entry, so picking the view
// that is already open re-applies it instead of doing nothing.
const loadViewKey = "__load__";

const buttonClassName =
  "inline-flex h-10 shrink-0 items-center gap-1.5 rounded-xl border border-separator px-3.5 text-sm font-semibold text-muted transition-colors hover:border-accent hover:text-accent disabled:opacity-40 disabled:hover:border-separator disabled:hover:text-muted";

class SavedViewsComponent extends Component<
  SavedViewsComponentProps,
  SavedViewsComponentState
> {
  state: SavedViewsComponentState = {
    isConfirmingDelete: false,
    isSubmitting: false,
    name: "",
  };

  private getT() {
    return getDictionary(this.props.language).analysis.savedViews;
  }

  // Which view is open is a fact about the URL, not local state: it stays right
  // after a reload, a shared link, or an edit that moves away from the view.
  private getOpenView() {
    const query = sanitizeAnalysisQuery(this.props.currentSearch);

    return this.props.savedViews.find((view) => view.query === query);
  }

  private isBusy() {
    return (
      this.props.isDisabled || this.props.isPending || this.state.isSubmitting
    );
  }

  private handleSelect = (key: string) => {
    if (key === loadViewKey) {
      return;
    }

    this.setState({ isConfirmingDelete: false });

    const view = this.props.savedViews.find((item) => String(item.id) === key);

    if (view) {
      this.props.onLoad(view);
    }
  };

  private handleNameChange = (event: ChangeEvent<HTMLInputElement>) => {
    this.setState({ name: event.target.value });
  };

  private handleSave = async () => {
    const name = this.state.name.trim();
    const t = this.getT();

    if (!name) {
      Toast.alert({
        status: "warning",
        title: t.nameRequiredTitle,
        description: t.nameRequiredDescription,
      });

      return;
    }

    this.setState({ isSubmitting: true });

    const isSaved = await this.props.onSave(name);

    this.setState({ isSubmitting: false, name: isSaved ? "" : this.state.name });
  };

  private handleDelete = async () => {
    const view = this.getOpenView();

    if (!view) {
      return;
    }

    // Deleting is shared with everyone, so the button asks once before it runs.
    if (!this.state.isConfirmingDelete) {
      this.setState({ isConfirmingDelete: true });

      return;
    }

    this.setState({ isSubmitting: true });

    await this.props.onDelete(view);

    this.setState({ isConfirmingDelete: false, isSubmitting: false });
  };

  private renderDeleteButton(view: AnalysisViewModel) {
    const { isConfirmingDelete } = this.state;
    const t = this.getT();

    return (
      <button
        className={clsx(
          buttonClassName,
          isConfirmingDelete &&
            "border-danger text-danger hover:border-danger hover:text-danger",
        )}
        disabled={this.isBusy()}
        title={t.deleteTitle(view.name)}
        type="button"
        onClick={this.handleDelete}
      >
        <Trash2 size={16} />
        {isConfirmingDelete ? t.deleteConfirm : t.delete}
      </button>
    );
  }

  private renderSaveIcon() {
    if (this.state.isSubmitting) {
      return <LoaderCircle className="animate-spin" size={16} />;
    }

    return this.state.name.trim() ? (
      <Check size={16} strokeWidth={2.6} />
    ) : (
      <Save size={16} />
    );
  }

  render() {
    const { savedViews } = this.props;
    const { name } = this.state;
    const isBusy = this.isBusy();
    const openView = this.getOpenView();
    const t = this.getT();

    return (
      <div className="flex min-w-0 flex-col flex-wrap gap-2 sm:flex-row sm:flex-wrap sm:items-center">
        <Select
          bordered
          aria-label={t.ariaLabel}
          borderColor="separator"
          borderRadius="lg"
          className="min-w-0 sm:w-56"
          emptyContent={t.empty}
          isDisabled={isBusy}
          options={[
            {
              id: loadViewKey,
              label: openView ? t.viewing(openView.name) : t.loadPlaceholder,
            },
            ...savedViews.map((view) => ({
              id: String(view.id),
              label: view.name,
            })),
          ]}
          selectedKey={loadViewKey}
          triggerClassName="bg-field-background"
          onSelectionChange={this.handleSelect}
        />

        {openView ? this.renderDeleteButton(openView) : null}

        <div className="flex min-w-0 flex-1 items-center gap-2">
          <label className="sr-only" htmlFor="analysis-view-name">
            {t.nameLabel}
          </label>
          <div className="flex h-10 min-w-0 flex-1 items-center gap-2 rounded-xl border border-separator bg-field-background px-3 sm:max-w-52">
            <Bookmark className="shrink-0 text-muted" size={16} />
            <input
              className="min-w-0 flex-1 bg-transparent text-sm font-semibold text-foreground outline-none placeholder:font-normal placeholder:text-field-placeholder"
              disabled={isBusy}
              id="analysis-view-name"
              maxLength={80}
              placeholder={t.namePlaceholder}
              type="text"
              value={name}
              onChange={this.handleNameChange}
            />
          </div>
          <button
            className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-xl bg-accent px-4 text-sm font-bold text-accent-foreground shadow-sm transition-colors hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-40"
            disabled={isBusy}
            type="button"
            onClick={this.handleSave}
          >
            {this.renderSaveIcon()}
            {t.save}
          </button>
        </div>
      </div>
    );
  }
}

export function AnalysisSavedViews(props: AnalysisSavedViewsProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const t = getDictionary(props.language).analysis.savedViews;

  const handleLoad = (view: AnalysisViewModel) => {
    startTransition(() => {
      router.replace(`/analysis${view.query}`, { scroll: false });
    });
  };

  const handleSave = async (name: string) => {
    const result = await saveAnalysisView(name, props.currentSearch, props.language);

    if (!result.ok) {
      Toast.alert({ status: "danger", title: result.error });

      return false;
    }

    Toast.alert({
      status: "success",
      title: t.savedTitle,
      description: t.savedDescription(name),
    });
    startTransition(() => router.refresh());

    return true;
  };

  const handleDelete = async (view: AnalysisViewModel) => {
    const result = await deleteAnalysisView(view.id, props.language);

    if (!result.ok) {
      Toast.alert({ status: "danger", title: result.error });

      return false;
    }

    Toast.alert({
      status: "success",
      title: t.deletedTitle,
      description: t.deletedDescription(view.name),
    });
    startTransition(() => router.refresh());

    return true;
  };

  return (
    <SavedViewsComponent
      {...props}
      isPending={isPending}
      onDelete={handleDelete}
      onLoad={handleLoad}
      onSave={handleSave}
    />
  );
}
