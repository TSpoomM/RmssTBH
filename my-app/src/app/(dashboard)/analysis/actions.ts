"use server";

import type { LanguageMode } from "@/src/lib/navigation";

import { revalidatePath } from "next/cache";

import {
  AnalysisViewService,
  maxAnalysisViewNameLength,
  maxAnalysisViewQueryLength,
} from "@/src/core/services/analysis/views";
import { getDictionary } from "@/src/i18n/dictionary";
import { sanitizeAnalysisQuery } from "@/src/lib/analysisQuery";

export type AnalysisViewActionResult =
  | { ok: true }
  | { ok: false; error: string };

export async function saveAnalysisView(
  name: string,
  search: string,
  language: LanguageMode,
): Promise<AnalysisViewActionResult> {
  const t = getDictionary(language).analysis.actions;
  // Anyone can call a server action, so the arguments are checked, not trusted.
  const trimmedName =
    typeof name === "string"
      ? name.trim().slice(0, maxAnalysisViewNameLength)
      : "";

  if (!trimmedName) {
    return { ok: false, error: t.nameRequired };
  }

  const query = sanitizeAnalysisQuery(typeof search === "string" ? search : "");

  // A long canvas (many charts and texts) can outgrow the saved column.
  if (query.length > maxAnalysisViewQueryLength) {
    return { ok: false, error: t.tooLong };
  }

  try {
    await new AnalysisViewService().save(trimmedName, query);
    revalidatePath("/analysis");
    revalidatePath("/reports");

    return { ok: true };
  } catch (error) {
    console.error("saveAnalysisView failed", error);

    return { ok: false, error: t.saveFailed };
  }
}

export async function deleteAnalysisView(
  id: number,
  language: LanguageMode,
): Promise<AnalysisViewActionResult> {
  const t = getDictionary(language).analysis.actions;

  if (!Number.isInteger(id) || id <= 0) {
    return { ok: false, error: t.viewNotFound };
  }

  try {
    await new AnalysisViewService().delete(id);
    revalidatePath("/analysis");
    revalidatePath("/reports");

    return { ok: true };
  } catch (error) {
    console.error("deleteAnalysisView failed", error);

    return { ok: false, error: t.deleteFailed };
  }
}
