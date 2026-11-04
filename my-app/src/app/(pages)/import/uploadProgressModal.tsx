"use client";

import type { LanguageMode } from "@/src/lib/navigation";

import { useEffect, useRef } from "react";
import { CheckCircle2, CircleAlert, LoaderCircle } from "lucide-react";

import { Button } from "@/src/components/ui/button";

export type UploadPhase =
  | "uploading"
  | "reading"
  | "validating"
  | "saving"
  | "success"
  | "error";

type Props = {
  language: LanguageMode;
  fileName: string;
  phase: UploadPhase;
  progress: number;
  processedRows: number;
  totalRows: number;
  error: string;
  onClose: () => void;
};

const copy = {
  th: {
    title: "สถานะการนำเข้าข้อมูล",
    uploading: "กำลังส่งไฟล์",
    reading: "กำลังอ่านไฟล์",
    validating: "กำลังตรวจหัวคอลัมน์",
    saving: "กำลังบันทึกข้อมูล",
    success: "นำเข้าข้อมูลสำเร็จ",
    error: "นำเข้าข้อมูลไม่สำเร็จ",
    rows: (done: number, total: number) =>
      `บันทึกแล้ว ${done.toLocaleString("th-TH")} / ${total.toLocaleString("th-TH")} แถว`,
    close: "ปิด",
    networkError: "เชื่อมต่อกับเซิร์ฟเวอร์ไม่ได้ กรุณาลองใหม่",
  },
  en: {
    title: "Import status",
    uploading: "Uploading file",
    reading: "Reading file",
    validating: "Checking columns",
    saving: "Saving data",
    success: "Import complete",
    error: "Import failed",
    rows: (done: number, total: number) =>
      `Saved ${done.toLocaleString("en-US")} / ${total.toLocaleString("en-US")} rows`,
    close: "Close",
    networkError: "Could not connect to the server. Please try again.",
  },
};

export const uploadNetworkError = (language: LanguageMode) =>
  copy[language].networkError;

export function UploadProgressModal({
  language,
  fileName,
  phase,
  progress,
  processedRows,
  totalRows,
  error,
  onClose,
}: Props) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const t = copy[language];
  const busy = phase !== "success" && phase !== "error";

  useEffect(() => {
    const dialog = dialogRef.current;

    dialog?.showModal();

    return () => dialog?.close();
  }, []);

  const status = t[phase];

  return (
    <dialog
      ref={dialogRef}
      aria-describedby="import-progress-status"
      aria-labelledby="import-progress-title"
      className="m-auto w-[min(92vw,30rem)] rounded-2xl border border-separator bg-surface p-6 text-foreground shadow-2xl backdrop:bg-black/50"
      onCancel={(event) => {
        event.preventDefault();
        if (!busy) onClose();
      }}
    >
      <h2 className="text-lg font-bold" id="import-progress-title">
        {t.title}
      </h2>
      <p className="mt-2 truncate text-sm text-muted" title={fileName}>
        {fileName}
      </p>
      <div
        aria-live="polite"
        className="mt-6 flex items-center gap-3"
        role="status"
      >
        {phase === "success" ? (
          <CheckCircle2 className="text-success" size={24} />
        ) : phase === "error" ? (
          <CircleAlert className="text-danger" size={24} />
        ) : (
          <LoaderCircle className="animate-spin text-accent" size={24} />
        )}
        <p className="font-semibold" id="import-progress-status">
          {status}
        </p>
      </div>
      <div className="mt-5">
        <div
          aria-label={t.title}
          aria-valuemax={100}
          aria-valuemin={0}
          aria-valuenow={progress}
          className="h-2 overflow-hidden rounded-full bg-surface-secondary"
          role="progressbar"
        >
          <div
            className="h-full rounded-full bg-accent transition-[width]"
            style={{ width: `${progress}%` }}
          />
        </div>
        <p className="mt-2 text-right text-sm text-muted">{progress}%</p>
      </div>
      {phase === "saving" && totalRows > 0 ? (
        <p className="mt-2 text-sm text-muted">
          {t.rows(processedRows, totalRows)}
        </p>
      ) : null}
      {phase === "error" ? (
        <p className="mt-4 break-words text-sm text-danger">{error}</p>
      ) : null}
      {!busy ? (
        <div className="mt-6 flex justify-end">
          <Button
            borderRadius="xl"
            type="button"
            variant="primary"
            onClick={onClose}
          >
            {t.close}
          </Button>
        </div>
      ) : null}
    </dialog>
  );
}
