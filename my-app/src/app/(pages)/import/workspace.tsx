"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Download, FileArchive, FileUp, Trash2, Upload } from "lucide-react";
import { Panel, PanelHeader } from "@/src/components/layout/panel";
import { Checkbox } from "@/src/components/ui/checkbox";
import { Input } from "@/src/components/ui/input";
import { Toast } from "@/src/components/ui/toast";
import type { ImportBatch } from "@/src/core/models/import/importBatch.model";
import type { LanguageMode } from "@/src/lib/navigation";
import { deleteImportBatches, importMaterialFile } from "./actions";

type Props = {
  columns: string[];
  language: LanguageMode;
  list: { batches: ImportBatch[]; total: number; page: number; size: number };
};

const copy = {
  th: {
    add: "เพิ่มชุดข้อมูล",
    help: "เลือกไฟล์ CSV หนึ่งไฟล์เพื่อเพิ่มเป็นหนึ่ง record",
    fileHint:
      "CSV ไม่เกิน 40 MB / 100,000 แถว ใช้ Document Date; คอลัมน์ Date จะถูกข้าม (Excel ต้องบันทึกเป็น CSV ก่อน)",
    choose: "เลือกไฟล์ CSV",
    commitName: "ชื่อ commit",
    upload: "เพิ่มข้อมูล",
    template: "ดาวน์โหลดหัวคอลัมน์",
    history: "ประวัติชุดข้อมูล",
    historyHelp: "",
    selectAll: "เลือกทั้งหมดในหน้านี้",
    selected: (count: number) => `เลือก ${count} ชุด`,
    remove: "ลบชุดที่เลือก",
    empty: "ยังไม่มีชุดข้อมูล",
    previous: "ก่อนหน้า",
    next: "ถัดไป",
    confirm: (count: number) =>
      `ลบ ${count} ชุดข้อมูลและข้อมูลทั้งหมดในแต่ละชุดใช่หรือไม่? การลบย้อนกลับไม่ได้`,
    imported: "เพิ่มชุดข้อมูลสำเร็จ",
    importFailed: "เพิ่มชุดข้อมูลไม่สำเร็จ",
    deleted: (count: number) => `ลบแล้ว ${count} ชุด`,
    deleteFailed: "ลบชุดข้อมูลไม่สำเร็จ",
  },
  en: {
    add: "Add a data set",
    help: "Import one CSV file as one record",
    fileHint:
      "CSV up to 40 MB / 100,000 rows. Uses Document Date; a Date column is ignored. Save Excel files as CSV first.",
    choose: "Choose CSV file",
    commitName: "Commit name",
    upload: "Add data",
    template: "Download column headers",
    history: "Data set history",
    historyHelp: "",
    selectAll: "Select all on this page",
    selected: (count: number) => `${count} sets selected`,
    remove: "Delete selected",
    empty: "No data sets yet",
    previous: "Previous",
    next: "Next",
    confirm: (count: number) =>
      `Delete ${count} data sets and all their data? This cannot be undone.`,
    imported: "Data set added",
    importFailed: "Could not add data set",
    deleted: (count: number) => `Deleted ${count} data sets`,
    deleteFailed: "Could not delete data sets",
  },
};

