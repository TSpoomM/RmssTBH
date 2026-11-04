"use client";

import type {
  DataCleaningGroup,
  DataCleaningGroupKind,
} from "@/src/core/models/import/dataCleaning.model";
import type { LanguageMode } from "@/src/lib/navigation";

import { useEffect, useState } from "react";
import { CircleAlert, LoaderCircle, Search } from "lucide-react";

import { getDataCleaningGroups } from "./actions";

import { Button } from "@/src/components/ui/button";

type Props = {
  kind: DataCleaningGroupKind;
  title: string;
  description: string;
  groupCount: number;
  hidden: boolean;
  language: LanguageMode;
};

type State =
  | { phase: "loading" }
  | { phase: "ready"; groups: DataCleaningGroup[] }
  | { phase: "error"; error: string };

const pageSize = 20;

const copy = {
  th: {
    groups: (count: string) => `${count} กลุ่ม`,
    loading: "กำลังโหลดรายการ Batch…",
    search: "ค้นหา Batch จังหวัด หรืออำเภอ",
    net: "สุทธิ",
    date: "วันที่",
    vendor: "ผู้ขาย",
    status: "สถานะ",
    removed: "ลบ",
    kept: "คงไว้",
    more: (shown: string, total: string) => `แสดงเพิ่ม (${shown} / ${total})`,
    noMatch: "ไม่พบ Batch ที่ค้นหา",
    failed: "โหลดรายการไม่สำเร็จ",
  },
  en: {
    groups: (count: string) => `${count} groups`,
    loading: "Loading batches…",
    search: "Search batch, province or district",
    net: "Net",
    date: "Date",
    vendor: "Vendor",
    status: "Status",
    removed: "Remove",
    kept: "Keep",
    more: (shown: string, total: string) => `Show more (${shown} / ${total})`,
    noMatch: "No matching batch",
    failed: "Could not load batches",
  },
};

