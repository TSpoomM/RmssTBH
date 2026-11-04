import type { AnalysisPresetModel } from "@/src/core/models/analysis/analysisWidget.model";
import type { LanguageMode } from "@/src/lib/navigation";

import { getDictionary } from "@/src/i18n/dictionary";

export const getPresetLabel = (
  preset: AnalysisPresetModel,
  language: LanguageMode,
) => getDictionary(language).analysis.presets[preset.id].label;

export const getPresetDescription = (
  preset: AnalysisPresetModel,
  language: LanguageMode,
) => getDictionary(language).analysis.presets[preset.id].description;
