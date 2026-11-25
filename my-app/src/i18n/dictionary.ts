import type { LanguageMode } from "@/src/lib/navigation";

import { pages } from "./pages";
import { common } from "./sections/common";
import { filterShell } from "./sections/filterShell";
import { charts } from "./sections/charts";
import { quality } from "./sections/quality";
import { analysis } from "./sections/analysis";
import { login } from "./sections/login";
import { exportTexts } from "./sections/exports";

// The text lives in ./sections and ./pages, Thai and English side by side;
// this file only puts the pieces together.
const th = {
  ...common.th,
  ...filterShell.th,
  ...charts.th,
  ...quality.th,
  ...analysis.th,
  ...login.th,
  ...exportTexts.th,
  pages: pages.th,
};

export type Dictionary = typeof th;

const en: Dictionary = {
  ...common.en,
  ...filterShell.en,
  ...charts.en,
  ...quality.en,
  ...analysis.en,
  ...login.en,
  ...exportTexts.en,
  pages: pages.en,
};

const dictionaries: Record<LanguageMode, Dictionary> = { th, en };

// Server actions receive the language from the browser, so anything unknown
// falls back to Thai rather than failing.
export const getDictionary = (language: LanguageMode): Dictionary =>
  dictionaries[language] ?? dictionaries.th;
