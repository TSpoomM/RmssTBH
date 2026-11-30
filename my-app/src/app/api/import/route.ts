import type { ImportProgressEvent } from "@/src/core/models/import";

import { revalidatePath } from "next/cache";

import { MaterialImportService } from "@/src/core/services/import/materials";
import { MergedBatchImportService } from "@/src/core/services/import/mergedBatches";
import { StorageLocationImportService } from "@/src/core/services/import/storageLocations";
import { readActivityContext, writeActivity } from "@/src/lib/activity";
import { getDictionary } from "@/src/i18n/dictionary";
import { warmDashboardCache } from "@/src/lib/cacheWarmup";
import { getServerLanguage } from "@/src/lib/language/server";
import { hasPermission } from "@/src/lib/auth/access";
import { isSameOrigin } from "@/src/lib/sameOrigin";
import { importMaxBytes, importMaxMegabytes } from "@/src/lib/uploadLimit";
import { UserError, publicErrorMessage } from "@/src/lib/userError";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const t = getDictionary(await getServerLanguage()).pages.import.route;

  if (!isSameOrigin(request)) {
    return Response.json({ error: t.notSameOrigin }, { status: 403 });
  }
  if (!(await hasPermission("importData"))) {
    return Response.json({ error: t.forbidden }, { status: 403 });
  }
  if (Number(request.headers.get("content-length") ?? 0) > importMaxBytes) {
    return Response.json(
      { error: t.tooLarge(importMaxMegabytes) },
      { status: 413 },
    );
  }
  let form: FormData;

  try {
    form = await request.formData();
  } catch (error) {
    console.error("Reading import upload failed", error);

    return Response.json({ error: t.unreadable }, { status: 400 });
  }
  // Who uploads, read now: the upload goes on after the response starts.
  const activity = await readActivityContext().catch(() => null);
  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      let percent = 20;
      const emit = (event: ImportProgressEvent) => {
        percent = event.percent;
        controller.enqueue(encoder.encode(`${JSON.stringify(event)}\n`));
      };

      void (async () => {
        try {
          const file = form.get("file");
          const commitName = form.get("commitName");
          const mode = form.get("mode") ?? "materials";
          let skippedRows: number | undefined;

          if (!(file instanceof File)) throw new UserError(t.noFile);

          if (mode === "storage") {
            await new StorageLocationImportService().importFile(file, emit);
          } else if (mode === "batchMerges") {
            await new MergedBatchImportService(mode).importFile(file, emit);
          } else if (mode === "materials") {
            if (typeof commitName !== "string")
              throw new UserError(t.noCommitName);
            ({ skippedRows } = await new MaterialImportService().importFile(
              file,
              commitName,
              emit,
            ));
          } else {
            throw new UserError(t.badMode);
          }
          try {
            revalidatePath("/import");
            revalidatePath("/storage");
            revalidatePath("/", "layout");
            warmDashboardCache();
          } catch (error) {
            console.error("Refreshing import pages failed", error);
          }
          if (activity) {
            await writeActivity(activity, "file.import", {
              target: file.name,
              detail: [
                mode,
                typeof commitName === "string" ? commitName : "",
                `${(file.size / 1024).toFixed(0)} KB`,
              ]
                .filter(Boolean)
                .join(" · "),
            });
          }
          emit({ stage: "complete", percent: 100, skippedRows });
        } catch (error) {
          console.error("Import upload failed", error);
          emit({
            stage: "error",
            percent,
            error: publicErrorMessage(error, t.failed),
          });
        } finally {
          controller.close();
        }
      })();
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "application/x-ndjson; charset=utf-8",
      "Cache-Control": "no-store, no-transform",
      "X-Accel-Buffering": "no",
    },
  });
}
