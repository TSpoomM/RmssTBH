"use client";

import type {
  AnalysisViewModel,
  AnalysisViewScope,
} from "@/src/core/models/analysis";
import type { LanguageMode } from "@/src/lib/navigation";

import { Component } from "react";
import clsx from "clsx";
import {
  Copy,
  LayoutTemplate,
  Plus,
  Save,
  Trash2,
  User,
  Users,
} from "lucide-react";

import { SearchSelect } from "@/src/components/pages/analysis/searchSelect";
import {
  TemplateDialog,
  type TemplateDialogMode,
  type TemplateDialogResult,
} from "@/src/components/pages/analysis/templateDialog";
import { Button } from "@/src/components/ui/button";
import { Toast } from "@/src/components/ui/toast";
import {
  DashboardNavigationContext,
  type DashboardNavigation,
} from "@/src/components/ui/dashboardNavigationContext";
import { analysisReportTemplates } from "@/src/core/domain/analysis/presets";
import { getDictionary } from "@/src/i18n/dictionary";
import {
  readViewParam,
  sanitizeAnalysisQuery,
  withViewParam,
} from "@/src/lib/analysisQuery";
import {
  buildFilterQuery,
  parseFilterRecord,
  searchParamsToRecord,
} from "@/src/lib/dashboard/filter";

export type AnalysisViewActionResult =
  | { ok: true; id?: number }
  | { ok: false; error: string };
