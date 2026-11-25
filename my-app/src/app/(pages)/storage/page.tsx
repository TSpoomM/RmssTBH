import type { CustomerGradeActions } from "@/src/core/models/storage";

import { deleteCustomerGrade, saveCustomerGrade } from "./actions";

import { StoragePageView } from "@/src/components/pages/storage/pageView";
import { CustomerGradeService } from "@/src/core/services/storage/customerGrades";
import { StorageLocationService } from "@/src/core/services/storage/locations";
import { PurchasingSummaryService } from "@/src/core/services/dashboard/purchasing";
import { hasPermission } from "@/src/lib/auth/access";
import { getServerLanguage } from "@/src/lib/language/server";
import { approvedFactoryCodes } from "@/src/core/domain/storage/quality";
import { parseStorageSearch } from "@/src/lib/storageQuery";

type PageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export const dynamic = "force-dynamic";

const actions: CustomerGradeActions = {
  saveCustomerGrade,
  deleteCustomerGrade,
};

// A tool rather than a dashboard: the page has its own search instead of the
// dashboard filter.
export default async function StoragePage({ searchParams }: PageProps) {
  const [language, params, grades, options, canManageGrades] =
    await Promise.all([
      getServerLanguage(),
      searchParams,
      new CustomerGradeService().list(),
      new PurchasingSummaryService().getFilterOptions(),
      hasPermission("manageGrades"),
    ]);
  const search = parseStorageSearch(params);
  const found = await new StorageLocationService().search({
    ...search,
    factoryCodes: approvedFactoryCodes(grades, search.gradeId),
  });
  // Ponds none of whose batches appear in the purchase lines have no
  // factory to file them under, so the page leaves them out.
  const locations = found.locations.filter(
    (location) => location.factoryCode !== null,
  );
  const recommendations = found.recommendations.filter(
    ({ location }) => location.factoryCode !== null,
  );

  return (
    <StoragePageView
      actions={actions}
      canManageGrades={canManageGrades}
      factories={options.factories}
      grades={grades}
      language={language}
      locations={locations}
      recommendations={recommendations}
      search={search}
    />
  );
}
