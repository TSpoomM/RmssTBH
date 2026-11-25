import { notFound } from "next/navigation";

import {
  cleanCancelledLines,
  deleteImportBatches,
  getDataCleaningGroups,
  getDataCleaningPreview,
} from "./actions";

import {
  importModes,
  type ImportMode,
  type ImportPageActions,
} from "@/src/core/models/import";
import { ImportWorkspace } from "@/src/components/pages/import/workspace";
import { PageHeader } from "@/src/components/layout/pageHeader";
import { MaterialImportService } from "@/src/core/services/import/materials";
import { MergedBatchImportService } from "@/src/core/services/import/mergedBatches";
import { StorageLocationImportService } from "@/src/core/services/import/storageLocations";
import { hasPermission } from "@/src/lib/auth/access";
import { getServerLanguage } from "@/src/lib/language/server";

type PageProps = { searchParams: Promise<{ page?: string; mode?: string }> };

export const dynamic = "force-dynamic";

const actions: ImportPageActions = {
  cleanCancelledLines,
  deleteImportBatches,
  getDataCleaningGroups,
  getDataCleaningPreview,
};

// Loads what the chosen mode needs: the replaced table's size, or a page of
// the purchase import history.
const loadMode = async (mode: ImportMode, page: number) => {
  if (
    mode === "batchMerges" ||
    mode === "mergedTests" ||
    mode === "materialAreas"
  ) {
    const service = new MergedBatchImportService(mode);
    const [columns, tableSummary] = await Promise.all([
      service.columns(),
      service.summary(),
    ]);

    return { columns, tableSummary };
  }
  if (mode === "storage") {
    const service = new StorageLocationImportService();
    const [columns, storageSummary] = await Promise.all([
      service.columns(),
      service.summary(),
    ]);

    return { columns, storageSummary };
  }

  const service = new MaterialImportService();
  const [columns, list] = await Promise.all([
    service.columns(),
    service.list(page),
  ]);

  return { columns, list };
};

export default async function ImportPage({ searchParams }: PageProps) {
  const [{ page, mode: modeParam }, language, canImport] = await Promise.all([
    searchParams,
    getServerLanguage(),
    hasPermission("importData"),
  ]);

  if (!canImport) notFound();
  const mode = importModes.find((item) => item === modeParam) ?? "materials";
  const { columns, ...data } = await loadMode(mode, Number(page ?? 1));

  return (
    <div className="flex w-full min-w-0 flex-col gap-5 py-6">
      <PageHeader language={language} pageKey="import" />
      <ImportWorkspace
        {...data}
        actions={actions}
        columns={columns.map((column) => column.name)}
        language={language}
        mode={mode}
      />
    </div>
  );
}
