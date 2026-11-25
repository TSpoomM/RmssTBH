"use server";

import type { RoleActionResult } from "@/src/core/models/roles";
import type { LanguageMode } from "@/src/lib/navigation";

import { revalidatePath } from "next/cache";

import { RoleService } from "@/src/core/services/auth/roles";
import { getDictionary } from "@/src/i18n/dictionary";
import { logActivity } from "@/src/lib/activity";
import { requirePermission } from "@/src/lib/auth/access";
import { envSuperAdminIds, isRole } from "@/src/lib/auth/roles";

// An employee id: `db_tbh_user.fs_id`, as text.
const fsIdPattern = /^\d{1,32}$/;

const isMissingTable = (error: unknown) =>
  typeof error === "object" &&
  error !== null &&
  "code" in error &&
  error.code === "ER_NO_SUCH_TABLE";

/**
 * Gives the employee `fsId` `role`; "user" takes a role away. Super admins only, and never their own role or one set in
 * SUPER_ADMIN_IDS.
 */
export async function setUserRole(
  fsId: string,
  role: string,
  language: LanguageMode,
): Promise<RoleActionResult> {
  const t = getDictionary(language).pages.roles;
  // Anyone can call a server action, so who calls it and its arguments are
  // checked, not trusted.
  const access = await requirePermission("manageRoles").catch(() => null);

  if (!access) return { ok: false, error: t.messages.failed };
  if (typeof fsId !== "string" || !fsIdPattern.test(fsId) || !isRole(role)) {
    return { ok: false, error: t.messages.notFound };
  }

  try {
    const service = new RoleService();
    const found = await service.findAccount(fsId, language);

    if (!found) return { ok: false, error: t.messages.notFound };
    if (envSuperAdminIds().includes(found.fsId)) {
      return { ok: false, error: t.messages.fromEnv };
    }
    if (found.fsId === access.user.fsId) {
      return { ok: false, error: t.messages.self };
    }
    await service.set(found.fsId, role, access.user.fsId);
    await logActivity("role.update", {
      target: `${found.name} (${found.fsId})`,
      detail: role,
    });
    revalidatePath("/roles");

    return { ok: true, message: t.messages.saved(found.name, t.roles[role]) };
  } catch (error) {
    if (isMissingTable(error)) {
      return { ok: false, error: t.messages.missingTable };
    }
    console.error("setUserRole failed", error);

    return { ok: false, error: t.messages.failed };
  }
}
