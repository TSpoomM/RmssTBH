import type { SessionUser } from "@/src/lib/auth/token";

import { cache } from "react";

import { employeeProfile } from "@/src/core/services/auth/employees";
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

/**
 * The signed-in user (with their names and email now) and their role, or
 * null; once per request.
 */
export const getAccess = cache(async (): Promise<Access | null> => {
  const session = await getSession();

  if (!session) return null;
  const [role, profile] = await Promise.all([
    new RoleService().roleOf(session.fsId),
    employeeProfile(session.fsId),
  ]);
  // Their names and email now, so a change in the tables shows without
  // signing in again; the session's stand where the tables have none.
  const user: SessionUser = profile
    ? {
        ...session,
        name: profile.nameTh || profile.nameEn || session.name,
        nameEn: profile.nameEn || profile.nameTh || session.nameEn,
        email: profile.email ?? session.email,
      }
    : session;

  return { user, role };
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
