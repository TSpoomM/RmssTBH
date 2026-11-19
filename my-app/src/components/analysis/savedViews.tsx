"use client";

import type {
  AnalysisPresetModel,
  AnalysisViewModel,
} from "@/src/core/models/analysis";
import type { LanguageMode } from "@/src/lib/navigation";

import { Component } from "react";
import clsx from "clsx";
import { Bookmark, Check, LoaderCircle, Save, Trash2 } from "lucide-react";

import { SearchSelect } from "@/src/components/analysis/searchSelect";
import { Button } from "@/src/components/ui/button";
import { Input } from "@/src/components/ui/input";
import { Toast } from "@/src/components/ui/toast";
import {
  DashboardNavigationContext,
  type DashboardNavigation,
} from "@/src/components/ui/dashboardNavigationContext";
import { getDictionary } from "@/src/i18n/dictionary";
import {
  buildAnalysisQuery,
  sanitizeAnalysisQuery,
  widgetParamKey,
} from "@/src/lib/analysisQuery";
import { getPresetLabel } from "@/src/components/analysis/presetPresentation";
import { analysisReportTemplates } from "@/src/core/domain/analysis/presets";
import { presetToWidgets } from "@/src/core/domain/analysis/widgets";

// A report template's charts under the page's current filter, as the
// page's query string.
const templateQuery = (
  template: AnalysisPresetModel,
  currentSearch: string,
) => {
  const params = new URLSearchParams(currentSearch);

  params.delete(widgetParamKey);

  return sanitizeAnalysisQuery(
    buildAnalysisQuery(presetToWidgets(template.widgets), params),
  );
};

const templateKey = (template: AnalysisPresetModel) =>
  `template:${template.id}`;

export type AnalysisViewActionResult =
  | { ok: true }
  | { ok: false; error: string };
export type AnalysisSavedViewActions = {
  saveView: (
    name: string,
    search: string,
    language: LanguageMode,
  ) => Promise<AnalysisViewActionResult>;
  deleteView: (
    id: number,
    language: LanguageMode,
  ) => Promise<AnalysisViewActionResult>;
};

type AnalysisSavedViewsProps = AnalysisSavedViewActions & {
  currentSearch: string;
  isDisabled: boolean;
  language: LanguageMode;
  savedViews: AnalysisViewModel[];
};

type SavedViewsComponentProps = AnalysisSavedViewsProps & {
  isPending: boolean;
  onDelete: (view: AnalysisViewModel) => Promise<boolean>;
  onLoad: (view: AnalysisViewModel) => void;
  onLoadTemplate: (template: AnalysisPresetModel) => void;
  onSave: (name: string) => Promise<boolean>;
};

type SavedViewsComponentState = {
  isConfirmingDelete: boolean;
  isSubmitting: boolean;
  name: string;
};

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

  // The report template the page shows, if its charts are a template's.
  private getOpenTemplate() {
    const query = sanitizeAnalysisQuery(this.props.currentSearch);

    return analysisReportTemplates.find(
      (template) => templateQuery(template, this.props.currentSearch) === query,
    );
  }

  private isBusy() {
    return (
      this.props.isDisabled || this.props.isPending || this.state.isSubmitting
    );
  }

  private handleSelect = (key: string) => {
    this.setState({ isConfirmingDelete: false });

    const template = analysisReportTemplates.find(
      (item) => templateKey(item) === key,
    );

    if (template) {
      this.props.onLoadTemplate(template);

      return;
    }

    const view = this.props.savedViews.find((item) => String(item.id) === key);

    if (view) {
      this.props.onLoad(view);
    }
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

    this.setState({
      isSubmitting: false,
      name: isSaved ? "" : this.state.name,
    });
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
      <Button
        bordered
        borderColor="separator"
        borderRadius="xl"
        className={clsx(
          buttonClassName,
          isConfirmingDelete &&
            "border-danger text-danger hover:border-danger hover:text-danger",
        )}
        isDisabled={this.isBusy()}
        title={t.deleteTitle(view.name)}
        type="button"
        variant="outline"
        onClick={this.handleDelete}
      >
        <Trash2 size={16} />
        {isConfirmingDelete ? t.deleteConfirm : t.delete}
      </Button>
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
    const openTemplate = openView ? undefined : this.getOpenTemplate();
    const t = this.getT();
    const { language } = this.props;
    const openName =
      openView?.name ??
      (openTemplate ? getPresetLabel(openTemplate, language) : undefined);

    return (
      <div className="flex min-w-0 flex-col flex-wrap gap-2 sm:flex-row sm:flex-wrap sm:items-center">
        {/* An action menu: it keeps showing what is open, so picking the
            view that is already open re-applies it. */}
        <SearchSelect
          bordered
          aria-label={t.ariaLabel}
          borderColor="separator"
          borderRadius="lg"
          className="min-w-0 sm:w-72"
          emptyContent={t.empty}
          isDisabled={isBusy}
          language={language}
          options={[
            // The standard report templates first; they cannot be deleted.
            ...analysisReportTemplates.map((template) => ({
              id: templateKey(template),
              label: getPresetLabel(template, language),
              description: t.template,
            })),
            ...savedViews.map((view) => ({
              id: String(view.id),
              label: view.name,
              description: t.savedByPeople,
            })),
          ]}
          placeholder={openName ? t.viewing(openName) : t.loadPlaceholder}
          selectedKey=""
          triggerClassName="bg-field-background"
          onSelectionChange={this.handleSelect}
        />

        {openView ? this.renderDeleteButton(openView) : null}

        <div className="flex min-w-0 flex-1 items-center gap-2">
          <Input
            bordered
            aria-label={t.nameLabel}
            borderColor="separator"
            borderRadius="xl"
            className="min-w-0 flex-1 sm:max-w-52"
            inputClassName="min-w-0 text-sm font-semibold placeholder:font-normal"
            inputProps={{ id: "analysis-view-name", maxLength: 80 }}
            isDisabled={isBusy}
            placeholder={t.namePlaceholder}
            prefix={<Bookmark className="shrink-0 text-muted" size={16} />}
            value={name}
            variant="primary"
            wrapperProps={{ className: "h-10 bg-field-background" }}
            onChange={(name) => this.setState({ name })}
          />
          <Button
            borderRadius="xl"
            className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-xl bg-accent px-4 text-sm font-bold text-accent-foreground shadow-sm transition-colors hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-40"
            isDisabled={isBusy}
            type="button"
            variant="primary"
            onClick={this.handleSave}
          >
            {this.renderSaveIcon()}
            {t.save}
          </Button>
        </div>
      </div>
    );
  }
}

