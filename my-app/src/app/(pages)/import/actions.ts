"use server";

import { revalidatePath } from "next/cache";
import { MaterialImportService } from "@/src/core/services/import/materialImport.service";

export type ImportActionResult =
  | { ok: true; count: number }
  | { ok: false; error: string };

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
