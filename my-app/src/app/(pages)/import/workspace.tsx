"use client";

import type { ImportBatch } from "@/src/core/models/import/importBatch.model";
import type { ImportProgressEvent } from "@/src/core/models/import/importProgress.model";
import type { StorageLocationSummary } from "@/src/core/services/import/storageLocationImport.service";
import type { LanguageMode } from "@/src/lib/navigation";

import { Component, createRef } from "react";
import Link from "next/link";
import {
  Download,
  Eraser,
  FileArchive,
  FileUp,
  Trash2,
  Upload,
  Warehouse,
} from "lucide-react";

import { deleteImportBatches } from "./actions";
import { DataCleaningModal } from "./dataCleaningModal";
import {
  UploadProgressModal,
  uploadNetworkError,
  type UploadPhase,
} from "./uploadProgressModal";

import { Panel, PanelHeader } from "@/src/components/layout/panel";
import { Checkbox } from "@/src/components/ui/checkbox";
import { Button } from "@/src/components/ui/button";
import { Input } from "@/src/components/ui/input";
import { Toast } from "@/src/components/ui/toast";

/** What the page imports: purchase lines, or the storage location snapshot. */
export type ImportMode = "materials" | "storage";

type Props = {
  columns: string[];
  language: LanguageMode;
  mode: ImportMode;
  list?: { batches: ImportBatch[]; total: number; page: number; size: number };
  storageSummary?: StorageLocationSummary;
};

const copy = {
  th: {
    add: "เพิ่มชุดข้อมูล",
    help: "เลือกไฟล์ CSV หรือ Excel หนึ่งไฟล์เพื่อเพิ่มเป็นหนึ่ง record",
    fileHint:
      "รองรับไฟล์ CSV หรือ Excel ใช้ Document Date; คอลัมน์ที่ไม่ตรงกับฐานข้อมูลและคอลัมน์ Date จะถูกข้าม ส่วน %DRC จะบันทึกลง DRC",
    choose: "เลือกไฟล์ CSV หรือ Excel",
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
    deleted: (count: number) => `ลบแล้ว ${count} ชุด`,
    deleteFailed: "ลบชุดข้อมูลไม่สำเร็จ",
    clean: "ล้างข้อมูล",
    modes: {
      materials: "ข้อมูลรับซื้อ",
      storage: "บ่อเก็บ (Storage Location)",
    },
    storageAdd: "นำเข้าข้อมูลบ่อเก็บ",
    storageHelp:
      "ไฟล์ใหม่จะแทนที่ข้อมูลบ่อเก็บทั้งหมด เพราะเป็นสต็อก ณ ปัจจุบัน",
    storageHint:
      "รองรับไฟล์ CSV หรือ Excel ต้องมีคอลัมน์ Plant, Storage Location และ Batch โดย Batch ห้ามซ้ำในไฟล์ คอลัมน์ที่ไม่ตรงกับฐานข้อมูลจะถูกข้าม",
    storageUpload: "แทนที่ข้อมูลบ่อเก็บ",
    storageCurrent: "ข้อมูลปัจจุบัน",
    storageCounts: (rows: string, locations: string) =>
      `${rows} Batch ใน ${locations} บ่อ`,
    storageEmpty: "ยังไม่มีข้อมูลบ่อเก็บ",
    storageConfirm: (rows: string) =>
      `แทนที่ข้อมูลบ่อเก็บเดิม ${rows} แถวด้วยไฟล์นี้ใช่หรือไม่? ข้อมูลเดิมจะถูกลบ`,
  },
  en: {
    add: "Add a data set",
    help: "Import one CSV or Excel file as one record",
    fileHint:
      "Supports CSV or Excel. Uses Document Date; unmatched columns and Date are ignored. %DRC maps to DRC.",
    choose: "Choose CSV or Excel file",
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
    deleted: (count: number) => `Deleted ${count} data sets`,
    deleteFailed: "Could not delete data sets",
    clean: "Data cleaning",
    modes: { materials: "Purchase lines", storage: "Storage locations" },
    storageAdd: "Import storage locations",
    storageHelp:
      "A new file replaces all storage location data, since it is a snapshot of current stock",
    storageHint:
      "Supports CSV or Excel with Plant, Storage Location and Batch columns; each Batch may appear once. Unmatched columns are ignored.",
    storageUpload: "Replace storage data",
    storageCurrent: "Current data",
    storageCounts: (rows: string, locations: string) =>
      `${rows} batches in ${locations} locations`,
    storageEmpty: "No storage location data yet",
    storageConfirm: (rows: string) =>
      `Replace the current ${rows} storage rows with this file? The current rows will be deleted.`,
  },
};

type ImportWorkspaceState = {
  file: File | null;
  commitName: string;
  selected: number[];
  pending: boolean;
  uploadPhase: UploadPhase | null;
  uploadProgress: number;
  uploadError: string;
  uploadFileName: string;
  processedRows: number;
  totalRows: number;
  cleaningOpen: boolean;
};

