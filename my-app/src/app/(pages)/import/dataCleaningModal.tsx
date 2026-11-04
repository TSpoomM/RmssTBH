"use client";

import type {
  DataCleaningGroupKind,
  DataCleaningPreview,
} from "@/src/core/models/import/dataCleaning.model";
import type { LanguageMode } from "@/src/lib/navigation";

import {
  CheckCircle2,
  ChevronRight,
  CircleAlert,
  Eraser,
  LoaderCircle,
  TriangleAlert,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { cleanCancelledLines, getDataCleaningPreview } from "./actions";
import { DataCleaningGroups } from "./dataCleaningGroups";

import { Button } from "@/src/components/ui/button";

type Props = {
  language: LanguageMode;
  onClose: (cleaned: boolean) => void;
};

type State =
  | { phase: "loading" }
  | { phase: "ready" | "cleaning"; preview: DataCleaningPreview }
  | { phase: "done"; count: number }
  | { phase: "error"; error: string; preview?: DataCleaningPreview };

const copy = {
  th: {
    title: "ล้างข้อมูลรายการยกเลิก",
    rule: "รายการที่ Batch จังหวัด และอำเภอเดียวกันถือเป็นกลุ่มเดียวกัน กลุ่มที่บวกลบแล้วเป็น 0 จะถูกลบทั้งกลุ่ม และรายการติดลบจะหักล้างกับรายการบวกที่มีปริมาณและน้ำหนักเท่ากัน ส่วน Batch ที่ขึ้นต้นด้วย 193 ไม่ได้ใช้ จะถูกลบทั้งหมด",
    loading: "กำลังตรวจสอบข้อมูล…",
    cleaning: "กำลังลบรายการที่หักล้างกัน…",
    duplicates: "Batch ซ้ำ (จังหวัด/อำเภอเดียวกัน)",
    signs: "รายการบวก / ลบ ในกลุ่มที่ซ้ำ",
    withCancellations: "กลุ่มที่มีรายการยกเลิก",
    fullyCancelled: "กลุ่มที่หักล้างกันหมด (รวมเป็น 0)",
    paired: "รายการที่จับคู่หักล้างกัน",
    unused: "Batch 193 (ไม่ได้ใช้)",
    removable: "จะลบทั้งหมด",
    groups: (count: string) => `${count} กลุ่ม`,
    lines: (count: string) => `${count} รายการ`,
    groupLines: (groups: string, lines: string) =>
      `${groups} กลุ่ม · ${lines} รายการ`,
    plusMinus: (plus: string, minus: string) => `+${plus} / −${minus}`,
    nothing: "ไม่มีรายการที่ต้องล้าง ข้อมูลสะอาดแล้ว",
    allCancelled: "รายการติดลบทั้งหมดหักล้างกันได้ครบ",
    remaining: (count: string) =>
      `เหลือรายการติดลบ ${count} รายการที่หักล้างไม่หมด จะยังถูกนำมาบวกลบในการคำนวณ %DRC`,
    warning: "การลบย้อนกลับไม่ได้ ต้องนำเข้าไฟล์ใหม่หากต้องการข้อมูลเดิม",
    clean: (count: string) => `ลบ ${count} รายการ`,
    done: (count: string) => `ลบแล้ว ${count} รายการ`,
    failed: "ล้างข้อมูลไม่สำเร็จ",
    close: "ปิด",
    batches: "รายการ Batch",
    fullySection: "หักล้างกันหมด",
    fullySectionHelp: "รวมกันเป็น 0 ทุกรายการในกลุ่มจะถูกลบ",
    partialSection: "หักล้างไม่หมด",
    partialSectionHelp: "ลบเฉพาะคู่บวก/ลบที่เท่ากัน รายการที่เหลือยังใช้คำนวณ",
    uncancelledSection: "ซ้ำแต่ไม่มีการยกเลิก",
    uncancelledSectionHelp: "ไม่มีรายการติดลบ คงไว้ทั้งหมด",
  },
  en: {
    title: "Clean cancelled lines",
    rule: "Lines with the same Batch, province and district form one group. Groups that net to 0 are removed entirely, and each negative line cancels a positive line of the same quantity and weight. Batches starting with 193 are not used and are removed entirely.",
    loading: "Checking data…",
    cleaning: "Removing cancelled lines…",
    duplicates: "Repeated batches (same province/district)",
    signs: "Positive / negative lines in repeated groups",
    withCancellations: "Groups with cancellations",
    fullyCancelled: "Groups that fully cancel (net 0)",
    paired: "Lines cancelled in pairs",
    unused: "Batch 193 (unused)",
    removable: "Total to remove",
    groups: (count: string) => `${count} groups`,
    lines: (count: string) => `${count} lines`,
    groupLines: (groups: string, lines: string) =>
      `${groups} groups · ${lines} lines`,
    plusMinus: (plus: string, minus: string) => `+${plus} / −${minus}`,
    nothing: "Nothing to clean. The data is already clean.",
    allCancelled: "Every negative line cancels out.",
    remaining: (count: string) =>
      `${count} negative lines do not fully cancel and are still netted in %DRC.`,
    warning: "This cannot be undone; re-import the file to restore the lines.",
    clean: (count: string) => `Remove ${count} lines`,
    done: (count: string) => `Removed ${count} lines`,
    failed: "Could not clean the data",
    close: "Close",
    batches: "Batches",
    fullySection: "Fully cancelled",
    fullySectionHelp: "Nets to 0; every line in the group is removed",
    partialSection: "Partly cancelled",
    partialSectionHelp:
      "Only matching +/− pairs are removed; the rest still count",
    uncancelledSection: "Repeated without cancellation",
    uncancelledSectionHelp: "No negative lines; every line is kept",
  },
};

export function DataCleaningModal({ language, onClose }: Props) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [state, setState] = useState<State>({ phase: "loading" });
  const [selected, setSelected] = useState<DataCleaningGroupKind>();
  const [visited, setVisited] = useState<DataCleaningGroupKind[]>([]);
  const t = copy[language];
  const format = (value: number) =>
    value.toLocaleString(language === "th" ? "th-TH" : "en-US");
  const busy = state.phase === "loading" || state.phase === "cleaning";

  useEffect(() => {
    const dialog = dialogRef.current;

    dialog?.showModal();
    getDataCleaningPreview().then((result) =>
      setState(
        result.ok
          ? { phase: "ready", preview: result.preview }
          : { phase: "error", error: result.error },
      ),
    );

    return () => dialog?.close();
  }, []);

  const clean = async (preview: DataCleaningPreview) => {
    setState({ phase: "cleaning", preview });
    const result = await cleanCancelledLines();

    setState(
      result.ok
        ? { phase: "done", count: result.count }
        : { phase: "error", error: result.error, preview },
    );
  };

  const close = () => onClose(state.phase === "done" && state.count > 0);
  const preview = "preview" in state ? state.preview : undefined;
  const removable = preview
    ? preview.removablePositiveLines +
      preview.removableNegativeLines +
      preview.unusedBatchLines
    : 0;
  const sections = preview
    ? (
        [
          [
            "fullyCancelled",
            t.fullySection,
            t.fullySectionHelp,
            preview.fullyCancelledGroups,
          ],
          [
            "partiallyCancelled",
            t.partialSection,
            t.partialSectionHelp,
            preview.groupsWithCancellations - preview.fullyCancelledGroups,
          ],
          [
            "uncancelled",
            t.uncancelledSection,
            t.uncancelledSectionHelp,
            preview.duplicateGroups - preview.groupsWithCancellations,
          ],
        ] as const
      ).filter(([, , , count]) => count > 0)
    : [];
  // Panels stay mounted once opened, so switching back keeps their batches.
  const selectedKind = selected ?? sections[0]?.[0];
  const selectKind = (kind: DataCleaningGroupKind) => {
    setSelected(kind);
    setVisited((kinds) => (kinds.includes(kind) ? kinds : [...kinds, kind]));
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="data-cleaning-title"
      className="m-auto flex h-[min(92vh,52rem)] w-[min(96vw,80rem)] flex-col overflow-hidden rounded-2xl border border-separator bg-surface p-0 text-foreground shadow-2xl backdrop:bg-black/50"
      onCancel={(event) => {
        event.preventDefault();
        if (!busy) close();
      }}
    >
      <header className="border-b border-separator/70 px-6 py-4">
        <h2 className="text-lg font-bold" id="data-cleaning-title">
          {t.title}
        </h2>
        <p className="mt-1 text-sm text-muted">{t.rule}</p>
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto lg:grid lg:grid-cols-[24rem_minmax(0,1fr)] lg:overflow-hidden">
        <aside className="flex flex-col gap-4 p-6 lg:overflow-y-auto lg:border-r lg:border-separator/70">
          {state.phase === "loading" ? (
            <p className="flex items-center gap-3 font-semibold" role="status">
              <LoaderCircle className="animate-spin text-accent" size={22} />
              {t.loading}
            </p>
          ) : null}
          {preview ? (
            <>
              <dl className="divide-y divide-separator/70 rounded-xl border border-separator/70 text-sm">
                {[
                  [
                    t.duplicates,
                    t.groupLines(
                      format(preview.duplicateGroups),
                      format(preview.duplicateLines),
                    ),
                  ],
                  [
                    t.signs,
                    t.plusMinus(
                      format(preview.positiveLines),
                      format(preview.negativeLines),
                    ),
                  ],
                  [
                    t.withCancellations,
                    t.groups(format(preview.groupsWithCancellations)),
                  ],
                  [
                    t.fullyCancelled,
                    t.groupLines(
                      format(preview.fullyCancelledGroups),
                      format(preview.fullyCancelledLines),
                    ),
                  ],
                  [t.paired, t.lines(format(preview.pairedLines))],
                  [t.unused, t.lines(format(preview.unusedBatchLines))],
                ].map(([label, value]) => (
                  <div
                    key={label}
                    className="flex items-center justify-between gap-4 px-4 py-2.5"
                  >
                    <dt className="text-muted">{label}</dt>
                    <dd className="text-right font-semibold tabular-nums">
                      {value}
                    </dd>
                  </div>
                ))}
                <div className="flex items-center justify-between gap-4 bg-surface-secondary px-4 py-3">
                  <dt className="font-bold">{t.removable}</dt>
                  <dd className="text-right font-bold tabular-nums">
                    {t.lines(format(removable))}
                    <span className="block text-xs font-normal text-muted">
                      {t.plusMinus(
                        format(preview.removablePositiveLines),
                        format(preview.removableNegativeLines),
                      )}
                      {preview.unusedBatchLines
                        ? ` + ${t.unused} ${format(preview.unusedBatchLines)}`
                        : ""}
                    </span>
                  </dd>
                </div>
              </dl>
              <p className="flex items-start gap-2 text-sm" role="status">
                {preview.remainingNegativeLines > 0 ? (
                  <>
                    <TriangleAlert
                      className="mt-0.5 shrink-0 text-warning"
                      size={18}
                    />
                    {t.remaining(format(preview.remainingNegativeLines))}
                  </>
                ) : (
                  <>
                    <CheckCircle2
                      className="mt-0.5 shrink-0 text-success"
                      size={18}
                    />
                    {removable ? t.allCancelled : t.nothing}
                  </>
                )}
              </p>
              {sections.length ? (
                <nav aria-label={t.batches} className="flex flex-col gap-2">
                  <h3 className="text-sm font-bold">{t.batches}</h3>
                  {sections.map(([kind, title, description, count]) => (
                    <button
                      key={kind}
                      aria-current={kind === selectedKind ? "true" : undefined}
                      className="flex items-center gap-3 rounded-xl border border-separator/70 px-4 py-3 text-left hover:bg-surface-secondary aria-[current=true]:border-accent aria-[current=true]:bg-accent-soft"
                      type="button"
                      onClick={() => selectKind(kind)}
                    >
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm font-semibold">
                          {title}
                        </span>
                        <span className="block text-xs text-muted">
                          {description}
                        </span>
                      </span>
                      <span className="shrink-0 text-sm font-semibold tabular-nums">
                        {t.groups(format(count))}
                      </span>
                      <ChevronRight className="shrink-0 text-muted" size={16} />
                    </button>
                  ))}
                </nav>
              ) : null}
            </>
          ) : null}
        </aside>

        <section className="flex min-h-0 flex-col p-6 lg:overflow-y-auto">
          {sections.map(([kind, title, description, count]) =>
            kind === selectedKind || visited.includes(kind) ? (
              <DataCleaningGroups
                key={kind}
                description={description}
                groupCount={count}
                hidden={kind !== selectedKind}
                kind={kind}
                language={language}
                title={title}
              />
            ) : null,
          )}
          {!sections.length ? (
            <p className="m-auto text-sm text-muted">
              {state.phase === "loading" ? t.loading : t.nothing}
            </p>
          ) : null}
        </section>
      </div>

      <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-separator/70 px-6 py-4">
        <div className="min-w-0 flex-1 text-sm">
          {state.phase === "cleaning" ? (
            <p className="flex items-center gap-2 font-semibold" role="status">
              <LoaderCircle className="animate-spin text-accent" size={18} />
              {t.cleaning}
            </p>
          ) : null}
          {state.phase === "done" ? (
            <p className="flex items-center gap-2 font-semibold" role="status">
              <CheckCircle2 className="text-success" size={18} />
              {t.done(format(state.count))}
            </p>
          ) : null}
          {state.phase === "error" ? (
            <p
              className="flex items-start gap-2 break-words text-danger"
              role="alert"
            >
              <CircleAlert className="mt-0.5 shrink-0" size={18} />
              {t.failed}: {state.error}
            </p>
          ) : null}
          {state.phase === "ready" && removable > 0 ? (
            <p className="text-xs text-muted">{t.warning}</p>
          ) : null}
        </div>
        <div className="flex gap-3">
          <Button
            borderRadius="xl"
            isDisabled={busy}
            type="button"
            variant="outline"
            onClick={close}
          >
            {t.close}
          </Button>
          {preview && removable > 0 && state.phase !== "cleaning" ? (
            <Button
              borderRadius="xl"
              className="font-bold"
              type="button"
              variant="danger"
              onClick={() => clean(preview)}
            >
              <Eraser size={16} />
              {t.clean(format(removable))}
            </Button>
          ) : null}
        </div>
      </footer>
    </dialog>
  );
}
