"use client";

import type {
  ActivityAction,
  ActivityEntryModel,
  LogFilter,
  LogPage,
  LogUserOption,
  TemplateHistoryEntryModel,
} from "@/src/core/models/activity";
import type { LanguageMode } from "@/src/lib/navigation";

import { Component, type ReactNode } from "react";
import Link from "next/link";
import clsx from "clsx";
import { ExternalLink, History } from "lucide-react";

import { Panel } from "@/src/components/layout/panel";
import { LogsFilterForm } from "@/src/components/pages/logs/filterForm";
import { siteConfig } from "@/src/config/site";
import { getDictionary } from "@/src/i18n/dictionary";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeaderCell,
  TableRow,
} from "@/src/components/ui/table";
import { isSitePath } from "@/src/lib/sitePath";

export type LogsTab = "activity" | "history";

type LogsPageViewProps = {
  tab: LogsTab;
  filter: LogFilter;
  users: LogUserOption[];
  /** The page of the tab shown; null for the other tab. */
  activity: LogPage<ActivityEntryModel> | null;
  history: LogPage<TemplateHistoryEntryModel> | null;
  language: LanguageMode;
};

type Text = ReturnType<typeof getDictionary>["pages"]["logs"];

// Each kind of action in its own colour: looking, clicking, signing in,
// and changing things.
const toneOf = (action: string) => {
  if (action === "page.view") return "bg-[var(--default)] text-muted";
  if (action === "ui.click") return "bg-accent-soft text-accent";
  if (action === "auth.loginFailed" || action.endsWith("delete"))
    return "bg-danger-soft text-danger";
  if (action.startsWith("auth.")) return "bg-warning-soft text-warning";

  return "bg-success-soft text-success";
};

// A query string as it reads, where it can be read.
const decode = (value: string) => {
  try {
    return decodeURIComponent(value.replace(/\+/g, " "));
  } catch {
    return value;
  }
};

const countParams = (query: string | null, key: string) =>
  query === null
    ? 0
    : new URLSearchParams(query.replace(/^\?/, "")).getAll(key).length;
const chartCount = (query: string | null) => countParams(query, "w");
const textCount = (query: string | null) => countParams(query, "tx");

/** The logs page: the activity log, or the analysis templates' history. */
export class LogsPageView extends Component<LogsPageViewProps> {
  private get t(): Text {
    return getDictionary(this.props.language).pages.logs;
  }

  // This page's address with `changes` made to its filter (page 1 unless
  // `changes` says otherwise).
  private href(changes: Record<string, string | number | undefined>) {
    const { filter, tab } = this.props;
    const params = new URLSearchParams();
    const values: Record<string, string | number | undefined> = {
      tab: tab === "history" ? "history" : undefined,
      user: filter.userId,
      action: filter.action,
      from: filter.from,
      to: filter.to,
      q: filter.search,
      view: filter.viewId,
      ...changes,
    };

    Object.entries(values).forEach(([key, value]) => {
      if (
        value !== undefined &&
        value !== "" &&
        !(key === "page" && value === 1)
      )
        params.set(key, String(value));
    });
    const query = params.toString();

    return `/logs${query ? `?${query}` : ""}`;
  }

  private formatTime(value: string) {
    return new Intl.DateTimeFormat(
      this.props.language === "th" ? "th-TH" : "en-GB",
      { dateStyle: "medium", timeStyle: "medium" },
    ).format(new Date(value));
  }

  // The menu's name for the page at `path`, else the path itself.
  private pageLabel(path: string) {
    const pathname = path.split("?")[0] || "/";
    const dictionary = getDictionary(this.props.language);
    const item = siteConfig.navItems.find(
      (navItem) =>
        pathname === navItem.href || pathname.startsWith(`${navItem.href}/`),
    );

    if (item) return dictionary.sidebar.items[item.key];
    if (pathname === "/") return this.t.pages.home;
    if (pathname === "/login") return this.t.pages.login;
    if (pathname.startsWith("/slides")) return this.t.pages.slides;

    return pathname;
  }

