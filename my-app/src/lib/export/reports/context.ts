import type { DashboardFilter } from "@/src/core/models/filter";
import type { LanguageMode } from "@/src/lib/navigation";

import { getDictionary } from "@/src/i18n/dictionary";
import { decodeAreaPath } from "@/src/lib/dashboard/areas";
import { thaiRegionLabel } from "@/src/core/domain/areas/regions";

export type ReportText = ReturnType<
  typeof getDictionary
>["pages"]["reports"]["excel"];

/** What every report builder gets besides its data. */
export type ReportContext = {
  language: LanguageMode;
  text: ReportText;
  /** The filter and creation lines under each sheet title. */
  notes: string[];
};

const dateTime = (language: LanguageMode) =>
  new Intl.DateTimeFormat(language === "th" ? "th-TH" : "en-GB", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Bangkok",
  }).format(new Date());

/** The filter in words, as "Branch: …; Region: …". */
export const describeFilter = (
  filter: DashboardFilter,
  text: ReportText,
  language: LanguageMode,
  factoryLabels: Map<string, string>,
  ignoreDates: boolean,
) => {
  const labels = text.filterLabels;
  const parts: string[] = [];
  const list = (label: string, values: string[] | undefined) => {
    if (values?.length) parts.push(`${label}: ${values.join(", ")}`);
  };

  list(
    labels.factoryCodes,
    filter.factoryCodes?.map((code) => factoryLabels.get(code) ?? code),
  );
  list(labels.materialDescriptions, filter.materialDescriptions);
  list(labels.vendors, filter.vendors);
  list(
    labels.regions,
    filter.regions?.map((region) => thaiRegionLabel(region, language)),
  );
  list(labels.provinces, filter.provinces);
  list(
    labels.districts,
    filter.districts?.map(
      (value) => decodeAreaPath(value, 2)?.join(" / ") ?? value,
    ),
  );
  list(
    labels.subdistricts,
    filter.subdistricts?.map(
      (value) => decodeAreaPath(value, 3)?.join(" / ") ?? value,
    ),
  );
  if (ignoreDates) parts.push(`${labels.dates}: ${text.allYearsNote}`);
  else if (filter.fromDate || filter.toDate)
    parts.push(
      `${labels.dates}: ${filter.fromDate ?? "…"} – ${filter.toDate ?? "…"}`,
    );

  return parts.length ? parts.join("; ") : text.noFilter;
};

export const createReportContext = (
  filter: DashboardFilter,
  language: LanguageMode,
  factoryLabels: Map<string, string>,
  ignoreDates: boolean,
): ReportContext => {
  const text = getDictionary(language).pages.reports.excel;

  return {
    language,
    text,
    notes: [
      text.filter(
        describeFilter(filter, text, language, factoryLabels, ignoreDates),
      ),
      text.generatedAt(dateTime(language)),
    ],
  };
};

/** A YYYY-MM-DD text as a date Excel shows as a date. */
export const excelDate = (day: string) =>
  new Date(
    Date.UTC(
      Number(day.slice(0, 4)),
      Number(day.slice(5, 7)) - 1,
      Number(day.slice(8, 10)),
    ),
  );

/** "2025-03" as "Mar 2025" in the report language. */
export const monthLabel = (month: string, text: ReportText) =>
  `${text.months[Number(month.slice(5, 7)) - 1]} ${month.slice(0, 4)}`;

/** A ratio, or null when either side is missing or the base is zero. */
export const ratio = (value: number | null, base: number | null) =>
  value === null || base === null || base === 0 ? null : value / base;