export function ImportWorkspace({ columns, language, list }: Props) {
  const t = copy[language];
  const router = useRouter();
  const fileRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [commitName, setCommitName] = useState("new");
  const [selected, setSelected] = useState<number[]>([]);
  const [pending, startTransition] = useTransition();
  const visibleIds = list.batches.map((batch) => batch.id);
  const allSelected =
    visibleIds.length > 0 && visibleIds.every((id) => selected.includes(id));

  const downloadTemplate = () => {
    const csv = `\uFEFF${columns.map((column) => `"${column.replaceAll('"', '""')}"`).join(",")}\r\n`;
    const url = URL.createObjectURL(
      new Blob([csv], { type: "text/csv;charset=utf-8" }),
    );
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "rmss-materials-template.csv";
    anchor.click();
    URL.revokeObjectURL(url);
  };

  const upload = () => {
    if (!file || !commitName.trim()) return;
    startTransition(async () => {
      const form = new FormData();
      form.set("file", file);
      form.set("commitName", commitName.trim());
      const result = await importMaterialFile(form);
      if (result.ok) {
        Toast.alert({ status: "success", title: t.imported });
        setFile(null);
        setCommitName("new");
        if (fileRef.current) fileRef.current.value = "";
        router.refresh();
      } else {
        Toast.alert({
          description: result.error,
          status: "danger",
          timeout: 12000,
          title: t.importFailed,
        });
      }
    });
  };

  const remove = () => {
    if (!selected.length || !window.confirm(t.confirm(selected.length))) return;
    startTransition(async () => {
      const result = await deleteImportBatches(selected);
      if (result.ok) {
        Toast.alert({ status: "success", title: t.deleted(result.count) });
        setSelected([]);
        router.refresh();
      } else {
        Toast.alert({
          description: result.error,
          status: "danger",
          timeout: 12000,
          title: t.deleteFailed,
        });
      }
    });
  };

  return (
    <div className="flex flex-col gap-5">
      <Panel>
        <PanelHeader
          title={t.add}
          description={t.help}
          actions={
            <button
              className="inline-flex items-center gap-2 rounded-xl border border-separator px-3 py-2 text-sm font-semibold text-accent hover:bg-surface-secondary"
              onClick={downloadTemplate}
              type="button"
            >
              <Download size={16} />
              {t.template}
            </button>
          }
        />
        <Input
          className="max-w-xl"
          inputProps={{ maxLength: 255 }}
          label={t.commitName}
          value={commitName}
          onChange={setCommitName}
        />
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <label className="flex min-h-24 flex-1 cursor-pointer items-center gap-3 rounded-xl border border-dashed border-field-border bg-surface-secondary px-4 py-3 hover:border-accent">
            <FileUp className="shrink-0 text-accent" size={24} />
            <span className="min-w-0 truncate text-sm font-semibold text-foreground">
              {file?.name ?? t.choose}
            </span>
            <input
              ref={fileRef}
              accept=".csv,text/csv"
              className="sr-only"
              type="file"
              onChange={(event) => setFile(event.target.files?.[0] ?? null)}
            />
          </label>
          <button
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-accent px-5 py-3 text-sm font-bold text-accent-foreground hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-50"
            disabled={!file || !commitName.trim() || pending}
            onClick={upload}
            type="button"
          >
            <Upload size={17} />
            {t.upload}
          </button>
        </div>
        <p className="text-xs text-muted">{t.fileHint}</p>
      </Panel>

      <Panel>
        <PanelHeader title={t.history} description={``} />
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Checkbox
            className="text-sm text-muted"
            isSelected={allSelected}
            isIndeterminate={
              visibleIds.some((id) => selected.includes(id)) && !allSelected
            }
            isDisabled={!visibleIds.length || pending}
            onChange={(checked) =>
              setSelected((current) =>
                checked
                  ? [...new Set([...current, ...visibleIds])]
                  : current.filter((id) => !visibleIds.includes(id)),
              )
            }
          >
            {t.selectAll}
          </Checkbox>
          <div className="flex items-center gap-3">
            <span className="text-sm text-muted">
              {t.selected(selected.length)}
            </span>
            <button
              className="inline-flex items-center gap-2 rounded-xl bg-danger px-4 py-2 text-sm font-bold text-danger-foreground hover:bg-danger-hover disabled:cursor-not-allowed disabled:opacity-50"
              disabled={!selected.length || pending}
              onClick={remove}
              type="button"
            >
              <Trash2 size={16} />
              {t.remove}
            </button>
          </div>
        </div>
        {list.batches.length ? (
          <ul className="divide-y divide-separator/70 overflow-hidden rounded-xl border border-separator/70">
            {list.batches.map((batch) => (
              <li
                key={batch.id}
                className="flex items-center gap-3 px-4 py-4 hover:bg-surface-secondary"
              >
                <Checkbox
                  aria-label={`${batch.name} #${batch.id}`}
                  className="shrink-0"
                  isSelected={selected.includes(batch.id)}
                  isDisabled={pending}
                  onChange={(checked) =>
                    setSelected((current) =>
                      checked
                        ? [...current, batch.id]
                        : current.filter((id) => id !== batch.id),
                    )
                  }
                />
                <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent">
                  <FileArchive size={19} />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-m font-bold text-foreground">
                    {batch.name}
                  </p>
                  <p className="text-xs text-muted">#{batch.id}</p>
                </div>
                <time
                  className="shrink-0 text-xs text-muted"
                  dateTime={batch.createdAt}
                >
                  {new Intl.DateTimeFormat(
                    language === "th" ? "th-TH" : "en-US",
                    { dateStyle: "medium", timeStyle: "short" },
                  ).format(new Date(batch.createdAt))}
                </time>
              </li>
            ))}
          </ul>
        ) : (
          <p className="rounded-xl border border-separator/70 px-4 py-8 text-center text-sm text-muted">
            {t.empty}
          </p>
        )}
        <div className="flex items-center justify-between gap-3 text-sm text-muted">
          <span>
            {list.total
              ? `${(list.page - 1) * list.size + 1}–${Math.min(list.page * list.size, list.total)} / ${list.total.toLocaleString()}`
              : "0"}
          </span>
          <div className="flex gap-2">
            <button
              className="rounded-lg border border-separator px-3 py-2 disabled:opacity-40"
              disabled={list.page <= 1}
              onClick={() => router.push(`/import?page=${list.page - 1}`)}
              type="button"
            >
              {t.previous}
            </button>
            <button
              className="rounded-lg border border-separator px-3 py-2 disabled:opacity-40"
              disabled={list.page * list.size >= list.total}
              onClick={() => router.push(`/import?page=${list.page + 1}`)}
              type="button"
            >
              {t.next}
            </button>
          </div>
        </div>
      </Panel>
    </div>
  );
}
