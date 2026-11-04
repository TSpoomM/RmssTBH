"use server";

import type {
  DataCleaningGroup,
  DataCleaningGroupKind,
  DataCleaningPreview,
} from "@/src/core/models/import/dataCleaning.model";

import { revalidatePath } from "next/cache";

import { DataCleaningService } from "@/src/core/services/import/dataCleaning.service";
import { MaterialImportService } from "@/src/core/services/import/materialImport.service";
import { UserError, publicErrorMessage } from "@/src/lib/userError";

export type ImportActionResult =
  | { ok: true; count: number }
  | { ok: false; error: string };

export type DataCleaningPreviewResult =
  | { ok: true; preview: DataCleaningPreview }
  | { ok: false; error: string };

export async function getDataCleaningPreview(): Promise<DataCleaningPreviewResult> {
  try {
    return { ok: true, preview: await new DataCleaningService().preview() };
  } catch (error) {
    console.error("getDataCleaningPreview failed", error);

    return {
      ok: false,
      error: publicErrorMessage(error, "ตรวจสอบข้อมูลไม่สำเร็จ"),
    };
  }
}

export type DataCleaningGroupsResult =
  | { ok: true; groups: DataCleaningGroup[] }
  | { ok: false; error: string };

const groupKinds: DataCleaningGroupKind[] = [
  "fullyCancelled",
  "partiallyCancelled",
  "uncancelled",
];

export async function getDataCleaningGroups(
  kind: DataCleaningGroupKind,
): Promise<DataCleaningGroupsResult> {
  try {
    if (!groupKinds.includes(kind))
      throw new UserError("ประเภทกลุ่มไม่ถูกต้อง");

    return { ok: true, groups: await new DataCleaningService().groups(kind) };
  } catch (error) {
    console.error("getDataCleaningGroups failed", error);

    return {
      ok: false,
      error: publicErrorMessage(error, "โหลดรายการ Batch ไม่สำเร็จ"),
    };
  }
}

export async function cleanCancelledLines(): Promise<ImportActionResult> {
  try {
    const count = await new DataCleaningService().clean();

    revalidatePath("/import");
    revalidatePath("/", "layout");

    return { ok: true, count };
  } catch (error) {
    console.error("cleanCancelledLines failed", error);

    return {
      ok: false,
      error: publicErrorMessage(error, "ล้างข้อมูลไม่สำเร็จ"),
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
      error: publicErrorMessage(error, "ลบข้อมูลไม่สำเร็จ"),
    };
  }
}