  private renderTabs() {
    const { tab } = this.props;
    const tabs: LogsTab[] = ["activity", "history"];

    return (
      <div
        aria-label={this.t.title}
        className="inline-flex w-fit gap-1 rounded-xl bg-[var(--default)] p-1"
        role="tablist"
      >
        {tabs.map((item) => (
          <Link
            key={item}
            aria-selected={item === tab}
            className={clsx(
              "rounded-lg px-4 py-2 text-sm font-semibold transition-colors",
              item === tab
                ? "bg-surface text-foreground shadow-sm"
                : "text-muted hover:text-foreground",
            )}
            href={item === "history" ? "/logs?tab=history" : "/logs"}
            role="tab"
          >
            {this.t.tabs[item]}
          </Link>
        ))}
      </div>
    );
  }

  private renderUser(name: string, id: string, email?: string) {
    if (!id) {
      return <span className="text-muted">{this.t.detail.unknownUser}</span>;
    }

    return (
      <Link
        className="block min-w-0 hover:underline"
        href={this.href({ user: id })}
        title={email ? `${name} <${email}>` : undefined}
      >
        <span className="block truncate font-semibold text-foreground">
          {name || id}
        </span>
        <span className="block truncate text-xs text-muted">
          {email ? `${id} · ${email}` : id}
        </span>
      </Link>
    );
  }

  private renderChip(action: string, label: string) {
    return (
      <span
        className={clsx(
          "inline-block whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold",
          toneOf(action),
        )}
      >
        {label}
      </span>
    );
  }

  private renderActivityDetail(entry: ActivityEntryModel): ReactNode {
    const t = this.t.detail;
    const viewId = /#(\d+)/.exec(entry.detail)?.[1];

    switch (entry.action as ActivityAction) {
      case "page.view": {
        const query = entry.path.split("?")[1];

        return query ? (
          <span className="text-xs text-muted" title={decode(query)}>
            {t.withFilter}{" "}
            <code className="break-all">{decode(query).slice(0, 160)}</code>
          </span>
        ) : null;
      }
      case "ui.click":
        return (
          <span>
            <span className="font-semibold text-foreground">
              {t.clicked(entry.target)}
            </span>
            {entry.detail ? (
              <span className="ml-1.5 text-xs text-muted">{entry.detail}</span>
            ) : null}
          </span>
        );
      case "auth.loginFailed":
        return t.username(entry.target);
      case "template.create":
      case "template.update":
      case "template.delete":
        return (
          <span className="flex flex-wrap items-center gap-x-2">
            {entry.target ? (
              <span className="font-semibold text-foreground">
                {entry.target}
              </span>
            ) : null}
            <span className="text-xs text-muted">{entry.detail}</span>
            {viewId ? (
              <Link
                className="inline-flex items-center gap-1 text-xs font-semibold text-accent hover:underline"
                href={`/logs?tab=history&view=${viewId}`}
              >
                <History size={13} />
                {t.templateHistory}
              </Link>
            ) : null}
          </span>
        );
      default:
        return (
          <span>
            {entry.target ? (
              <span className="font-semibold text-foreground">
                {entry.target}
              </span>
            ) : null}
            {entry.detail ? (
              <span className="ml-1.5 break-all text-xs text-muted">
                {decode(entry.detail)}
              </span>
            ) : null}
          </span>
        );
    }
  }

