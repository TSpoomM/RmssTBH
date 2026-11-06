import type { CustomerGradeActions } from "@/src/core/models/storage/customerGrade.model";

import { deleteCustomerGrade, saveCustomerGrade } from "./actions";

import { StoragePageView } from "@/src/components/storage/storagePageView";
import { CustomerGradeService } from "@/src/core/services/storage/customerGrade.service";
import { StorageLocationService } from "@/src/core/services/storage/storageLocation.service";
import { PurchasingSummaryService } from "@/src/core/services/summary/purchasing.service";
import { getServerLanguage } from "@/src/lib/language";
import { parseStorageSearch } from "@/src/lib/storageQuality";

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
  const [language, params, grades, options] = await Promise.all([
    getServerLanguage(),
    searchParams,
    new CustomerGradeService().list(),
    new PurchasingSummaryService().getFilterOptions(),
  ]);
  const search = parseStorageSearch(params);
  const { locations, recommendations } =
    await new StorageLocationService().search(search);

  return (
    <StoragePageView
      actions={actions}
      factories={options.factories}
      grades={grades}
      language={language}
      locations={locations}
      recommendations={recommendations}
      search={search}
    />
  );
}
