"use server";

import { revalidatePath } from "next/cache";
import {
  AnalysisViewService,
  maxAnalysisViewNameLength,
} from "@/src/core/services/analysis/analysisView.service";
import { sanitizeAnalysisQuery } from "@/src/lib/analysisWidgets";

export type AnalysisViewActionResult = { ok: true } | { ok: false; error: string };

export async function saveAnalysisView(
  name: string,
  search: string,
): Promise<AnalysisViewActionResult> {
  const trimmedName = name.trim().slice(0, maxAnalysisViewNameLength);

  if (!trimmedName) {
    return { ok: false, error: "กรุณาตั้งชื่อมุมมองก่อนบันทึก" };
  }

  const query = sanitizeAnalysisQuery(search);

  try {
    await new AnalysisViewService().save(trimmedName, query);
    revalidatePath("/analysis");

    return { ok: true };
  } catch (error) {
    console.error("saveAnalysisView failed", error);

    return { ok: false, error: "บันทึกมุมมองไม่สำเร็จ กรุณาลองอีกครั้ง" };
  }
}

export async function deleteAnalysisView(
  id: number,
): Promise<AnalysisViewActionResult> {
  if (!Number.isInteger(id) || id <= 0) {
    return { ok: false, error: "ไม่พบมุมมองที่ต้องการลบ" };
  }

  try {
    await new AnalysisViewService().delete(id);
    revalidatePath("/analysis");

    return { ok: true };
  } catch (error) {
    console.error("deleteAnalysisView failed", error);

    return { ok: false, error: "ลบมุมมองไม่สำเร็จ กรุณาลองอีกครั้ง" };
  }
}
