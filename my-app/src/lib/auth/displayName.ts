import type { SessionUser } from "@/src/lib/auth/token";
import type { LanguageMode } from "@/src/lib/navigation";

// Apart from token.ts, which signs with node:crypto, so the browser can use
// it too.

/** The signed-in user's name in the page's language. */
export const displayName = (
  user: Pick<SessionUser, "name" | "nameEn">,
  language: LanguageMode,
) => (language === "en" && user.nameEn ? user.nameEn : user.name);
