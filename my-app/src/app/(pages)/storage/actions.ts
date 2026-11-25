"use server";

import type {
  CustomerGradeActionResult,
  CustomerGradeInput,
} from "@/src/core/models/storage";
import type { LanguageMode } from "@/src/lib/navigation";

import { revalidatePath } from "next/cache";

import {
  CustomerGradeService,
  DuplicateGradeError,
  maxCustomerLength,
  maxGradeLength,
} from "@/src/core/services/storage/customerGrades";
import { PurchasingSummaryService } from "@/src/core/services/dashboard/purchasing";
import { getDictionary } from "@/src/i18n/dictionary";
import { logActivity } from "@/src/lib/activity";
import { hasPermission } from "@/src/lib/auth/access";
import {
  parseStorageLimits,
  parseStorageTolerances,
  parseStoragePriorities,
} from "@/src/core/domain/storage/quality";

const readText = (value: unknown, maxLength: number) =>
  typeof value === "string" ? value.trim().slice(0, maxLength) : "";

const readCodes = (value: unknown) =>
  Array.isArray(value)
    ? [...new Set(value.filter((code) => typeof code === "string"))]
    : [];

const isId = (value: unknown): value is number =>
  typeof value === "number" && Number.isSafeInteger(value) && value > 0;

export async function saveCustomerGrade(
  input: CustomerGradeInput,
  language: LanguageMode,
): Promise<CustomerGradeActionResult> {
  const t = getDictionary(language).pages.storage.actions;

  // Admins only; anyone can call a server action.
  if (!(await hasPermission("manageGrades"))) {
    return { ok: false, error: t.forbidden };
  }
  // Anyone can call a server action, so the arguments are checked, not trusted.
  const { id, customer, grade, factoryCodes, limits, tolerances, priorities } =
    (input ?? {}) as Partial<Record<keyof CustomerGradeInput, unknown>>;
  const customerName = readText(customer, maxCustomerLength);
  const gradeName = readText(grade, maxGradeLength);
  const parsedLimits = parseStorageLimits(limits);
  const parsedTolerances = parseStorageTolerances(tolerances);
  const codes = readCodes(factoryCodes);

  if (!customerName) return { ok: false, error: t.customerRequired };
  if (!gradeName) return { ok: false, error: t.gradeRequired };
  if (!parsedLimits) return { ok: false, error: t.invalidLimit };
  if (!parsedTolerances) return { ok: false, error: t.invalidTolerance };
  if (id !== undefined && !isId(id)) return { ok: false, error: t.notFound };

  try {
    const { factories } =
      await new PurchasingSummaryService().getFilterOptions();

    if (
      !codes.length ||
      !codes.every((code) =>
        factories.some((factory) => factory.value === code),
      )
    ) {
      return { ok: false, error: t.factoryRequired };
    }
    await new CustomerGradeService().save({
      id,
      customer: customerName,
      grade: gradeName,
      factoryCodes: codes,
      limits: parsedLimits,
      tolerances: parsedTolerances,
      priorities: parseStoragePriorities(priorities),
    });
    await logActivity("storage.save", {
      target: `${customerName} / ${gradeName}`,
      detail: id ? `#${id} ${codes.join(", ")}` : codes.join(", "),
    });
    revalidatePath("/storage");

    return { ok: true };
  } catch (error) {
    if (error instanceof DuplicateGradeError) {
      return { ok: false, error: t.duplicate };
    }
    console.error("saveCustomerGrade failed", error);

    return { ok: false, error: t.saveFailed };
  }
}

export async function deleteCustomerGrade(
  id: number,
  language: LanguageMode,
): Promise<CustomerGradeActionResult> {
  const t = getDictionary(language).pages.storage.actions;

  // Admins only; anyone can call a server action.
  if (!(await hasPermission("manageGrades"))) {
    return { ok: false, error: t.forbidden };
  }

  if (!isId(id)) return { ok: false, error: t.notFound };

  try {
    await new CustomerGradeService().delete(id);
    await logActivity("storage.delete", { detail: `#${id}` });
    revalidatePath("/storage");

    return { ok: true };
  } catch (error) {
    console.error("deleteCustomerGrade failed", error);

    return { ok: false, error: t.deleteFailed };
  }
}
