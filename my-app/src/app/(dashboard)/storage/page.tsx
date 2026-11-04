import { StoragePageView } from "@/src/components/storage/storagePageView";
import { StorageLocationService } from "@/src/core/services/storage/storageLocation.service";
import {
  parseDashboardFilter,
  type DashboardSearchParams,
} from "@/src/lib/dashboardFilter";
import { getServerLanguage } from "@/src/lib/language";
import {
  parseStorageMinimums,
  storageRangeParamKey,
} from "@/src/lib/storageQuality";

export const dynamic = "force-dynamic";

export default async function StoragePage({
  searchParams,
}: {
  searchParams: DashboardSearchParams;
}) {
  const [language, filter, params] = await Promise.all([
    getServerLanguage(),
    parseDashboardFilter(searchParams),
    searchParams,
  ]);
  const minimums = parseStorageMinimums(params[storageRangeParamKey]);
  const locations = await new StorageLocationService(filter).getLocations(
    minimums,
  );

  return (
    <StoragePageView
      language={language}
      locations={locations}
      minimums={minimums}
    />
  );
}
