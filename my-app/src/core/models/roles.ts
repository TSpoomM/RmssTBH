import type { Role } from "@/src/lib/auth/roles";
import type { LanguageMode } from "@/src/lib/navigation";

/** One employee with a role above user, as the roles page lists them. */
export type RoleAssignmentModel = {
  fsId: string;
  userName: string;
  name: string;
  role: Role;
  /** Set by SUPER_ADMIN_IDS, so not changed from the page. */
  fromEnv: boolean;
  updatedBy: string;
  /** ISO time; null for SUPER_ADMIN_IDS. */
  updatedAt: string | null;
};

/** A sign-in account the roles page can give a role to. */
export type RoleAccountModel = {
  fsId: string;
  userName: string;
  name: string;
};

export type RoleActionResult =
  | { ok: true; message: string }
  | { ok: false; error: string };

/** The roles page's server actions, passed to its view. */
export type RolePageActions = {
  /** Gives the employee `fsId` `role`. */
  setUserRole: (
    fsId: string,
    role: Role,
    language: LanguageMode,
  ) => Promise<RoleActionResult>;
};
