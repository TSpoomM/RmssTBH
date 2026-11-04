import { ImportWorkspace, type ImportMode } from "./workspace";

import { PageHeader } from "@/src/components/layout/pageHeader";
import { MaterialImportService } from "@/src/core/services/import/materialImport.service";
import { StorageLocationImportService } from "@/src/core/services/import/storageLocationImport.service";
import { getServerLanguage } from "@/src/lib/language";

type PageProps = { searchParams: Promise<{ page?: string; mode?: string }> };

export const dynamic = "force-dynamic";

export default async function ImportPage({ searchParams }: PageProps) {
  const [{ page, mode: modeParam }, language] = await Promise.all([
    searchParams,
    getServerLanguage(),
  ]);
  const mode: ImportMode = modeParam === "storage" ? "storage" : "materials";

  if (mode === "storage") {
    const service = new StorageLocationImportService();
    const [columns, summary] = await Promise.all([
      service.columns(),
      service.summary(),
    ]);

    return (
      <div className="flex w-full min-w-0 flex-col gap-5 py-6">
        <PageHeader language={language} pageKey="import" />
        <ImportWorkspace
          columns={columns.map((column) => column.name)}
          language={language}
          mode={mode}
          storageSummary={summary}
        />
      </div>
    );
  }

  const service = new MaterialImportService();
  const [list, columns] = await Promise.all([
    service.list(Number(page ?? 1)),
    service.columns(),
  ]);

  return (
    <div className="flex w-full min-w-0 flex-col gap-5 py-6">
      <PageHeader language={language} pageKey="import" />
      <ImportWorkspace
        columns={columns.map((column) => column.name)}
        language={language}
        list={list}
        mode={mode}
      />
    </div>
  );
}
