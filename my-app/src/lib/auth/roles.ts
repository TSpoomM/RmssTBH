import type { PageKey } from "@/src/core/models/pages";

/*
 * Who may do what. Every signed-in employee is at least a user; admins and
 * super admins are kept in `tb_user_roles` (see core/services/auth/roles.ts),
 * and the employees in SUPER_ADMIN_IDS are super admins whatever the table
 * says, so there is always someone who can hand out roles. Pure, so the
 * server and the menu share it.
 */

export const roles = ["user", "admin", "superAdmin"] as const;

export type Role = (typeof roles)[number];

export const isRole = (value: unknown): value is Role =>
  roles.includes(value as Role);

const rank: Record<Role, number> = { user: 0, admin: 1, superAdmin: 2 };

/** Each thing that needs more than a user, and the least role that may. */
export const permissions = {
  /** The import page: import files, delete imports, clean data. */
  importData: "admin",
  /** The storage page's customer grades: add, change, delete. */
  manageGrades: "admin",
  /** Change or delete shared templates someone else made. */
  manageSharedTemplates: "admin",
  /**
   * Every purchase line, as raw data (/api/export/lines): vendors, prices
   * and all, in one file.
   */
  exportRawData: "superAdmin",
  /** The logs page: everyone's activity and the templates' history. */
  viewLogs: "superAdmin",
  /** The roles page: who is an admin or a super admin. */
  manageRoles: "superAdmin",
} as const satisfies Record<string, Role>;

export type Permission = keyof typeof permissions;

/** Whether `role` may do `permission`; no one signed in may do nothing. */
export const can = (role: Role | null | undefined, permission: Permission) =>
  !!role && rank[role] >= rank[permissions[permission]];

/** The pages only some roles may open, by what opening them needs. */
export const pagePermissions: Partial<Record<PageKey, Permission>> = {
  import: "importData",
  logs: "viewLogs",
  roles: "manageRoles",
};

/** Whether `role` may open the page `key`. */
export const canOpenPage = (role: Role | null | undefined, key: PageKey) => {
  const permission = pagePermissions[key];

  return permission ? can(role, permission) : !!role;
};

/** The employees (fs_id) in SUPER_ADMIN_IDS, comma separated. */
export const envSuperAdminIds = () =>
  (process.env.SUPER_ADMIN_IDS ?? "")
    .split(",")
    .map((id) => id.trim())
    .filter(Boolean);
