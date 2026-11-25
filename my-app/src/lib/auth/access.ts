import type { SessionUser } from "@/src/lib/auth/token";

import { cache } from "react";

import { RoleService } from "@/src/core/services/auth/roles";
import { getSession } from "@/src/lib/auth/session";
import { can, type Permission, type Role } from "@/src/lib/auth/roles";

/*
 * The signed-in user and their role, for the server: pages, server actions
 * and route handlers each check what they need here, rather than trusting
 * the menu (which only hides what a role cannot use) or the proxy (which
 * only knows someone is signed in).
 */

export type Access = { user: SessionUser; role: Role };

/** The signed-in user and their role, or null; once per request. */
export const getAccess = cache(async (): Promise<Access | null> => {
  const user = await getSession();

  if (!user) return null;

  return { user, role: await new RoleService().roleOf(user.fsId) };
});

/** Thrown where the signed-in user's role may not do something. */
export class ForbiddenError extends Error {
  constructor(permission: Permission) {
    super(`Forbidden: ${permission}`);
    this.name = "ForbiddenError";
  }
}

/** The signed-in user, when their role may do `permission`; else throws. */
export const requirePermission = async (permission: Permission) => {
  const access = await getAccess();

  if (!access || !can(access.role, permission)) {
    throw new ForbiddenError(permission);
  }

  return access;
};

/** Whether the signed-in user's role may do `permission`. */
export const hasPermission = async (permission: Permission) =>
  can((await getAccess())?.role, permission);
