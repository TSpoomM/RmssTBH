import type { ImportProgressEvent } from "@/src/core/models/import";

import { revalidatePath } from "next/cache";

import { MaterialImportService } from "@/src/core/services/import/materials";
import { MergedBatchImportService } from "@/src/core/services/import/mergedBatches";
import { StorageLocationImportService } from "@/src/core/services/import/storageLocations";
import { readActivityContext, writeActivity } from "@/src/lib/activity";
import { warmDashboardCache } from "@/src/lib/cacheWarmup";
import { UserError, publicErrorMessage } from "@/src/lib/userError";

export const runtime = "nodejs";

// TODO: put a size limit back (it was 50 MB, answered with 413). Files are
// read whole into memory, so a very large upload uses that much memory.

/**
 * Whether the request comes from a page of this site. Browsers always send
 * Origin with a cross-site POST, so another site cannot submit a file here
 * on behalf of someone who has this app open (server actions check the same).
 */
const isSameOrigin = (request: Request) => {
  const origin = request.headers.get("origin");
  const host =
    request.headers.get("x-forwarded-host") ?? request.headers.get("host");

  if (!origin) return true;
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
};

export async function POST(request: Request) {
  if (!isSameOrigin(request))
    return Response.json(
      { error: "คำขอไม่ได้มาจากหน้าเว็บนี้" },
      { status: 403 },
    );
  let form: FormData;

  try {
    form = await request.formData();
  } catch (error) {
    console.error("Reading import upload failed", error);

    return Response.json(
      { error: "อ่านไฟล์ที่อัปโหลดไม่ได้" },
      { status: 400 },
    );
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

          if (!(file instanceof File))
            throw new UserError("กรุณาเลือกไฟล์ CSV หรือ Excel");

          if (mode === "storage") {
            await new StorageLocationImportService().importFile(file, emit);
          } else if (
            mode === "batchMerges" ||
            mode === "mergedTests" ||
            mode === "materialAreas"
          ) {
            await new MergedBatchImportService(mode).importFile(file, emit);
          } else if (mode === "materials") {
            if (typeof commitName !== "string")
              throw new UserError("กรุณาใส่ชื่อ commit");
            ({ skippedRows } = await new MaterialImportService().importFile(
              file,
              commitName,
              emit,
            ));
          } else {
            throw new UserError("โหมดนำเข้าไม่ถูกต้อง");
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
            error: publicErrorMessage(error, "นำเข้าข้อมูลไม่สำเร็จ"),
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