  private renderActivity(page: LogPage<ActivityEntryModel>) {
    const t = this.t;

    return (
      <Table bare className="w-full min-w-[56rem] text-left text-sm">
        <TableHead className="border-b border-separator/70 text-xs text-muted">
          <TableRow>
            <TableHeaderCell className="py-2 pr-3 font-semibold">
              {t.columns.time}
            </TableHeaderCell>
            <TableHeaderCell className="py-2 pr-3 font-semibold">
              {t.columns.user}
            </TableHeaderCell>
            <TableHeaderCell className="py-2 pr-3 font-semibold">
              {t.columns.action}
            </TableHeaderCell>
            <TableHeaderCell className="py-2 pr-3 font-semibold">
              {t.columns.detail}
            </TableHeaderCell>
            <TableHeaderCell className="py-2 font-semibold">
              {t.columns.page}
            </TableHeaderCell>
          </TableRow>
        </TableHead>
        <TableBody className="divide-y divide-separator/60">
          {page.entries.map((entry) => (
            <TableRow
              key={entry.id}
              className="align-top hover:bg-surface-secondary"
            >
              <TableCell className="whitespace-nowrap py-2.5 pr-3 text-xs text-muted">
                <time dateTime={entry.at}>{this.formatTime(entry.at)}</time>
              </TableCell>
              <TableCell className="max-w-[12rem] py-2.5 pr-3">
                {this.renderUser(entry.userName, entry.userId)}
              </TableCell>
              <TableCell className="py-2.5 pr-3">
                {this.renderChip(
                  entry.action,
                  t.actions[entry.action as ActivityAction] ?? entry.action,
                )}
              </TableCell>
              <TableCell className="max-w-[24rem] py-2.5 pr-3 text-muted">
                {this.renderActivityDetail(entry)}
              </TableCell>
              <TableCell className="max-w-[12rem] py-2.5">
                {/* Rows written before paths were checked may lead off the
                    site, so only this site's are links. */}
                {entry.path && isSitePath(entry.path) ? (
                  <Link
                    className="block truncate font-medium text-foreground hover:underline"
                    href={entry.path}
                    title={entry.path}
                  >
                    {this.pageLabel(entry.path)}
                  </Link>
                ) : entry.path ? (
                  <span className="block truncate" title={entry.path}>
                    {entry.path}
                  </span>
                ) : null}
                {entry.ip ? (
                  <span className="block text-xs text-muted">{entry.ip}</span>
                ) : null}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    );
  }

  // What a version changed: its name, who sees it, its charts.
  private changesOf(entry: TemplateHistoryEntryModel) {
    const t = this.t.history;

    if (entry.action === "create") {
      return [t.created(chartCount(entry.query), t.scopes[entry.scope])];
    }
    if (entry.action === "delete") return [t.deleted(chartCount(entry.query))];
    const changes: string[] = [];

    if (entry.previousName !== null) {
      changes.push(t.renamed(entry.previousName, entry.name));
    }
    if (entry.previousScope !== null) {
      changes.push(
        t.rescoped(t.scopes[entry.previousScope], t.scopes[entry.scope]),
      );
    }
    if (entry.previousQuery !== null) {
      const [chartsBefore, chartsAfter] = [
        chartCount(entry.previousQuery),
        chartCount(entry.query),
      ];
      const [textsBefore, textsAfter] = [
        textCount(entry.previousQuery),
        textCount(entry.query),
      ];

      if (chartsBefore !== chartsAfter)
        changes.push(t.charts(chartsBefore, chartsAfter));
      if (textsBefore !== textsAfter)
        changes.push(t.texts(textsBefore, textsAfter));
      if (chartsBefore === chartsAfter && textsBefore === textsAfter)
        changes.push(t.edited);
    }

    return changes;
  }

  private renderHistory(page: LogPage<TemplateHistoryEntryModel>) {
    const t = this.t;

    return (
      <Table bare className="w-full min-w-[56rem] text-left text-sm">
        <TableHead className="border-b border-separator/70 text-xs text-muted">
          <TableRow>
            <TableHeaderCell className="py-2 pr-3 font-semibold">
              {t.columns.time}
            </TableHeaderCell>
            <TableHeaderCell className="py-2 pr-3 font-semibold">
              {t.columns.user}
            </TableHeaderCell>
            <TableHeaderCell className="py-2 pr-3 font-semibold">
              {t.columns.action}
            </TableHeaderCell>
            <TableHeaderCell className="py-2 pr-3 font-semibold">
              {t.columns.template}
            </TableHeaderCell>
            <TableHeaderCell className="py-2 pr-3 font-semibold">
              {t.columns.changes}
            </TableHeaderCell>
            <TableHeaderCell className="py-2" />
          </TableRow>
        </TableHead>
        <TableBody className="divide-y divide-separator/60">
          {page.entries.map((entry) => (
            <TableRow
              key={entry.id}
              className="align-top hover:bg-surface-secondary"
            >
              <TableCell className="whitespace-nowrap py-2.5 pr-3 text-xs text-muted">
                <time dateTime={entry.at}>{this.formatTime(entry.at)}</time>
              </TableCell>
              <TableCell className="max-w-[14rem] py-2.5 pr-3">
                {this.renderUser(entry.userName, entry.userId, entry.userEmail)}
              </TableCell>
              <TableCell className="py-2.5 pr-3">
                {this.renderChip(
                  `template.${entry.action}`,
                  t.history.actions[entry.action],
                )}
              </TableCell>
              <TableCell className="max-w-[16rem] py-2.5 pr-3">
                <span className="block truncate font-semibold text-foreground">
                  {entry.name}
                </span>
                <span className="flex items-center gap-2 text-xs text-muted">
                  #{entry.viewId} · {t.history.scopes[entry.scope]}
                  {this.props.filter.viewId ? null : (
                    <Link
                      className="font-semibold text-accent hover:underline"
                      href={this.href({ view: entry.viewId })}
                    >
                      {t.history.onlyThis}
                    </Link>
                  )}
                </span>
              </TableCell>
              <TableCell className="py-2.5 pr-3 text-muted">
                <ul className="flex flex-col gap-0.5">
                  {this.changesOf(entry).map((change) => (
                    <li key={change}>{change}</li>
                  ))}
                </ul>
              </TableCell>
              <TableCell className="whitespace-nowrap py-2.5 text-right">
                <Link
                  className="inline-flex items-center gap-1 text-xs font-semibold text-accent hover:underline"
                  href={`/analysis${entry.query}`}
                >
                  <ExternalLink size={13} />
                  {t.history.open}
                </Link>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    );
  }

  private renderPager(page: LogPage<unknown>) {
    const t = this.t;
    const isFirst = page.page <= 1;
    const isLast = page.page * page.size >= page.total;
    const format = (value: number) => value.toLocaleString();
    const pageLink = (target: number, disabled: boolean, label: string) =>
      disabled ? (
        <span className="rounded-lg border border-separator px-3 py-2 opacity-40">
          {label}
        </span>
      ) : (
        <Link
          className="rounded-lg border border-separator px-3 py-2 hover:text-foreground"
          href={this.href({ page: target })}
        >
          {label}
        </Link>
      );

    return (
      <div className="flex items-center justify-between gap-3 text-sm text-muted">
        <span>
          {page.total
            ? t.range(
                format((page.page - 1) * page.size + 1),
                format(Math.min(page.page * page.size, page.total)),
                format(page.total),
              )
            : null}
        </span>
        <div className="flex gap-2">
          {pageLink(page.page - 1, isFirst, t.previous)}
          {pageLink(page.page + 1, isLast, t.next)}
        </div>
      </div>
    );
  }

  render() {
    const { activity, filter, history } = this.props;
    const page = activity ?? history;
    const t = this.t;
    const viewName = filter.viewId ? history?.entries[0]?.name : undefined;

    return (
      <div className="flex flex-col gap-4">
        {this.renderTabs()}
        <Panel>
          <LogsFilterForm
            key={JSON.stringify([this.props.tab, this.props.filter])}
            filter={this.props.filter}
            language={this.props.language}
            tab={this.props.tab}
            users={this.props.users}
          />
          {filter.viewId ? (
            <p className="flex flex-wrap items-center gap-2 rounded-xl bg-accent-soft px-3 py-2 text-sm text-accent">
              {t.history.showingOne(viewName ?? `#${filter.viewId}`)}
              <Link
                className="font-semibold underline"
                href={this.href({ view: undefined })}
              >
                {t.history.showAll}
              </Link>
            </p>
          ) : null}
          {page && page.entries.length ? (
            <div className="overflow-x-auto">
              {activity ? this.renderActivity(activity) : null}
              {history ? this.renderHistory(history) : null}
            </div>
          ) : (
            <p className="rounded-xl border border-separator/70 px-4 py-8 text-center text-sm text-muted">
              {t.empty}
            </p>
          )}
          {page ? this.renderPager(page) : null}
        </Panel>
      </div>
    );
  }
}
