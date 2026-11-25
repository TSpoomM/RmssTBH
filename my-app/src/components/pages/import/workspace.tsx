"use client";

import type {
  ImportProgress,
  ImportProgressEvent,
} from "@/src/core/models/import";
import type { StorageLocationSummary } from "@/src/core/models/storage";
import type { LanguageMode } from "@/src/lib/navigation";

import { Component, createRef } from "react";
import Link from "next/link";
import { Download, FileUp, Upload, Warehouse } from "lucide-react";

import {
  importModes,
  type ImportBatchPage,
  type ImportMode,
  type ImportPageActions,
  type TableSnapshotSummary,
} from "@/src/core/models/import";
import { DataCleaningModal } from "@/src/components/pages/import/cleaningModal";
import { ImportHistory } from "@/src/components/pages/import/history";
import {
  UploadProgressModal,
  type UploadPhase,
} from "@/src/components/pages/import/uploadProgressModal";
import { Panel, PanelHeader } from "@/src/components/layout/panel";
import { Button } from "@/src/components/ui/button";
import { Input } from "@/src/components/ui/input";
import { Toast } from "@/src/components/ui/toast";
import { getDictionary } from "@/src/i18n/dictionary";

type ImportWorkspaceProps = {
  actions: ImportPageActions;
  columns: string[];
  language: LanguageMode;
  mode: ImportMode;
  /** The import history; only purchase lines keep one. */
  list?: ImportBatchPage;
  storageSummary?: StorageLocationSummary;
  /** Size of a pond closing table; null until the table is created. */
  tableSummary?: TableSnapshotSummary | null;
};

type ImportWorkspaceState = {
  file: File | null;
  commitName: string;
  pending: boolean;
  uploadPhase: UploadPhase | null;
  uploadProgress: number;
  uploadFileName: string;
  processedRows: number;
  totalRows: number;
  cleaningOpen: boolean;
};

const acceptedFiles =
  ".csv,.xlsx,.xls,text/csv,application/vnd.ms-excel,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

// Uploads a file in the chosen mode and follows the import route's progress
// stream; purchase lines also get their history and data cleaning.
export class ImportWorkspace extends Component<
  ImportWorkspaceProps,
  ImportWorkspaceState