export type AnalysisSavedViewActions = {
  /** A new template. */
  saveView: (
    name: string,
    search: string,
    scope: AnalysisViewScope,
    language: LanguageMode,
  ) => Promise<AnalysisViewActionResult>;
  /** Overwrites a template: its name, charts and who sees it. */
  updateView: (
    id: number,
    name: string,
    search: string,
    scope: AnalysisViewScope,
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
  /** Admins and above make and change shared templates. */
  canManageShared: boolean;
};

// Only the page's filter, as a query.
const filterOnly = (search: string) =>
  buildFilterQuery(
    parseFilterRecord(
      searchParamsToRecord(new URLSearchParams(search.replace(/^\?/, ""))),
    ),
  );

/**
 * What a template opens as: its own query, or, for a built-in no one has
 * edited, its charts under the page's filter.
 */
export const openQuery = (view: AnalysisViewModel, currentSearch: string) => {
  if (view.id > 0) return sanitizeAnalysisQuery(view.query);
  const params = new URLSearchParams(
    filterOnly(currentSearch).replace(/^\?/, ""),
  );

  new URLSearchParams(view.query.replace(/^\?/, "")).forEach((value, key) =>
    params.append(key, value),
  );

  return sanitizeAnalysisQuery(`?${params.toString()}`);
};

// The template a `view` param names: by id, or a built-in by its place
// even after it has been edited (and so has a row of its own).
const findByParam = (views: AnalysisViewModel[], id: number | null) => {
  if (id === null) return undefined;
  const templateId = id < 0 ? analysisReportTemplates[-id - 1]?.id : null;

  return views.find(
    (view) =>
      view.id === id || (!!templateId && view.templateId === templateId),
  );
};

const buttonClassName =
  "inline-flex h-10 shrink-0 items-center gap-1.5 rounded-xl border border-separator px-3.5 text-sm font-semibold text-muted transition-colors hover:border-accent hover:text-accent disabled:opacity-40 disabled:hover:border-separator disabled:hover:text-muted";

type AnalysisSavedViewsState = {
  isPending: boolean;
  isConfirmingDelete: boolean;
  dialog: TemplateDialogMode | null;
};

// The picker's groups: shared (the standard templates first) and personal.
const viewGroups = ["shared", "personal"] as const;

/**
 * The page's report templates: open one (shared or personal, the standard
 * ones among the shared), save the page over it or as a new one, copy or
 * delete it, or start a new one.
 */
export class AnalysisSavedViews extends Component<
  AnalysisSavedViewsProps,
  AnalysisSavedViewsState
> {
  static contextType = DashboardNavigationContext;
  declare context: DashboardNavigation | null;
  state: AnalysisSavedViewsState = {
    isPending: false,
    isConfirmingDelete: false,
    dialog: null,
  };

  componentDidMount() {
    this.markOpenView();
  }

  componentDidUpdate(prevProps: AnalysisSavedViewsProps) {
    if (
      prevProps.currentSearch !== this.props.currentSearch ||
      prevProps.savedViews !== this.props.savedViews
    ) {
      if (this.state.isPending) this.setState({ isPending: false });
      this.markOpenView();
    }
  }

  // A page showing a template's charts, with no template marked (a link or
  // an old URL), marks it, so it stays the one edited once the charts change.
  private markOpenView() {
    const { currentSearch, savedViews } = this.props;

    if (readViewParam(currentSearch) !== null) return;
    const query = sanitizeAnalysisQuery(currentSearch);
    const view = savedViews.find(
      (item) => openQuery(item, currentSearch) === query,
    );

    if (view) {
      window.history.replaceState(
        null,
        "",
        `${window.location.pathname}${withViewParam(currentSearch, view.id)}`,
      );
    }
  }

  private getT() {
    return getDictionary(this.props.language).analysis.savedViews;
  }

  private isBusy() {
    return this.props.isDisabled || this.state.isPending;
  }

  // The template worked on: the one the URL says was opened (it stays so
  // after its charts change, or a reload), else one whose charts are on
  // the page.
  private getActiveView() {
    const { currentSearch, savedViews } = this.props;
    const query = sanitizeAnalysisQuery(currentSearch);

    return (
      findByParam(savedViews, readViewParam(currentSearch)) ??
      savedViews.find((view) => openQuery(view, currentSearch) === query)
    );
  }

  // Whether the page differs from the active template.
  private isDirty(view: AnalysisViewModel) {
    const { currentSearch } = this.props;

    return (
      sanitizeAnalysisQuery(currentSearch) !== openQuery(view, currentSearch)
    );
  }

  // A name not yet taken: "Name (copy)", "Name (copy 2)", ...
  private copyName(name: string) {
    const t = this.getT();
    const taken = new Set(this.props.savedViews.map((view) => view.name));

    for (let count = 1; ; count += 1) {
      const candidate = t.copyName(name, count).slice(0, 80);

      if (!taken.has(candidate)) return candidate;
    }
  }

  // To `query`, through the server (new charts load).
  private navigate(query: string) {
    const current = this.props.currentSearch.replace(/^\?/, "");

    if (query.replace(/^\?/, "") === current) {
      this.context?.router.refresh();

      return;
    }
    this.setState({ isPending: true });
    this.context?.router.replace(`/analysis${query}`, { scroll: false });
  }

  private handleSelect = (key: string) => {
    const view = this.props.savedViews.find((item) => String(item.id) === key);

    this.setState({ isConfirmingDelete: false });
    if (view) {
      this.navigate(
        withViewParam(openQuery(view, this.props.currentSearch), view.id),
      );
    }
  };

  private fail(error: string) {
    Toast.alert({ status: "danger", title: error });
    this.setState({ isPending: false });

    return false;
  }

  private handleDialogSubmit = async (result: TemplateDialogResult) => {
    const { currentSearch, language } = this.props;
    const t = this.getT();
    const active = this.getActiveView();

    if (!result.name) {
      Toast.alert({
        status: "warning",
        title: t.nameRequiredTitle,
        description: t.nameRequiredDescription,
      });

      return false;
    }
    this.setState({ isPending: true });

    if (result.target === "overwrite" && active?.canEdit) {
      const query = sanitizeAnalysisQuery(currentSearch);
      const saved = await this.props.updateView(
        active.id,
        result.name,
        query,
        result.scope,
        language,
      );

      if (!saved.ok) return this.fail(saved.error);
      Toast.alert({
        status: "success",
        title: t.updatedTitle,
        description: t.updatedDescription(result.name),
      });
      this.setState({ dialog: null });
      this.navigate(withViewParam(query, active.id));

      return true;
    }

    const query = sanitizeAnalysisQuery(
      result.start === "blank" ? filterOnly(currentSearch) : currentSearch,
    );
    const saved = await this.props.saveView(
      result.name,
      query,
      result.scope,
      language,
    );

    if (!saved.ok) return this.fail(saved.error);
    Toast.alert({
      status: "success",
      title: t.createdTitle,
      description: t.createdDescription(result.name),
    });
    // The new template is the one open.
    this.setState({ dialog: null });
    this.navigate(withViewParam(query, saved.id ?? null));

    return true;
  };

  private handleDelete = async () => {
    const view = this.getActiveView();
    const t = this.getT();

    if (!view) return;
    // Templates are shared with others, so the button asks once first.
    if (!this.state.isConfirmingDelete) {
      this.setState({ isConfirmingDelete: true });

      return;
    }
    this.setState({ isPending: true, isConfirmingDelete: false });
    const result = await this.props.deleteView(view.id, this.props.language);

    if (!result.ok) {
      this.fail(result.error);

      return;
    }
    Toast.alert({
      status: "success",
      title: t.deletedTitle,
      description: t.deletedDescription(view.name),
    });
    // No longer open: the charts stay, as an unsaved page.
    this.navigate(withViewParam(this.props.currentSearch, null));
  };

  // Who sees it and, for a shared one, who made it.
  private describe(view: AnalysisViewModel) {
    const t = this.getT();

    if (view.scope === "personal") return t.personal;
    if (view.templateId) return t.builtIn;
    const maker = view.isMine
      ? t.byYou
      : view.createdBy
        ? t.by(view.createdBy)
        : null;

    return maker ? `${t.shared} · ${maker}` : t.shared;
  }

  // The kind of template at a glance: standard, shared or personal.
  private iconOf(view: AnalysisViewModel) {
    const Icon =
      view.scope === "personal"
        ? User
        : view.templateId
          ? LayoutTemplate
          : Users;

    return <Icon aria-hidden size={16} />;
  }

  private renderDialog() {
    const { dialog } = this.state;
    const active = this.getActiveView();

    if (!dialog) return null;

    return (
      <TemplateDialog
        active={dialog === "create" ? undefined : active}
        canManageShared={this.props.canManageShared}
        language={this.props.language}
        mode={dialog}
        newName={
          active && dialog !== "create" ? this.copyName(active.name) : ""
        }
        onCancel={() => this.setState({ dialog: null })}
        onSubmit={this.handleDialogSubmit}
      />
    );
  }

  render() {
    const { language, savedViews } = this.props;
    const { isConfirmingDelete } = this.state;
    const t = this.getT();
    const isBusy = this.isBusy();
    const active = this.getActiveView();
    const isDirty = active ? this.isDirty(active) : true;

    return (
      <div className="flex min-w-0 flex-col flex-wrap gap-2 sm:flex-row sm:flex-wrap sm:items-center">
        {/* An action menu: it keeps showing what is open, so picking the
            template that is already open re-applies it. */}
        <SearchSelect
          bordered
          allGroupsLabel={t.groups.all}
          aria-label={t.ariaLabel}
          borderColor="separator"
          borderRadius="lg"
          className="min-w-0 sm:w-72"
          emptyContent={t.empty}
          groups={viewGroups.map((id) => ({
            id,
            label: t.groups[id],
          }))}
          isDisabled={isBusy}
          language={language}
          options={savedViews.map((view) => ({
            id: String(view.id),
            label: view.name,
            textValue: view.name,
            description: this.describe(view),
            group: view.scope,
            icon: this.iconOf(view),
            badge: view.id === active?.id ? t.open : undefined,
          }))}
          placeholder={
            active
              ? isDirty
                ? t.editing(active.name)
                : t.viewing(active.name)
              : t.loadPlaceholder
          }
          popoverClassName="min-w-[min(26rem,calc(100vw-2rem))] rounded-2xl"
          searchPlaceholder={t.searchPlaceholder}
          selectedKey=""
          triggerClassName="bg-field-background"
          onSelectionChange={this.handleSelect}
        />

        <Button
          bordered
          borderColor="separator"
          borderRadius="xl"
          className={clsx(
            buttonClassName,
            isDirty && "border-accent text-accent hover:bg-accent-soft",
          )}
          isDisabled={isBusy}
          title={t.saveTitle}
          type="button"
          variant="outline"
          onClick={() =>
            this.setState({ dialog: "save", isConfirmingDelete: false })
          }
        >
          {active && isDirty ? (
            <span
              aria-label={t.unsaved}
              className="size-2 rounded-full bg-accent"
            />
          ) : (
            <Save size={16} />
          )}
          {t.save}
        </Button>

        {active ? (
          <>
            <Button
              bordered
              borderColor="separator"
              borderRadius="xl"
              className={buttonClassName}
              isDisabled={isBusy}
              type="button"
              variant="outline"
              onClick={() =>
                this.setState({ dialog: "copy", isConfirmingDelete: false })
              }
            >
              <Copy size={16} />
              {t.copy}
            </Button>
            <Button
              bordered
              borderColor="separator"
              borderRadius="xl"
              className={clsx(
                buttonClassName,
                isConfirmingDelete &&
                  "border-danger text-danger hover:border-danger hover:text-danger",
              )}
              isDisabled={isBusy || !active.canEdit}
              title={active.canEdit ? t.deleteTitle(active.name) : t.readOnly}
              type="button"
              variant="outline"
              onClick={this.handleDelete}
            >
              <Trash2 size={16} />
              {isConfirmingDelete ? t.deleteConfirm : t.delete}
            </Button>
          </>
        ) : null}

        <Button
          borderRadius="xl"
          className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-xl bg-accent px-4 text-sm font-bold text-accent-foreground shadow-sm transition-colors hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-40"
          isDisabled={isBusy}
          type="button"
          variant="primary"
          onClick={() =>
            this.setState({ dialog: "create", isConfirmingDelete: false })
          }
        >
          <Plus size={16} />
          {t.newTemplate}
        </Button>

        {this.renderDialog()}
      </div>
    );
  }
}
