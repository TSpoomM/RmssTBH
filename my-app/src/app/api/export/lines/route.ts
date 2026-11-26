import { Readable } from "node:stream";

import { MaterialQueryService } from "@/src/core/services/dashboard/materialQuery";
import { LineExportService } from "@/src/core/services/export/lines";
import { createReportContext } from "@/src/lib/export/workbooks/context";
import { streamLinesWorkbook } from "@/src/lib/export/workbooks/lines";
import {
  parseFilterRecord,
  searchParamsToRecord,
} from "@/src/lib/dashboard/filter";
import { getServerLanguage } from "@/src/lib/language/server";
import { logActivity } from "@/src/lib/activity";
import { hasPermission } from "@/src/lib/auth/access";
import { limitCaller } from "@/src/lib/apiLimit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Every purchase line under the dashboard filter in the query string, as an
 * Excel file streamed row by row: /api/export/lines?factory=H7&from=2025-01-01.
 * The reports themselves are templates on the analysis page.
 */
export async function GET(request: Request) {
  // Super admins only: it is every purchase line, vendors and prices and all.
  if (!(await hasPermission("exportRawData"))) {
    return Response.json({ error: "Forbidden" }, { status: 403 });
  }
  const limited = await limitCaller("export");

  if (limited) return limited;
  const url = new URL(request.url);
  const filter = parseFilterRecord(searchParamsToRecord(url.searchParams));

  try {
    const [language, options] = await Promise.all([
      getServerLanguage(),
      new MaterialQueryService().getFilterOptions(),
      logActivity("file.export", { target: "lines", detail: url.search }),
    ]);
    const context = createReportContext(
      filter,
      language,
      new Map(
        options.factories.map((factory) => [factory.value, factory.label]),
      ),
    );
    const stream = streamLinesWorkbook(
      new LineExportService(filter).lines(),
      context,
    );

    return new Response(Readable.toWeb(stream) as ReadableStream, {
      headers: {
        "Content-Type":
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="rmss-lines-${new Date().toISOString().slice(0, 10)}.xlsx"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    console.error("Export of the purchase lines failed", error);

    return Response.json({ error: "Export failed" }, { status: 500 });
  }
}
