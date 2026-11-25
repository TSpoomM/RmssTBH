"use client";

import type {
  RoleAccountModel,
  RoleAssignmentModel,
  RolePageActions,
} from "@/src/core/models/roles";
import type { LanguageMode } from "@/src/lib/navigation";

import { Component, type FormEvent } from "react";
import clsx from "clsx";
import { Lock } from "lucide-react";

import { Panel, PanelHeader } from "@/src/components/layout/panel";
import { Autocomplete } from "@/src/components/ui/autocomplete";
import { Button } from "@/src/components/ui/button";
import { Select } from "@/src/components/ui/select";
import { Toast } from "@/src/components/ui/toast";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeaderCell,
  TableRow,
} from "@/src/components/ui/table";
import { getDictionary } from "@/src/i18n/dictionary";
import { type Role } from "@/src/lib/auth/roles";

type RolesPageViewProps = {
  actions: RolePageActions;
  /** Every sign-in account, to search for the one to give a role. */
  accounts: RoleAccountModel[];
  assignments: RoleAssignmentModel[];
  /** The signed-in super admin, who cannot change their own role. */
  currentFsId: string;
  language: LanguageMode;
  /** `tb_user_roles` is not there yet. */
  isTableMissing: boolean;
};

type RolesPageViewState = {
  /** The chosen employee's fs_id; "" for none. */
  account: string;
  role: Role;
  isPending: boolean;
};

// Highest first, as the page lists and groups them.
const roleOrder: Role[] = ["superAdmin", "admin", "user"];

const roleTone: Record<Role, string> = {
  user: "bg-[var(--default)] text-muted",
  admin: "bg-accent-soft text-accent",
  superAdmin: "bg-warning-soft text-warning",
};

// The role pickers' lists are as wide as the field, so they open in place
// rather than growing (and moving) to fit their longest line.
const popoverClassName = "w-[var(--trigger-width)]";

/**
 * The roles page: find an employee (grouped by role, highest first) and set
 * their role, and the list of everyone above user, each with their role to
 * change in place. One's own role, and those set in SUPER_ADMIN_IDS, are
 * shown but cannot be changed here.
 */
export class RolesPageView extends Component<
  RolesPageViewProps,
  RolesPageViewState
