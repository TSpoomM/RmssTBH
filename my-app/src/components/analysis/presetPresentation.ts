import type { AnalysisPresetModel } from "@/src/core/models/analysis/analysisWidget.model";
import { getDictionary } from "@/src/i18n/dictionary";
import type { LanguageMode } from "@/src/lib/navigation";

export const getPresetLabel = (
  preset: AnalysisPresetModel,
  language: LanguageMode,
) => getDictionary(language).analysis.presets[preset.id].label;

export const getPresetDescription = (
  preset: AnalysisPresetModel,
  language: LanguageMode,
) => getDictionary(language).analysis.presets[preset.id].description;