export class ImportWorkspace extends Component<Props, ImportWorkspaceState> {
  state: ImportWorkspaceState = {
    file: null,
    commitName: "new",
    selected: [],
    pending: false,
    uploadPhase: null,
    uploadProgress: 0,
    uploadError: "",
    uploadFileName: "",
    processedRows: 0,
    totalRows: 0,
    cleaningOpen: false,
  };
  private fileRef = createRef<HTMLInputElement>();

  private downloadTemplate = () => {
    const csv = `\uFEFF${this.props.columns.map((column) => `"${column.replaceAll('"', '""')}"`).join(",")}\r\n`;
    const url = URL.createObjectURL(
      new Blob([csv], { type: "text/csv;charset=utf-8" }),
    );
    const anchor = document.createElement("a");

    anchor.href = url;
    anchor.download =
      this.props.mode === "storage"
        ? "rmss-storage-location-template.csv"
        : "rmss-materials-template.csv";
    anchor.click();
    URL.revokeObjectURL(url);
  };

  private upload = () => {
    const { file, commitName } = this.state;
    const { language, mode, storageSummary } = this.props;
    const isStorage = mode === "storage";

    if (!file || (!isStorage && !commitName.trim())) return;
    if (
      isStorage &&
      storageSummary?.rowCount &&
      !window.confirm(
        copy[language].storageConfirm(storageSummary.rowCount.toLocaleString()),
      )
    )
      return;
    const form = new FormData();

    form.set("file", file);
    form.set("mode", mode);
    if (!isStorage) form.set("commitName", commitName.trim());
    const request = new XMLHttpRequest();

    request.open("POST", "/api/import");
    request.responseType = "text";
    this.setState({
      pending: true,
      uploadPhase: "uploading",
      uploadProgress: 0,
      uploadError: "",
      uploadFileName: file.name,
      processedRows: 0,
      totalRows: 0,
    });

    let responseOffset = 0;
    let responseBuffer = "";
    let terminal = false;
    const readProgress = () => {
      responseBuffer += request.responseText.slice(responseOffset);
      responseOffset = request.responseText.length;
      let newline = responseBuffer.indexOf("\n");

      while (newline !== -1) {
        const line = responseBuffer.slice(0, newline);

        responseBuffer = responseBuffer.slice(newline + 1);
        try {
          const event = JSON.parse(line) as ImportProgressEvent;

          if (event.stage === "complete") {
            terminal = true;
            this.setState({
              pending: false,
              uploadPhase: "success",
              uploadProgress: 100,
            });
          } else if (event.stage === "error") {
            terminal = true;
            this.setState({
              pending: false,
              uploadPhase: "error",
              uploadProgress: event.percent,
              uploadError:
                event.error ?? uploadNetworkError(this.props.language),
            });
          } else if (
            event.stage === "reading" ||
            event.stage === "validating" ||
            event.stage === "saving"
          ) {
            this.setState({
              uploadPhase: event.stage,
              uploadProgress: event.percent,
              processedRows: event.processedRows ?? 0,
              totalRows: event.totalRows ?? 0,
            });
          }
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
      if (terminal) return;
      let error = uploadNetworkError(this.props.language);

      try {
        const response = JSON.parse(request.responseText) as { error?: string };

        error = response.error ?? error;
      } catch {
        /* Response was not JSON. */
      }
      this.setState({
        pending: false,
        uploadPhase: "error",
        uploadError: `${error} (HTTP ${request.status})`,
      });
    };
    request.onerror = () =>
      this.setState({
        pending: false,
        uploadPhase: "error",
        uploadError: uploadNetworkError(this.props.language),
      });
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

  private remove = async () => {
    const { selected } = this.state;
    const t = copy[this.props.language];

    if (!selected.length || !window.confirm(t.confirm(selected.length))) return;
    this.setState({ pending: true });
    try {
      const result = await deleteImportBatches(selected);

      if (result.ok) {
        Toast.alert({ status: "success", title: t.deleted(result.count) });
        this.setState({ selected: [] });
        window.location.reload();
      } else {
        Toast.alert({
          description: result.error,
          status: "danger",
          timeout: 12000,
          title: t.deleteFailed,
        });
      }
    } finally {
      this.setState({ pending: false });
    }
  };

  render() {
    const { language, list, mode, storageSummary } = this.props;
    const { file, commitName, pending } = this.state;
    const t = copy[language];
    const isStorage = mode === "storage";

    return (
      <div className="flex flex-col gap-5">
        <nav
          aria-label={t.modes.materials}
          className="inline-flex w-fit rounded-xl border border-separator bg-surface-secondary p-1"
        >
          {(["materials", "storage"] as const).map((item) => (
            <Link
              key={item}
              aria-current={item === mode ? "page" : undefined}
              className="rounded-lg px-4 py-2 text-sm font-semibold text-muted hover:text-accent aria-[current=page]:bg-accent aria-[current=page]:text-accent-foreground aria-[current=page]:shadow-sm"
              href={item === "storage" ? "/import?mode=storage" : "/import"}
            >
              {t.modes[item]}
            </Link>
          ))}
        </nav>
        {this.state.uploadPhase ? (
          <UploadProgressModal
            error={this.state.uploadError}
            fileName={this.state.uploadFileName}
            language={language}
            phase={this.state.uploadPhase}
            processedRows={this.state.processedRows}
            progress={this.state.uploadProgress}
            totalRows={this.state.totalRows}
            onClose={this.closeUploadModal}
          />
        ) : null}
        {this.state.cleaningOpen ? (
          <DataCleaningModal
            language={language}
            onClose={this.closeCleaningModal}
          />
        ) : null}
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
            description={isStorage ? t.storageHelp : t.help}
            title={isStorage ? t.storageAdd : t.add}
          />
          {isStorage ? null : (
            <Input
              className="max-w-xl"
              inputProps={{ maxLength: 255 }}
              label={t.commitName}
              value={commitName}
              onChange={(commitName) => this.setState({ commitName })}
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
                accept=".csv,.xlsx,.xls,text/csv,application/vnd.ms-excel,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
                className="sr-only"
                onChange={(event) =>
                  this.setState({ file: event.target.files?.[0] ?? null })
                }
              />
            </label>
            <Button
              borderRadius="xl"
              className="h-auto px-5 py-3 font-bold"
              isDisabled={
                !file || (!isStorage && !commitName.trim()) || pending
              }
              type="button"
              variant="primary"
              onClick={this.upload}
            >
              <Upload size={17} />
              {isStorage ? t.storageUpload : t.upload}
            </Button>
          </div>
          <p className="text-xs text-muted">
            {isStorage ? t.storageHint : t.fileHint}
          </p>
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

        {list ? this.renderHistory(list) : null}
      </div>
    );
  }

  private renderHistory(list: NonNullable<Props["list"]>) {
    const { language } = this.props;
    const { selected, pending } = this.state;
    const t = copy[language];
    const visibleIds = list.batches.map((batch) => batch.id);
    const allSelected =
      visibleIds.length > 0 && visibleIds.every((id) => selected.includes(id));

    return (
      <Panel>
        <PanelHeader
          actions={
            <Button
              bordered
              borderColor="separator"
              borderRadius="xl"
              className="text-accent"
              isDisabled={pending}
              type="button"
              variant="outline"
              onClick={() => this.setState({ cleaningOpen: true })}
            >
              <Eraser size={16} />
              {t.clean}
            </Button>
          }
          description={``}
          title={t.history}
        />
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Checkbox
            className="text-sm text-muted"
            isDisabled={!visibleIds.length || pending}
            isIndeterminate={
              visibleIds.some((id) => selected.includes(id)) && !allSelected
            }
            isSelected={allSelected}
            onChange={(checked) =>
              this.setState((state) => ({
                selected: checked
                  ? [...new Set([...state.selected, ...visibleIds])]
                  : state.selected.filter((id) => !visibleIds.includes(id)),
              }))
            }
          >
            {t.selectAll}
          </Checkbox>
          <div className="flex items-center gap-3">
            <span className="text-sm text-muted">
              {t.selected(selected.length)}
            </span>
            <Button
              borderRadius="xl"
              className="font-bold"
              isDisabled={!selected.length || pending}
              type="button"
              variant="danger"
              onClick={this.remove}
            >
              <Trash2 size={16} />
              {t.remove}
            </Button>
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
                  isDisabled={pending}
                  isSelected={selected.includes(batch.id)}
                  onChange={(checked) =>
                    this.setState((state) => ({
                      selected: checked
                        ? [...state.selected, batch.id]
                        : state.selected.filter((id) => id !== batch.id),
                    }))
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
            <Link
              aria-disabled={list.page <= 1}
              className="rounded-lg border border-separator px-3 py-2 aria-disabled:opacity-40"
              href={list.page <= 1 ? "#" : `/import?page=${list.page - 1}`}
              onClick={(event) => {
                if (list.page <= 1) event.preventDefault();
              }}
            >
              {t.previous}
            </Link>
            <Link
              aria-disabled={list.page * list.size >= list.total}
              className="rounded-lg border border-separator px-3 py-2 aria-disabled:opacity-40"
              href={
                list.page * list.size >= list.total
                  ? "#"
                  : `/import?page=${list.page + 1}`
              }
              onClick={(event) => {
                if (list.page * list.size >= list.total) event.preventDefault();
              }}
            >
              {t.next}
            </Link>
          </div>
        </div>
      </Panel>
    );
  }
}
