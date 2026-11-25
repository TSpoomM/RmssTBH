"use server";

import type { DataCleaningGroupKind } from "@/src/core/models/import";
import type {
  DataCleaningGroupsResult,
  DataCleaningPreviewResult,
  ImportActionResult,
} from "@/src/core/models/import";

import { revalidatePath } from "next/cache";

import { DataCleaningService } from "@/src/core/services/import/cleaning";
import { MaterialImportService } from "@/src/core/services/import/materials";
import { logActivity } from "@/src/lib/activity";
import { requirePermission } from "@/src/lib/auth/access";
import { warmDashboardCache } from "@/src/lib/cacheWarmup";
import { UserError, publicErrorMessage } from "@/src/lib/userError";

export async function getDataCleaningPreview(): Promise<DataCleaningPreviewResult> {
  try {
    // Admins only; anyone can call a server action.
    await requirePermission("importData");

    return { ok: true, preview: await new DataCleaningService().preview() };
  } catch (error) {
    console.error("getDataCleaningPreview failed", error);

    return {
      ok: false,
      error: publicErrorMessage(error, "ตรวจสอบข้อมูลไม่สำเร็จ"),
    };
  }
}

const groupKinds: DataCleaningGroupKind[] = [
  "fullyCancelled",
  "partiallyCancelled",
  "uncancelled",
];

export async function getDataCleaningGroups(
  kind: DataCleaningGroupKind,
): Promise<DataCleaningGroupsResult> {
  try {
    // Admins only; anyone can call a server action.
    await requirePermission("importData");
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
    // Admins only; anyone can call a server action.
    await requirePermission("importData");
    const count = await new DataCleaningService().clean();

    await logActivity("import.clean", { detail: `${count} rows` });
    revalidatePath("/import");
    revalidatePath("/", "layout");
    warmDashboardCache();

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
    // Admins only; anyone can call a server action.
    await requirePermission("importData");
    const count = await new MaterialImportService().delete(ids);

    await logActivity("import.delete", {
      target: ids.map((id) => `#${id}`).join(", "),
      detail: `${count} rows`,
    });
    revalidatePath("/import");
    revalidatePath("/", "layout");
    warmDashboardCache();

    return { ok: true, count };
  } catch (error) {
    console.error("deleteImportBatches failed", error);

    return {
      ok: false,
      error: publicErrorMessage(error, "ลบข้อมูลไม่สำเร็จ"),
    };
  }
}
