import { revalidatePath } from "next/cache";
import type { ImportProgressEvent } from "@/src/core/models/import/importProgress.model";
import { MaterialImportService } from "@/src/core/services/import/materialImport.service";
import { StorageLocationImportService } from "@/src/core/services/import/storageLocationImport.service";

export const runtime = "nodejs";

export async function POST(request: Request) {
  let form: FormData;
  try {
    form = await request.formData();
  } catch (error) {
    console.error("Reading import upload failed", error);
    return Response.json({ error: "อ่านไฟล์ที่อัปโหลดไม่ได้" }, { status: 400 });
  }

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
          if (!(file instanceof File)) throw new Error("กรุณาเลือกไฟล์ CSV หรือ Excel");

          if (mode === "storage") {
            await new StorageLocationImportService().importFile(file, emit);
          } else if (mode === "materials") {
            if (typeof commitName !== "string") throw new Error("กรุณาใส่ชื่อ commit");
            await new MaterialImportService().importFile(file, commitName, emit);
          } else {
            throw new Error("โหมดนำเข้าไม่ถูกต้อง");
          }
          try {
            revalidatePath("/import");
            revalidatePath("/storage");
            revalidatePath("/", "layout");
          } catch (error) {
            console.error("Refreshing import pages failed", error);
          }
          emit({ stage: "complete", percent: 100 });
        } catch (error) {
          console.error("Import upload failed", error);
          emit({
            stage: "error",
            percent,
            error: error instanceof Error ? error.message : "นำเข้าข้อมูลไม่สำเร็จ",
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
