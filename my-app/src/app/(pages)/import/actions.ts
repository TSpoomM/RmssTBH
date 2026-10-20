"use server";

import { revalidatePath } from "next/cache";
import { MaterialImportService } from "@/src/core/services/import/materialImport.service";

export type ImportActionResult =
  | { ok: true; count: number }
  | { ok: false; error: string };

export async function importMaterialFile(
  form: FormData,
): Promise<ImportActionResult> {
  const file = form.get("file");
  const commitName = form.get("commitName");
  if (!(file instanceof File))
    return { ok: false, error: "กรุณาเลือกไฟล์ CSV" };
  if (typeof commitName !== "string")
    return { ok: false, error: "กรุณาใส่ชื่อ commit" };
  try {
    const count = await new MaterialImportService().importCsv(file, commitName);
    revalidatePath("/import");
    revalidatePath("/", "layout");
    return { ok: true, count };
  } catch (error) {
    console.error("importMaterialFile failed", error);
    return {
      ok: false,
      error: error instanceof Error ? error.message : "นำเข้าข้อมูลไม่สำเร็จ",
    };
  }
}

export async function deleteImportBatches(
  ids: number[],
): Promise<ImportActionResult> {
  try {
    const count = await new MaterialImportService().delete(ids);
    revalidatePath("/import");
    revalidatePath("/", "layout");
    return { ok: true, count };
  } catch (error) {
    console.error("deleteImportBatches failed", error);
    return {
      ok: false,
      error: error instanceof Error ? error.message : "ลบข้อมูลไม่สำเร็จ",
    };
  }
}
