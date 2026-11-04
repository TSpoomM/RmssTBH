"use client";

import type { LanguageMode } from "@/src/lib/navigation";

import { Component, createRef } from "react";
import { CheckCircle2, CircleAlert, LoaderCircle } from "lucide-react";

import { Button } from "@/src/components/ui/button";
import { getDictionary } from "@/src/i18n/dictionary";

export type UploadPhase =
  | "uploading"
  | "reading"
  | "validating"
  | "saving"
  | "success"
  | "error";

type UploadProgressModalProps = {
  language: LanguageMode;
  fileName: string;
  phase: UploadPhase;
  progress: number;
  processedRows: number;
  totalRows: number;
  error: string;
  onClose: () => void;
};

// Shows each upload stage the import route streams back; it can only be
// closed once the import has finished or failed.
export class UploadProgressModal extends Component<UploadProgressModalProps> {
  private dialogRef = createRef<HTMLDialogElement>();

  componentDidMount() {
    this.dialogRef.current?.showModal();
  }

  componentWillUnmount() {
    this.dialogRef.current?.close();
  }

  private isBusy() {
    return this.props.phase !== "success" && this.props.phase !== "error";
  }

  render() {
    const {
      error,
      fileName,
      language,
      phase,
      processedRows,
      progress,
      totalRows,
      onClose,
    } = this.props;
    const t = getDictionary(language).pages.import.progress;

    return (
      <dialog
        ref={this.dialogRef}
        aria-describedby="import-progress-status"
        aria-labelledby="import-progress-title"
        className="m-auto w-[min(92vw,30rem)] rounded-2xl border border-separator bg-surface p-6 text-foreground shadow-2xl backdrop:bg-black/50"
        onCancel={(event) => {
          event.preventDefault();
          if (!this.isBusy()) onClose();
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
            {t[phase]}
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
        {!this.isBusy() ? (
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
}
