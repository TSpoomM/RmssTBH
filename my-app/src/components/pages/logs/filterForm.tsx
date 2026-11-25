"use client";

import type { LogFilter, LogUserOption } from "@/src/core/models/activity";
import type { LanguageMode } from "@/src/lib/navigation";

import { Component } from "react";
import Link from "next/link";

import { Autocomplete } from "@/src/components/ui/autocomplete";
import { Button } from "@/src/components/ui/button";
import { DatePicker } from "@/src/components/ui/datePicker";
import { Input } from "@/src/components/ui/input";
import { Select } from "@/src/components/ui/select";
import { activityActions } from "@/src/core/models/activity";
import { getDictionary } from "@/src/i18n/dictionary";

type LogsTab = "activity" | "history";

type LogsFilterFormProps = {
  tab: LogsTab;
  filter: LogFilter;
  users: LogUserOption[];
  language: LanguageMode;
};

type LogsFilterFormState = {
  user: string;
  action: string;
  from?: string;
  to?: string;
};

// The "everyone" and "every type" choices; sent as no filter.
const allKey = "all";

// The earliest day the date pickers offer: before any log was written.
const firstDay = "2000-01-01";

// Today in this browser, as `YYYY-MM-DD`.
const today = () => {
  const now = new Date();

  return [
    now.getFullYear(),
    String(now.getMonth() + 1).padStart(2, "0"),
    String(now.getDate()).padStart(2, "0"),
  ].join("-");
};

/**
 * The logs page's filter: who, what kind of action, between which days,
 * and words to look for. A plain GET form to /logs, so the filter lives in
 * the address; the shared fields keep their choices in state and hidden
 * fields carry them.
 */
export class LogsFilterForm extends Component<
  LogsFilterFormProps,
  LogsFilterFormState
> {
  state: LogsFilterFormState = {
    user: this.props.filter.userId ?? allKey,
    action: this.props.filter.action ?? allKey,
    from: this.props.filter.from,
    to: this.props.filter.to,
  };

  render() {
    const { filter, language, tab, users } = this.props;
    const { user, action, from, to } = this.state;
    const t = getDictionary(language).pages.logs;
    const actionOptions: { id: string; label: string }[] =
      tab === "activity"
        ? activityActions.map((id) => ({ id, label: t.actions[id] }))
        : (["create", "update", "delete"] as const).map((id) => ({
            id,
            label: t.history.actions[id],
          }));
    const lastDay = today();

    return (
      <form
        action="/logs"
        className="grid items-end gap-3 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_auto_auto_1.5fr_auto]"
        data-activity="off"
        method="get"
      >
        {tab === "history" ? (
          <input name="tab" type="hidden" value="history" />
        ) : null}
        {filter.viewId ? (
          <input name="view" type="hidden" value={filter.viewId} />
        ) : null}
        <input name="user" type="hidden" value={user === allKey ? "" : user} />
        <input
          name="action"
          type="hidden"
          value={action === allKey ? "" : action}
        />
        <input name="from" type="hidden" value={from ?? ""} />
        <input name="to" type="hidden" value={to ?? ""} />
        <Autocomplete
          bordered
          borderColor="separator"
          borderRadius="lg"
          emptyContent={t.filters.noUser}
          label={t.filters.user}
          options={[
            { id: allKey, label: t.filters.allUsers },
            ...users.map((item) => ({
              id: item.id,
              label: item.name,
              description: item.id,
              textValue: `${item.name} ${item.id}`,
            })),
          ]}
          placeholder={t.filters.allUsers}
          searchPlaceholder={t.filters.searchUser}
          triggerClassName="bg-field-background shadow-none"
          value={user}
          onChange={(key) =>
            this.setState({
              user: key === null || Array.isArray(key) ? allKey : String(key),
            })
          }
        />
        <Select
          bordered
          borderColor="separator"
          label={t.filters.action}
          options={[
            { id: allKey, label: t.filters.allActions },
            ...actionOptions,
          ]}
          selectedKey={action}
          triggerClassName="h-10 bg-field-background text-sm"
          onSelectionChange={(key) => this.setState({ action: key })}
        />
        <DatePicker
          label={t.filters.from}
          language={language}
          maxDate={to ?? lastDay}
          minDate={firstDay}
          placeholder={t.filters.anyDate}
          value={from}
          onChange={(date) => this.setState({ from: date })}
        />
        <DatePicker
          label={t.filters.to}
          language={language}
          maxDate={lastDay}
          minDate={from ?? firstDay}
          placeholder={t.filters.anyDate}
          value={to}
          onChange={(date) => this.setState({ to: date })}
        />
        <Input
          bordered
          borderColor="separator"
          defaultValue={filter.search}
          label={t.filters.search}
          maxLength={100}
          name="q"
          placeholder={t.filters.searchPlaceholder}
          type="search"
        />
        <div className="flex items-end gap-2">
          <Button
            borderRadius="lg"
            className="h-10"
            type="submit"
            variant="primary"
          >
            {t.filters.apply}
          </Button>
          <Link
            className="grid h-10 place-items-center whitespace-nowrap rounded-xl border border-separator px-3 text-sm text-muted hover:text-foreground"
            href={tab === "history" ? "/logs?tab=history" : "/logs"}
          >
            {t.filters.clear}
          </Link>
        </div>
      </form>
    );
  }
}
