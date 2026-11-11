"use client";

import type { LanguageMode } from "@/src/lib/navigation";

import { Component, createRef } from "react";
import clsx from "clsx";
import {
  CheckCircle2,
  Circle,
  CircleAlert,
  Clock,
  LoaderCircle,
} from "lucide-react";

import { Button } from "@/src/components/ui/button";
import { getDictionary } from "@/src/i18n/dictionary";

export type UploadPhase =
  | "uploading"
  | "reading"
  | "validating"
  | "saving"
  | "success"
  | "error";

type UploadStep = Exclude<UploadPhase, "success" | "error">;

type UploadProgressModalProps = {
  language: LanguageMode;
  fileName: string;
  phase: UploadPhase;
  progress: number;
  processedRows: number;
  totalRows: number;
  /** Lines the import left out as already imported. */
  skippedRows: number;
  error: string;
  onClose: () => void;
};

type UploadProgressModalState = {
  /** Seconds since the upload started; stops once it has finished. */
  elapsed: number;
  /** When saving started, to estimate the time left. */
  savingStartedAt: number | null;
};

const steps: UploadStep[] = ["uploading", "reading", "validating", "saving"];

const formatDuration = (seconds: number) => {
  const minutes = Math.floor(seconds / 60);

  return `${minutes}:${String(Math.floor(seconds % 60)).padStart(2, "0")}`;
};

// Shows each upload stage the import route streams back, with row counts and
// a running clock so a long step does not look frozen. It can only be closed
// once the import has finished or failed.
export class UploadProgressModal extends Component<
  UploadProgressModalProps,
  UploadProgressModalState
> {
  state: UploadProgressModalState = { elapsed: 0, savingStartedAt: null };
  private dialogRef = createRef<HTMLDialogElement>();
  private startedAt = Date.now();
  /** The last step reached, so a failure shows where it stopped. */
  private lastStep: UploadStep = "uploading";
  private timer: ReturnType<typeof setInterval> | undefined;

  componentDidMount() {
    this.dialogRef.current?.showModal();
    this.timer = setInterval(() => {
      if (this.isBusy())
        this.setState({ elapsed: (Date.now() - this.startedAt) / 1000 });
    }, 1000);
  }

  componentDidUpdate(previous: UploadProgressModalProps) {
    const { phase } = this.props;

    if (phase === "saving" && previous.phase !== "saving")
      this.setState({ savingStartedAt: Date.now() });
  }

  componentWillUnmount() {
    clearInterval(this.timer);
    this.dialogRef.current?.close();
  }

  private isBusy() {
    return this.props.phase !== "success" && this.props.phase !== "error";
  }

  /** Time left while saving, from the rows saved so far; null until known. */
  private estimateLeft() {
    const { processedRows, totalRows } = this.props;
    const { savingStartedAt } = this.state;

    if (!savingStartedAt || processedRows <= 0 || processedRows >= totalRows)
      return null;
    const seconds = (Date.now() - savingStartedAt) / 1000;

    return (seconds / processedRows) * (totalRows - processedRows);
  }

  private renderSteps() {
    const { language, phase, processedRows, totalRows } = this.props;
    const t = getDictionary(language).pages.import.progress;

    if (phase !== "success" && phase !== "error") this.lastStep = phase;
    const current = steps.indexOf(this.lastStep);

    return (
      <ol className="mt-5 flex flex-col gap-3">
        {steps.map((step, index) => {
          const isDone = phase === "success" || index < current;
          const isCurrent = index === current && phase !== "success";
          const failed = isCurrent && phase === "error";
          const hasRows =
            (step === "validating" || step === "saving") &&
            totalRows > 0 &&
            (isCurrent || isDone);

          return (
            <li key={step} className="flex items-start gap-3">
              <span className="mt-0.5 shrink-0">
                {failed ? (
                  <CircleAlert className="text-danger" size={18} />
                ) : isDone ? (
                  <CheckCircle2 className="text-success" size={18} />
                ) : isCurrent ? (
                  <LoaderCircle
                    className="animate-spin text-accent"
                    size={18}
                  />
                ) : (
                  <Circle className="text-separator" size={18} />
                )}
              </span>
              <span className="min-w-0 flex-1">
                <span
                  className={clsx(
                    "block text-sm",
                    isCurrent ? "font-bold" : isDone ? "" : "text-muted",
                  )}
                >
                  {t[step]}
                </span>
                {hasRows ? (
                  <span className="block text-xs tabular-nums text-muted">
                    {t.rowsOf(
                      step,
                      isDone ? totalRows : processedRows,
                      totalRows,
                    )}
                  </span>
                ) : step === "reading" && isCurrent && !failed ? (
                  <span className="block text-xs text-muted">
                    {t.readingHint}
                  </span>
                ) : null}
              </span>
            </li>
          );
        })}
      </ol>
    );
  }

  render() {
    const { error, fileName, language, phase, progress, onClose } = this.props;
    const t = getDictionary(language).pages.import.progress;
    const left = phase === "saving" ? this.estimateLeft() : null;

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
        <p
          aria-live="polite"
          className={clsx(
            "mt-5 flex items-center gap-2 font-semibold",
            phase === "success" && "text-success",
            phase === "error" && "text-danger",
          )}
          id="import-progress-status"
          role="status"
        >
          {phase === "success" ? (
            <CheckCircle2 size={20} />
          ) : phase === "error" ? (
            <CircleAlert size={20} />
          ) : null}
          {t[phase]}
        </p>
        {this.renderSteps()}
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
          <p className="mt-2 flex items-center justify-between gap-3 text-sm text-muted tabular-nums">
            <span className="flex items-center gap-1.5">
              <Clock size={14} />
              {t.elapsed(formatDuration(this.state.elapsed))}
              {left !== null ? ` · ${t.left(formatDuration(left))}` : null}
            </span>
            <span>{progress}%</span>
          </p>
        </div>
        {phase === "error" ? (
          <p className="mt-4 break-words text-sm text-danger">{error}</p>
        ) : null}
        {phase === "success" && this.props.skippedRows > 0 ? (
          <p className="mt-4 text-sm text-muted">
            {t.skipped(this.props.skippedRows.toLocaleString())}
          </p>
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
