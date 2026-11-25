import type { LogFilter } from "@/src/core/models/activity";

import { notFound } from "next/navigation";

import { PageHeader } from "@/src/components/layout/pageHeader";
import {
  LogsPageView,
  type LogsTab,
} from "@/src/components/pages/logs/pageView";
import { isActivityAction } from "@/src/core/models/activity";
import {
  ActivityLogService,
  TemplateHistoryService,
} from "@/src/core/services/activity/log";
import { canViewLogs } from "@/src/lib/auth/access";
import { getSession } from "@/src/lib/auth/session";
import { getServerLanguage } from "@/src/lib/language/server";

type PageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export const dynamic = "force-dynamic";

const one = (value: string | string[] | undefined) =>
  (Array.isArray(value) ? value[0] : value)?.trim() || undefined;

const historyActions = ["create", "update", "delete"];

// Who did what: the activity log, or the analysis templates' history.
export default async function LogsPage({ searchParams }: PageProps) {
  const [language, params, user] = await Promise.all([
    getServerLanguage(),
    searchParams,
    getSession(),
  ]);

  if (!canViewLogs(user)) notFound();
  const tab: LogsTab = one(params.tab) === "history" ? "history" : "activity";
  const action = one(params.action);
  const viewId = Number(one(params.view));
  const filter: LogFilter = {
    userId: one(params.user)?.slice(0, 64),
    action:
      tab === "activity"
        ? isActivityAction(action)
          ? action
          : undefined
        : historyActions.includes(action ?? "")
          ? action
          : undefined,
    from: one(params.from),
    to: one(params.to),
    search: one(params.q)?.slice(0, 100),
    viewId:
      tab === "history" && Number.isSafeInteger(viewId) && viewId > 0
        ? viewId
        : undefined,
    page: Number(one(params.page)) || 1,
  };
  const [users, activity, history] = await Promise.all([
    new ActivityLogService().users(),
    tab === "activity" ? new ActivityLogService().list(filter) : null,
    tab === "history" ? new TemplateHistoryService().list(filter) : null,
  ]);

  return (
    <div className="flex w-full min-w-0 flex-col gap-5 py-6">
      <PageHeader language={language} pageKey="logs" />
      <LogsPageView
        activity={activity}
        filter={filter}
        history={history}
        language={language}
        tab={tab}
        users={users}
      />
    </div>
  );
}