export class AnalysisSavedViews extends Component<
  AnalysisSavedViewsProps,
  { isPending: boolean }
> {
  static contextType = DashboardNavigationContext;
  declare context: DashboardNavigation | null;
  state = { isPending: false };

  componentDidUpdate(prevProps: AnalysisSavedViewsProps) {
    if (
      prevProps.currentSearch !== this.props.currentSearch ||
      prevProps.savedViews !== this.props.savedViews
    ) {
      if (this.state.isPending) this.setState({ isPending: false });
    }
  }

  private handleLoad = (view: AnalysisViewModel) => {
    if (sanitizeAnalysisQuery(this.props.currentSearch) === view.query) {
      this.context?.router.refresh();

      return;
    }
    this.setState({ isPending: true });
    this.context?.router.replace(`/analysis${view.query}`, { scroll: false });
  };

  // Opens a report template: its charts replace the page's, under the
  // page's filter.
  private handleLoadTemplate = (template: AnalysisPresetModel) => {
    const query = templateQuery(template, this.props.currentSearch);

    if (sanitizeAnalysisQuery(this.props.currentSearch) === query) {
      this.context?.router.refresh();

      return;
    }
    this.setState({ isPending: true });
    this.context?.router.replace(`/analysis${query}`, { scroll: false });
  };

  private handleSave = async (name: string) => {
    const t = getDictionary(this.props.language).analysis.savedViews;

    this.setState({ isPending: true });
    const result = await this.props.saveView(
      name,
      this.props.currentSearch,
      this.props.language,
    );

    if (!result.ok) {
      Toast.alert({ status: "danger", title: result.error });
      this.setState({ isPending: false });

      return false;
    }

    Toast.alert({
      status: "success",
      title: t.savedTitle,
      description: t.savedDescription(name),
    });
    this.context?.router.refresh();

    return true;
  };

  private handleDelete = async (view: AnalysisViewModel) => {
    const t = getDictionary(this.props.language).analysis.savedViews;

    this.setState({ isPending: true });
    const result = await this.props.deleteView(view.id, this.props.language);

    if (!result.ok) {
      Toast.alert({ status: "danger", title: result.error });
      this.setState({ isPending: false });

      return false;
    }

    Toast.alert({
      status: "success",
      title: t.deletedTitle,
      description: t.deletedDescription(view.name),
    });
    this.context?.router.refresh();

    return true;
  };

  render() {
    return (
      <SavedViewsComponent
        {...this.props}
        isPending={this.state.isPending}
        onDelete={this.handleDelete}
        onLoad={this.handleLoad}
        onLoadTemplate={this.handleLoadTemplate}
        onSave={this.handleSave}
      />
    );
  }
}