> {
  state: RolesPageViewState = {
    account: "",
    role: "admin",
    isPending: false,
  };

  private getText() {
    return getDictionary(this.props.language).pages.roles;
  }

  private async apply(fsId: string, role: Role) {
    const { actions, language } = this.props;

    this.setState({ isPending: true });
    try {
      const result = await actions.setUserRole(fsId, role, language);

      Toast.alert(
        result.ok
          ? { status: "success", title: result.message }
          : { status: "danger", title: result.error },
      );
      if (result.ok) this.setState({ account: "" });
    } catch {
      Toast.alert({ status: "danger", title: this.getText().messages.failed });
    } finally {
      this.setState({ isPending: false });
    }
  }

  private handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (this.state.account) {
      void this.apply(this.state.account, this.state.role);
    }
  };

  private roleOptions() {
    const t = this.getText();

    return roleOrder.map((id) => ({ id, label: t.roles[id] }));
  }

  private formatTime(value: string | null) {
    if (!value) return "";

    return new Intl.DateTimeFormat(
      this.props.language === "th" ? "th-TH" : "en-GB",
      { dateStyle: "medium", timeStyle: "short" },
    ).format(new Date(value));
  }

  // Every account, grouped by its role now (highest first) and by name
  // within it; oneself first in their group. One's own role and those set in
  // SUPER_ADMIN_IDS are shown but cannot be picked.
  private getAccountOptions() {
    const { accounts, assignments, currentFsId } = this.props;
    const t = this.getText();
    const assignmentOf = new Map(assignments.map((item) => [item.fsId, item]));

    return accounts
      .map((item) => {
        const assignment = assignmentOf.get(item.fsId);
        const role = assignment?.role ?? "user";
        const isSelf = item.fsId === currentFsId;
        const isLocked = isSelf || !!assignment?.fromEnv;

        return {
          id: item.fsId,
          group: role,
          label: isSelf ? `${item.name} (${t.list.you})` : item.name,
          description: [
            item.userName,
            item.fsId,
            ...(assignment?.fromEnv ? [t.list.fromEnv] : []),
          ].join(" · "),
          textValue: `${item.name} ${item.userName} ${item.fsId}`,
          isDisabled: isLocked,
          isSelf,
        };
      })
      .sort((a, b) => Number(b.isSelf) - Number(a.isSelf))
      .map(({ isSelf: _isSelf, ...option }) => option);
  }

  private renderForm() {
    const { isTableMissing } = this.props;
    const { account, role, isPending } = this.state;
    const t = this.getText();

    return (
      <Panel>
        <PanelHeader title={t.form.title} />
        {isTableMissing ? (
          <p className="rounded-xl bg-warning-soft px-3 py-2 text-sm font-semibold text-warning">
            {t.messages.missingTable}
          </p>
        ) : null}
        <form
          className="grid items-end gap-3 md:grid-cols-[minmax(0,1fr)_14rem_auto]"
          onSubmit={this.handleSubmit}
        >
          <Autocomplete
            bordered
            allGroupsLabel={t.form.allRoles}
            borderColor="separator"
            borderRadius="lg"
            emptyContent={t.form.noMatch}
            groups={roleOrder.map((id) => ({ id, label: t.roles[id] }))}
            isDisabled={isPending}
            label={t.form.account}
            options={this.getAccountOptions()}
            placeholder={t.form.accountPlaceholder}
            popoverClassName="min-w-[min(28rem,calc(100vw-2rem))]"
            searchPlaceholder={t.form.accountSearch}
            triggerClassName="bg-field-background shadow-none"
            value={account || null}
            onChange={(key) =>
              this.setState({
                account: key === null || Array.isArray(key) ? "" : String(key),
              })
            }
          />
          <Select
            bordered
            borderColor="separator"
            label={t.form.role}
            options={this.roleOptions()}
            popoverClassName={popoverClassName}
            selectedKey={role}
            triggerClassName="h-10 bg-field-background text-sm"
            onSelectionChange={(key) => this.setState({ role: key as Role })}
          />
          <Button
            borderRadius="lg"
            className="h-10"
            isDisabled={isPending || !account}
            type="submit"
            variant="primary"
          >
            {t.form.save}
          </Button>
        </form>
        <ul className="grid gap-2 text-xs text-muted md:grid-cols-3">
          {roleOrder.map((id) => (
            <li key={id}>
              <span className="font-bold text-foreground">{t.roles[id]}</span>
              {" · "}
              {t.roleHints[id]}
            </li>
          ))}
        </ul>
      </Panel>
    );
  }

  // A row's role: a picker that changes it at once, or a badge for one's
  // own role and those set in SUPER_ADMIN_IDS.
  private renderRole(item: RoleAssignmentModel) {
    const { currentFsId } = this.props;
    const { isPending } = this.state;
    const t = this.getText();

    if (item.fromEnv || item.fsId === currentFsId) {
      return (
        <span
          className={clsx(
            "rounded-full px-2.5 py-1 text-xs font-bold",
            roleTone[item.role],
          )}
        >
          {t.roles[item.role]}
        </span>
      );
    }

    return (
      <Select
        bordered
        aria-label={t.list.changeRole(item.name)}
        borderColor="separator"
        className="w-40"
        isDisabled={isPending}
        options={this.roleOptions()}
        popoverClassName={popoverClassName}
        selectedKey={item.role}
        triggerClassName="h-9 bg-field-background text-sm"
        onSelectionChange={(key) => {
          if (key !== item.role) void this.apply(item.fsId, key as Role);
        }}
      />
    );
  }

  private renderList() {
    const { assignments, currentFsId } = this.props;
    const t = this.getText();
    const sorted = [...assignments].sort(
      (a, b) => roleOrder.indexOf(a.role) - roleOrder.indexOf(b.role),
    );

    return (
      <Panel>
        <PanelHeader title={t.list.title} />
        {sorted.length ? (
          <Table className="w-full min-w-[40rem] text-left text-sm">
            <TableHead className="border-b border-separator/70 text-xs text-muted">
              <TableRow>
                <TableHeaderCell className="py-2 pr-3 font-semibold">
                  {t.list.employee}
                </TableHeaderCell>
                <TableHeaderCell className="py-2 pr-3 font-semibold">
                  {t.list.role}
                </TableHeaderCell>
                <TableHeaderCell className="py-2 font-semibold">
                  {t.list.updated}
                </TableHeaderCell>
              </TableRow>
            </TableHead>
            <TableBody className="divide-y divide-separator/60">
              {sorted.map((item) => (
                <TableRow key={item.fsId} className="align-middle">
                  <TableCell className="py-2.5 pr-3">
                    <span className="font-semibold text-foreground">
                      {item.name}
                    </span>
                    <span className="ml-2 text-xs text-muted">
                      {item.userName ? `${item.userName} · ` : ""}
                      {item.fsId}
                    </span>
                    {item.fsId === currentFsId ? (
                      <span className="ml-2 rounded-full bg-[var(--default)] px-2 py-0.5 text-xs text-muted">
                        {t.list.you}
                      </span>
                    ) : null}
                  </TableCell>
                  <TableCell className="py-2 pr-3">
                    {this.renderRole(item)}
                  </TableCell>
                  <TableCell className="py-2.5 text-xs text-muted">
                    {item.fromEnv ? (
                      <span className="inline-flex items-center gap-1">
                        <Lock size={12} />
                        {t.list.fromEnv}
                      </span>
                    ) : (
                      this.formatTime(item.updatedAt)
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        ) : (
          <p className="text-sm text-muted">{t.list.empty}</p>
        )}
      </Panel>
    );
  }

  render() {
    return (
      <div className="flex w-full min-w-0 flex-col gap-5">
        {this.renderForm()}
        {this.renderList()}
      </div>
    );
  }
}
