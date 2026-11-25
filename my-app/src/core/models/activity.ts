import type { AnalysisViewScope } from "@/src/core/models/analysis";

/** What a user did, as the activity log names it. */
export const activityActions = [
  "page.view",
  "ui.click",
  "auth.login",
  "auth.loginFailed",
  "auth.logout",
  "template.create",
  "template.update",
  "template.delete",
  "file.export",
  "file.import",
  "import.delete",
  "import.clean",
  "storage.save",
  "storage.delete",
  "role.update",
] as const;

export type ActivityAction = (typeof activityActions)[number];

export const isActivityAction = (value: unknown): value is ActivityAction =>
  activityActions.includes(value as ActivityAction);

/** One line of the activity log. */
export type ActivityEntryModel = {
  id: number;
  /** ISO time. */
  at: string;
  userId: string;
  userName: string;
  action: ActivityAction;
  /** The page it happened on, with its query string. */
  path: string;
  /** What it was done to: a button's label, a template's name, a report. */
  target: string;
  detail: string;
  ip: string;
};

export type TemplateHistoryAction = "create" | "update" | "delete";

/** One version of a report template: who made, changed or deleted it. */
export type TemplateHistoryEntryModel = {
  id: number;
  viewId: number;
  action: TemplateHistoryAction;
  at: string;
  /** The template as it became (as it was, for a delete). */
  name: string;
  scope: AnalysisViewScope;
  query: string;
  /** What it was before a change; null where it was not changed. */
  previousName: string | null;
  previousScope: AnalysisViewScope | null;
  previousQuery: string | null;
  userId: string;
  userName: string;
  userEmail: string;
};

export type LogPage<T> = {
  entries: T[];
  total: number;
  /** 1-based. */
  page: number;
  size: number;
};

/** What the logs page is narrowed to; unset fields narrow nothing. */
export type LogFilter = {
  userId?: string;
  action?: string;
  /** YYYY-MM-DD, both days included. */
  from?: string;
  to?: string;
  /** Words in what was done, on which page, or by whom. */
  search?: string;
  /** One template's history only. */
  viewId?: number;
  page: number;
};

/** Someone who appears in the logs, for the user filter. */
export type LogUserOption = { id: string; name: string };
