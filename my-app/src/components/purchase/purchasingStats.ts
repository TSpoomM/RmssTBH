import type { PurchaseSummaryStat } from "@/src/core/models/dashboard/purchasingSummary.model";
import type { LanguageMode } from "@/src/lib/navigation";

import {
  DashboardStatModel,
  type DashboardStatId,
  type DashboardStatTone,
} from "@/src/core/models/dashboard/dashboardStat.model";
import { getDictionary } from "@/src/i18n/dictionary";
import { decimalFormatter, integerFormatter } from "@/src/lib/formatters";

const statPresentation = {
  "total-volume": {
    dictionaryKey: "kpiTotalVolume",
    tone: "accent",
    formatter: decimalFormatter,
  },
  "vendor-count": {
    dictionaryKey: "kpiVendorCount",
    tone: "success",
    formatter: integerFormatter,
  },
  "province-count": {
    dictionaryKey: "kpiProvinceCount",
    tone: "warning",
    formatter: integerFormatter,
  },
  "factory-count": {
    dictionaryKey: "kpiFactoryCount",
    tone: "danger",
    formatter: integerFormatter,
  },
} as const satisfies Record<
  DashboardStatId,
  {
    dictionaryKey:
      | "kpiTotalVolume"
      | "kpiVendorCount"
      | "kpiProvinceCount"
      | "kpiFactoryCount";
    tone: DashboardStatTone;
    formatter: Intl.NumberFormat;
  }
>;

export class PurchasingStats {
  static present(
    stats: PurchaseSummaryStat[],
    language: LanguageMode,
  ): DashboardStatModel[] {
    const t = getDictionary(language).pages.purchasing;

    return stats.map(({ id, value }) => {
      const { dictionaryKey, tone, formatter } = statPresentation[id];
      const copy = t[dictionaryKey];

      return new DashboardStatModel({
        id,
        value: formatter.format(value),
        unit: copy.unit,
        label: copy.label,
        description: copy.description,
        tone,
      });
    });
  }
}