export function DataCleaningGroups({
  kind,
  title,
  description,
  groupCount,
  hidden,
  language,
}: Props) {
  const [state, setState] = useState<State>({ phase: "loading" });
  const [query, setQuery] = useState("");
  const [visible, setVisible] = useState(pageSize);
  const t = copy[language];
  const locale = language === "th" ? "th-TH" : "en-US";
  const format = (value: number, digits = 0) =>
    value.toLocaleString(locale, {
      maximumFractionDigits: digits,
      minimumFractionDigits: digits,
    });
  const areaName = (group: DataCleaningGroup) => {
    const province =
      language === "th"
        ? (group.provinceLocal ?? group.province)
        : group.province;
    const district =
      language === "th"
        ? (group.districtLocal ?? group.district)
        : group.district;

    return [province, district].filter(Boolean).join(" / ") || "-";
  };

  // Loads the batches when the panel is first shown.
  useEffect(() => {
    let active = true;

    getDataCleaningGroups(kind).then((result) => {
      if (!active) return;
      setState(
        result.ok
          ? { phase: "ready", groups: result.groups }
          : { phase: "error", error: result.error },
      );
    });

    return () => {
      active = false;
    };
  }, [kind]);

  const needle = query.trim().toLowerCase();
  const matches =
    state.phase === "ready"
      ? state.groups.filter(
          (group) =>
            !needle ||
            [
              group.batch,
              group.province,
              group.provinceLocal,
              group.district,
              group.districtLocal,
            ].some((value) => value?.toLowerCase().includes(needle)),
        )
      : [];

  return (
    <div className="flex flex-col gap-4" hidden={hidden}>
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <div>
          <h3 className="text-base font-bold">{title}</h3>
          <p className="text-xs text-muted">{description}</p>
        </div>
        <span className="text-sm font-semibold tabular-nums">
          {t.groups(format(groupCount))}
        </span>
      </div>

      <div>
        {state.phase === "loading" ? (
          <p
            className="flex items-center gap-2 text-sm text-muted"
            role="status"
          >
            <LoaderCircle className="animate-spin text-accent" size={16} />
            {t.loading}
          </p>
        ) : null}
        {state.phase === "error" ? (
          <p
            className="flex items-start gap-2 text-sm text-danger"
            role="alert"
          >
            <CircleAlert className="mt-0.5 shrink-0" size={16} />
            {t.failed}: {state.error}
          </p>
        ) : null}
        {state.phase === "ready" ? (
          <div className="flex flex-col gap-3">
            {state.groups.length > pageSize ? (
              <label className="flex items-center gap-2 rounded-lg border border-field-border bg-surface-secondary px-3 py-2 text-sm">
                <Search className="shrink-0 text-muted" size={15} />
                <input
                  className="min-w-0 flex-1 bg-transparent outline-none"
                  placeholder={t.search}
                  value={query}
                  onChange={(event) => {
                    setQuery(event.target.value);
                    setVisible(pageSize);
                  }}
                />
              </label>
            ) : null}
            {matches.slice(0, visible).map((group) => (
              <div
                key={JSON.stringify([
                  group.batch,
                  group.province,
                  group.district,
                ])}
                className="overflow-hidden rounded-lg border border-separator/70"
              >
                <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 bg-surface-secondary px-3 py-2 text-sm">
                  <span>
                    <span className="font-bold">Batch {group.batch}</span>
                    <span className="text-muted"> · {areaName(group)}</span>
                  </span>
                  <span className="text-xs text-muted tabular-nums">
                    {t.net} Qty {format(group.netQuantity)} · Gross{" "}
                    {format(group.netGrossWeight)}
                  </span>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-xs tabular-nums">
                    <thead className="text-muted">
                      <tr className="text-left">
                        <th className="px-3 py-1.5 font-medium">{t.date}</th>
                        <th className="px-3 py-1.5 font-medium">{t.vendor}</th>
                        <th className="px-3 py-1.5 text-right font-medium">
                          Qty
                        </th>
                        <th className="px-3 py-1.5 text-right font-medium">
                          Gross
                        </th>
                        <th className="px-3 py-1.5 text-right font-medium">
                          %DRC
                        </th>
                        <th className="px-3 py-1.5 text-right font-medium">
                          {t.status}
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-separator/50">
                      {group.lines.map((line) => (
                        <tr
                          key={line.id}
                          className={line.removed ? "text-muted" : undefined}
                        >
                          <td className="whitespace-nowrap px-3 py-1.5">
                            {line.documentDate ?? "-"}
                          </td>
                          <td
                            className="max-w-40 truncate px-3 py-1.5"
                            title={line.vendorName ?? undefined}
                          >
                            {line.vendorName ?? "-"}
                          </td>
                          <td
                            className={`px-3 py-1.5 text-right ${line.quantity < 0 ? "text-danger" : ""}`}
                          >
                            {format(line.quantity)}
                          </td>
                          <td
                            className={`px-3 py-1.5 text-right ${line.grossWeight < 0 ? "text-danger" : ""}`}
                          >
                            {format(line.grossWeight)}
                          </td>
                          <td className="px-3 py-1.5 text-right">
                            {line.grossWeight
                              ? format(
                                  (line.quantity * 100) / line.grossWeight,
                                  2,
                                )
                              : "-"}
                          </td>
                          <td className="px-3 py-1.5 text-right">
                            <span
                              className={`rounded-full px-2 py-0.5 font-semibold ${
                                line.removed
                                  ? "bg-danger-soft text-danger"
                                  : "bg-success-soft text-success"
                              }`}
                            >
                              {line.removed ? t.removed : t.kept}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            ))}
            {!matches.length ? (
              <p className="text-sm text-muted">{t.noMatch}</p>
            ) : null}
            {matches.length > visible ? (
              <Button
                borderRadius="xl"
                className="self-center"
                type="button"
                variant="outline"
                onClick={() => setVisible((count) => count + pageSize)}
              >
                {t.more(format(visible), format(matches.length))}
              </Button>
            ) : null}
          </div>
        ) : null}
      </div>
    </div>
  );
}
