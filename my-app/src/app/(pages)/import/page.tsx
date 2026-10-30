import { PageHeader } from "@/src/components/layout/pageHeader";
import { MaterialImportService } from "@/src/core/services/import/materialImport.service";
import { getServerLanguage } from "@/src/lib/language";
import { ImportWorkspace } from "./workspace";

type PageProps = { searchParams: Promise<{ page?: string }> };

export const dynamic = "force-dynamic";

export default async function ImportPage({ searchParams }: PageProps) {
  const [{ page }, language] = await Promise.all([
    searchParams,
    getServerLanguage(),
  ]);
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
      />
    </div>
  );
}