> {
  state: ImportWorkspaceState = {
    file: null,
    commitName: "new",
    pending: false,
    uploadPhase: null,
    uploadProgress: 0,
    uploadFileName: "",
    processedRows: 0,
    totalRows: 0,
    cleaningOpen: false,
  };
  private fileRef = createRef<HTMLInputElement>();

  private getText() {
    return getDictionary(this.props.language).pages.import;
  }

  private downloadTemplate = () => {
    const csv = `﻿${this.props.columns.map((column) => `"${column.replaceAll('"', '""')}"`).join(",")}\r\n`;
    const url = URL.createObjectURL(
      new Blob([csv], { type: "text/csv;charset=utf-8" }),
    );
    const anchor = document.createElement("a");

    anchor.href = url;
    anchor.download = {
      materials: "rmss-materials-template.csv",
      materialAreas: "rmss-materials-batch-template.csv",
      storage: "rmss-storage-location-template.csv",
      batchMerges: "rmss-batch-merges-template.csv",
      mergedTests: "rmss-merged-batch-tests-template.csv",
    }[this.props.mode];
    anchor.click();
    URL.revokeObjectURL(url);
  };

  // The import finished: the modal shows its steps done, and a toast says
  // so, with any rows skipped as duplicates.
  private finishUpload(skippedRows: number) {
    const t = this.getText().progress;

    this.setState({
      pending: false,
      uploadPhase: "success",
      uploadProgress: 100,
    });
    Toast.alert({
      status: "success",
      title: t.success,
      description:
        skippedRows > 0 ? t.skipped(skippedRows.toLocaleString()) : undefined,
    });
  }

  // The import stopped: the modal marks the step it stopped at, and a toast
  // says why.
  private failUpload(error: string, progress?: number) {
    this.setState((state) => ({
      pending: false,
      uploadPhase: "error",
      uploadProgress: progress ?? state.uploadProgress,
    }));
    Toast.alert({
      status: "danger",
      title: this.getText().progress.error,
      description: error,
    });
  }

  // The route answers with one JSON progress event per line.
  private handleProgressEvent(event: ImportProgressEvent) {
    if (event.stage === "complete") {
      this.finishUpload(event.skippedRows ?? 0);
    } else if (event.stage === "error") {
      this.failUpload(
        event.error ?? this.getText().progress.networkError,
        event.percent,
      );
    } else {
      // Every other stage is a progress update.
      const progress = event as ImportProgress;

      this.setState({
        uploadPhase: progress.stage,
        uploadProgress: progress.percent,
        processedRows: progress.processedRows ?? 0,
        totalRows: progress.totalRows ?? 0,
      });
    }
  }

  private upload = () => {
    const { file, commitName } = this.state;
    const { mode, storageSummary, tableSummary } = this.props;
    const t = this.getText();
    const isSnapshot = mode !== "materials";
    const replacedRows =
      mode === "storage" ? storageSummary?.rowCount : tableSummary?.rowCount;

    if (!file || (!isSnapshot && !commitName.trim())) return;
    if (
      isSnapshot &&
      replacedRows &&
      !window.confirm(
        mode === "storage"
          ? t.upload.storageConfirm(replacedRows.toLocaleString())
          : t.upload.replaceConfirm(replacedRows.toLocaleString()),
      )
    )
      return;
    const form = new FormData();

    form.set("file", file);
    form.set("mode", mode);
    if (!isSnapshot) form.set("commitName", commitName.trim());
    const request = new XMLHttpRequest();

    request.open("POST", "/api/import");
    request.responseType = "text";
    this.setState({
      pending: true,
      uploadPhase: "uploading",
      uploadProgress: 0,
      uploadFileName: file.name,
      processedRows: 0,
      totalRows: 0,
    });

    let responseOffset = 0;
    let responseBuffer = "";
    let finished = false;
    const readProgress = () => {
      responseBuffer += request.responseText.slice(responseOffset);
      responseOffset = request.responseText.length;
      let newline = responseBuffer.indexOf("\n");

      while (newline !== -1) {
        const line = responseBuffer.slice(0, newline);

        responseBuffer = responseBuffer.slice(newline + 1);
        try {
          const event = JSON.parse(line) as ImportProgressEvent;

          finished ||= event.stage === "complete" || event.stage === "error";
          this.handleProgressEvent(event);
        } catch {
          // A non-stream response is handled when the request ends.
        }
        newline = responseBuffer.indexOf("\n");
      }
    };

    request.upload.onprogress = (event) => {
      if (event.lengthComputable) {
        this.setState({
          uploadProgress: Math.min(
            20,
            Math.round((event.loaded / event.total) * 20),
          ),
        });
      }
    };
    request.upload.onload = () =>
      this.setState({ uploadPhase: "reading", uploadProgress: 20 });
    request.onprogress = readProgress;
    request.onload = () => {
      readProgress();
      if (finished) return;
      let error = t.progress.networkError;

      try {
        const response = JSON.parse(request.responseText) as { error?: string };

        error = response.error ?? error;
      } catch {
        // The response was not JSON.
      }
      this.failUpload(`${error} (HTTP ${request.status})`);
    };
    request.onerror = () => this.failUpload(t.progress.networkError);
    request.send(form);
  };

  private closeUploadModal = () => {
    if (this.state.uploadPhase === "success") {
      this.setState({ file: null, commitName: "new", uploadPhase: null });
      if (this.fileRef.current) this.fileRef.current.value = "";
      window.location.reload();
    } else {
      this.setState({ uploadPhase: null });
    }
  };

  private closeCleaningModal = (cleaned: boolean) => {
    this.setState({ cleaningOpen: false });
    if (cleaned) window.location.reload();
  };

  private renderModeSwitch() {
    const { mode } = this.props;
    const t = this.getText();

    return (
      <nav
        aria-label={t.modesLabel}
        className="inline-flex w-fit rounded-xl border border-separator bg-surface-secondary p-1"
      >
        {importModes.map((item) => (
          <Link
            key={item}
            aria-current={item === mode ? "page" : undefined}
            className="rounded-lg px-4 py-2 text-sm font-semibold text-muted hover:text-accent aria-[current=page]:bg-accent aria-[current=page]:text-accent-foreground aria-[current=page]:shadow-sm"
            href={item === "materials" ? "/import" : `/import?mode=${item}`}
          >
            {t.modes[item]}
          </Link>
        ))}
      </nav>
    );
  }

  private renderUpload() {
    const { mode, storageSummary, tableSummary } = this.props;
    const { commitName, file, pending } = this.state;
    const t = this.getText().upload;
    const isStorage = mode === "storage";
    const isSnapshot = mode !== "materials";
    const text =
      mode === "batchMerges" ||
      mode === "mergedTests" ||
      mode === "materialAreas"
        ? t.closing[mode]
        : isStorage
          ? {
              add: t.storageAdd,
              help: t.storageHelp,
              hint: t.storageHint,
              submit: t.storageSubmit,
            }
          : { add: t.add, help: t.help, hint: t.fileHint, submit: t.submit };

    return (
      <Panel>
        <PanelHeader
          actions={
            <Button
              bordered
              borderColor="separator"
              borderRadius="xl"
              className="text-accent"
              type="button"
              variant="outline"
              onClick={this.downloadTemplate}
            >
              <Download size={16} />
              {t.template}
            </Button>
          }
          description={text.help}
          title={text.add}
        />
        {isSnapshot ? null : (
          <Input
            className="max-w-xl"
            inputProps={{ maxLength: 255 }}
            label={t.commitName}
            value={commitName}
            onChange={(value) => this.setState({ commitName: value })}
          />
        )}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <label className="flex min-h-24 flex-1 cursor-pointer items-center gap-3 rounded-xl border border-dashed border-field-border bg-surface-secondary px-4 py-3 hover:border-accent">
            <FileUp className="shrink-0 text-accent" size={24} />
            <span className="min-w-0 truncate text-sm font-semibold text-foreground">
              {file?.name ?? t.choose}
            </span>
            <Input.File
              ref={this.fileRef}
              accept={acceptedFiles}
              className="sr-only"
              onChange={(event) =>
                this.setState({ file: event.target.files?.[0] ?? null })
              }
            />
          </label>
          <Button
            borderRadius="xl"
            className="h-auto px-5 py-3 font-bold"
            isDisabled={!file || (!isSnapshot && !commitName.trim()) || pending}
            type="button"
            variant="primary"
            onClick={this.upload}
          >
            <Upload size={17} />
            {text.submit}
          </Button>
        </div>
        <p className="text-xs text-muted">{text.hint}</p>
        {isSnapshot && !isStorage ? (
          <p className="flex items-center gap-2 rounded-xl bg-surface-secondary px-4 py-3 text-sm">
            <Warehouse className="shrink-0 text-accent" size={18} />
            <span className="font-semibold">{t.storageCurrent}:</span>
            <span className="text-muted">
              {tableSummary === null
                ? t.closingMissing
                : tableSummary?.rowCount
                  ? t.closingCounts(
                      tableSummary.rowCount.toLocaleString(),
                      tableSummary.batchCount.toLocaleString(),
                    )
                  : t.closingEmpty}
            </span>
          </p>
        ) : null}
        {isStorage ? (
          <p className="flex items-center gap-2 rounded-xl bg-surface-secondary px-4 py-3 text-sm">
            <Warehouse className="shrink-0 text-accent" size={18} />
            <span className="font-semibold">{t.storageCurrent}:</span>
            <span className="text-muted">
              {storageSummary?.rowCount
                ? t.storageCounts(
                    storageSummary.rowCount.toLocaleString(),
                    storageSummary.locationCount.toLocaleString(),
                  )
                : t.storageEmpty}
            </span>
          </p>
        ) : null}
      </Panel>
    );
  }

  render() {
    const { actions, language, list } = this.props;
    const { cleaningOpen, pending, uploadPhase } = this.state;

    return (
      <div className="flex flex-col gap-5">
        {this.renderModeSwitch()}
        {uploadPhase ? (
          <UploadProgressModal
            fileName={this.state.uploadFileName}
            language={language}
            phase={uploadPhase}
            processedRows={this.state.processedRows}
            progress={this.state.uploadProgress}
            totalRows={this.state.totalRows}
            onClose={this.closeUploadModal}
          />
        ) : null}
        {cleaningOpen ? (
          <DataCleaningModal
            actions={actions}
            language={language}
            onClose={this.closeCleaningModal}
          />
        ) : null}
        {this.renderUpload()}
        {list ? (
          <ImportHistory
            deleteImportBatches={actions.deleteImportBatches}
            isBusy={pending}
            language={language}
            list={list}
            onOpenCleaning={() => this.setState({ cleaningOpen: true })}
          />
        ) : null}
      </div>
    );
  }
}
