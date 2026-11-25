"use server";

import { redirect } from "next/navigation";

import { AccountService } from "@/src/core/services/auth/accounts";
import { AnalysisViewService } from "@/src/core/services/analysis/views";
import { logActivity } from "@/src/lib/activity";
import {
  createSession,
  deleteSession,
  getSession,
} from "@/src/lib/auth/session";
import { isSitePath } from "@/src/lib/sitePath";
import { claimBrowserOwner } from "@/src/lib/viewOwner";

/** Why signing in failed; the form says it in the page's language. */
export type LoginState = { error: "missing" | "invalid" | "failed" } | null;

const maxFieldLength = 255;

const field = (formData: FormData, name: string) => {
  const value = formData.get(name);

  return typeof value === "string" ? value.slice(0, maxFieldLength) : "";
};

// Only a page of this site, never another site (see isSitePath).
const safeNext = (value: string) =>
  isSitePath(value) && !value.startsWith("/login") ? value : "/";

export async function login(
  _previous: LoginState,
  formData: FormData,
): Promise<LoginState> {
  const username = field(formData, "username").trim();
  const password = field(formData, "password");

  if (!username || !password) return { error: "missing" };

  try {
    const user = await new AccountService().verify(username, password);

    if (!user) {
      await logActivity("auth.loginFailed", { target: username }, null);

      return { error: "invalid" };
    }
    await createSession(user, formData.get("remember") !== null);
    await logActivity("auth.login", {}, user);
    await claimBrowserOwner(user.fsId, (from, to) =>
      new AnalysisViewService().transferOwner(from, to),
    ).catch((error) => {
      // The templates stay with the browser; signing in still works.
      console.error("moving the browser's templates failed", error);
    });
  } catch (error) {
    console.error("login failed", error);

    return { error: "failed" };
  }
  redirect(safeNext(field(formData, "next")));
}

export async function logout() {
  const user = await getSession();

  if (user) await logActivity("auth.logout", {}, user);
  await deleteSession();
  redirect("/login");
}
