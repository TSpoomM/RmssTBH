"use client";

import type { LanguageMode } from "@/src/lib/navigation";

import { useCallback, useState } from "react";
import { useRouter } from "next/navigation";

import { languageCookieName } from "@/src/lib/language/cookie";

const languageStorageKey = "rmss-language";
const cookieMaxAgeSeconds = 60 * 60 * 24 * 365;

// `initialLanguage` comes from the cookie the server already read, so the
// first client render matches the server-rendered page (no flash).
export function useLanguagePreference(initialLanguage: LanguageMode) {
  const router = useRouter();
  const [language, setLanguageState] = useState<LanguageMode>(initialLanguage);

  const setLanguage = useCallback(
    (nextLanguage: LanguageMode) => {
      if (nextLanguage === language) {
        return;
      }

      document.documentElement.lang = nextLanguage;
      window.localStorage.setItem(languageStorageKey, nextLanguage);
      document.cookie = `${languageCookieName}=${nextLanguage}; path=/; max-age=${cookieMaxAgeSeconds}; samesite=lax`;
      setLanguageState(nextLanguage);
      // Server Components (page content) only know the language from the
      // cookie, so they need a refetch to pick up the new value.
      router.refresh();
    },
    [language, router],
  );

  return {
    language,
    setLanguage,
  };
}
