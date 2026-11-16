import type { LanguageMode } from "@/src/lib/navigation";

import { cookies } from "next/headers";

import { languageCookieName } from "@/src/lib/language/cookie";

export const defaultLanguage: LanguageMode = "th";

const isLanguageMode = (value: string | undefined): value is LanguageMode =>
  value === "th" || value === "en";

// Server Components can't read localStorage, so the language preference also
// lives in a cookie the client writes alongside it (see hooks/language.ts).
export const getServerLanguage = async (): Promise<LanguageMode> => {
  const store = await cookies();
  const value = store.get(languageCookieName)?.value;

  return isLanguageMode(value) ? value : defaultLanguage;
};
