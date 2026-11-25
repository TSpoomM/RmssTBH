import type {
  RoleAssignmentModel,
  RolePageActions,
} from "@/src/core/models/roles";

import { notFound } from "next/navigation";

import { setUserRole } from "./actions";

import { PageHeader } from "@/src/components/layout/pageHeader";
import { RolesPageView } from "@/src/components/pages/roles/pageView";
import { RoleService } from "@/src/core/services/auth/roles";
import { getAccess } from "@/src/lib/auth/access";
import { can } from "@/src/lib/auth/roles";
import { getServerLanguage } from "@/src/lib/language/server";

export const dynamic = "force-dynamic";

const actions: RolePageActions = { setUserRole };

const isMissingTable = (error: unknown) =>
  typeof error === "object" &&
  error !== null &&
  "code" in error &&
  error.code === "ER_NO_SUCH_TABLE";

// Who is an admin or a super admin; super admins only.
export default async function RolesPage() {
  const [language, access] = await Promise.all([
    getServerLanguage(),
    getAccess(),
  ]);

  if (!access || !can(access.role, "manageRoles")) notFound();
  const service = new RoleService();
  let assignments: RoleAssignmentModel[] = [];
  let isTableMissing = false;
  const [accounts] = await Promise.all([
    service.listAccounts(language),
    service.list(language).then(
      (rows) => {
        assignments = rows;
      },
      (error: unknown) => {
        if (!isMissingTable(error)) throw error;
        isTableMissing = true;
      },
    ),
  ]);

  return (
    <div className="flex w-full min-w-0 flex-col gap-5 py-6">
      <PageHeader language={language} pageKey="roles" />
      <RolesPageView
        accounts={accounts}
        actions={actions}
        assignments={assignments}
        currentFsId={access.user.fsId}
        isTableMissing={isTableMissing}
        language={language}
      />
    </div>
  );
}
