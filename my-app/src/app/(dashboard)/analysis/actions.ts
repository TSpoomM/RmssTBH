"use server";

import type { AnalysisViewScope } from "@/src/core/models/analysis";
import type { LanguageMode } from "@/src/lib/navigation";

import { revalidatePath } from "next/cache";

import {
  AnalysisViewService,
  maxAnalysisViewNameLength,
  maxAnalysisViewQueryLength,
  type AnalysisViewInput,
} from "@/src/core/services/analysis/views";
import { getDictionary } from "@/src/i18n/dictionary";
import { sanitizeAnalysisQuery } from "@/src/lib/analysisQuery";
import { logActivity } from "@/src/lib/activity";
import { hasPermission } from "@/src/lib/auth/access";
import { ensureViewActor } from "@/src/lib/viewOwner";

export type AnalysisViewActionResult =
  | { ok: true; id?: number }
  | { ok: false; error: string };

type Dictionary = ReturnType<typeof getDictionary>["analysis"]["actions"];

// A duplicate of a unique column (here, a template's name where it lives).
const isDuplicateEntry = (error: unknown) =>
  typeof error === "object" &&
  error !== null &&
  "code" in error &&
  error.code === "ER_DUP_ENTRY";

// Anyone can call a server action, so the arguments are checked, not trusted.
const readInput = (
  name: unknown,
  search: unknown,
  scope: unknown,
  t: Dictionary,
): AnalysisViewInput | { error: string } => {
  const trimmedName =
    typeof name === "string"
      ? name.trim().slice(0, maxAnalysisViewNameLength)
      : "";

  if (!trimmedName || trimmedName.startsWith("~")) {
    return { error: t.nameRequired };
  }
  const query = sanitizeAnalysisQuery(typeof search === "string" ? search : "");

  // A long canvas (many charts and texts) can outgrow the saved column.
  if (query.length > maxAnalysisViewQueryLength) {
    return { error: t.tooLong };
  }

  return {
    name: trimmedName,
    query,
    scope: scope === "personal" ? "personal" : "shared",
  };
};

const revalidate = () => {
  revalidatePath("/analysis");
};

/** A new template by the signed-in user, shared or their own. */
export async function createAnalysisView(
  name: string,
  search: string,
  scope: AnalysisViewScope,
  language: LanguageMode,
): Promise<AnalysisViewActionResult> {
  const t = getDictionary(language).analysis.actions;
  const input = readInput(name, search, scope, t);

  if ("error" in input) return { ok: false, error: input.error };
  const canManageShared = await hasPermission("manageSharedTemplates");

  // Shared templates are everyone's: admins and above make and change them.
  if (input.scope === "shared" && !canManageShared) {
    return { ok: false, error: t.sharedAdminOnly };
  }

  try {
    const actor = await ensureViewActor();
    const id = await new AnalysisViewService().create(input, actor);

    revalidate();
    await logActivity("template.create", {
      target: input.name,
      detail: `#${id} ${input.scope}`,
    });

    return { ok: true, id };
  } catch (error) {
    if (isDuplicateEntry(error)) {
      return { ok: false, error: t.nameTaken(input.name) };
    }
    console.error("createAnalysisView failed", error);

    return { ok: false, error: t.saveFailed };
  }
}

/**
 * Overwrites a template: its name, its charts (`search`), and who sees it.
 * Only its maker may; a built-in no one may.
 */
export async function updateAnalysisView(
  id: number,
  name: string,
  search: string,
  scope: AnalysisViewScope,
  language: LanguageMode,
): Promise<AnalysisViewActionResult> {
  const t = getDictionary(language).analysis.actions;
  const input = readInput(name, search, scope, t);

  if (!Number.isInteger(id) || id === 0) {
    return { ok: false, error: t.viewNotFound };
  }
  if ("error" in input) return { ok: false, error: input.error };
  const canManageShared = await hasPermission("manageSharedTemplates");

  // Shared templates are everyone's: admins and above make and change them.
  if (input.scope === "shared" && !canManageShared) {
    return { ok: false, error: t.sharedAdminOnly };
  }

  try {
    const actor = await ensureViewActor();
    const found = await new AnalysisViewService().update(
      id,
      input,
      actor,
      canManageShared,
    );

    if (!found) return { ok: false, error: t.notYours };
    revalidate();
    await logActivity("template.update", {
      target: input.name,
      detail: `#${id} ${input.scope}`,
    });

    return { ok: true, id };
  } catch (error) {
    if (isDuplicateEntry(error)) {
      return { ok: false, error: t.nameTaken(input.name) };
    }
    console.error("updateAnalysisView failed", error);

    return { ok: false, error: t.saveFailed };
  }
}

export async function deleteAnalysisView(
  id: number,
  language: LanguageMode,
): Promise<AnalysisViewActionResult> {
  const t = getDictionary(language).analysis.actions;

  if (!Number.isInteger(id) || id === 0) {
    return { ok: false, error: t.viewNotFound };
  }

  try {
    const actor = await ensureViewActor();
    const deleted = await new AnalysisViewService().delete(
      id,
      actor,
      await hasPermission("manageSharedTemplates"),
    );

    if (!deleted) return { ok: false, error: t.notYours };
    revalidate();
    await logActivity("template.delete", { detail: `#${id}` });

    return { ok: true };
  } catch (error) {
    console.error("deleteAnalysisView failed", error);

    return { ok: false, error: t.deleteFailed };
  }
}
