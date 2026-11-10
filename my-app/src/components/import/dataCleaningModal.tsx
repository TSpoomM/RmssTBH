"use client";

import type {
  DataCleaningGroupKind,
  DataCleaningPreview,
} from "@/src/core/models/import/dataCleaning.model";
import type { ImportPageActions } from "@/src/core/models/import/importActions.model";
import type { LanguageMode } from "@/src/lib/navigation";

import { Component, createRef } from "react";
import {
  CheckCircle2,
  ChevronRight,
  CircleAlert,
  Eraser,
  LoaderCircle,
  TriangleAlert,
} from "lucide-react";

import { DataCleaningGroups } from "@/src/components/import/dataCleaningGroups";
import { Button } from "@/src/components/ui/button";
import { getDictionary } from "@/src/i18n/dictionary";

type DataCleaningModalProps = {
  actions: Pick<
    ImportPageActions,
    "getDataCleaningPreview" | "getDataCleaningGroups" | "cleanCancelledLines"
  >;
  language: LanguageMode;
  onClose: (cleaned: boolean) => void;
};

type DataCleaningModalState = {
  status:
    | { phase: "loading" }
    | { phase: "ready" | "cleaning"; preview: DataCleaningPreview }
    | { phase: "done"; count: number }
    | { phase: "error"; error: string; preview?: DataCleaningPreview };
  selected?: DataCleaningGroupKind;
  /** Kinds already opened; their panels stay mounted to keep their batches. */
  visited: DataCleaningGroupKind[];
};

type Section = {
  kind: DataCleaningGroupKind;
  title: string;
  help: string;
  count: number;
};

const removableLines = (preview: DataCleaningPreview) =>
  preview.removablePositiveLines +
  preview.removableNegativeLines +
  preview.unusedBatchLines;

// Previews what data cleaning would remove, lists the batches behind each
// figure, and runs the clean once confirmed.
export class DataCleaningModal extends Component<
  DataCleaningModalProps,
  DataCleaningModalState
> {
  state: DataCleaningModalState = {
    status: { phase: "loading" },
    visited: [],
  };
  private dialogRef = createRef<HTMLDialogElement>();
  private mounted = false;

  componentDidMount() {
    this.mounted = true;
    this.dialogRef.current?.showModal();
    void this.props.actions.getDataCleaningPreview().then((result) => {
      if (!this.mounted) return;
      this.setState({
        status: result.ok
          ? { phase: "ready", preview: result.preview }
          : { phase: "error", error: result.error },
      });
    });
  }

  componentWillUnmount() {
    this.mounted = false;
    this.dialogRef.current?.close();
  }

  private format(value: number) {
    return value.toLocaleString(
      this.props.language === "th" ? "th-TH" : "en-US",
      { maximumFractionDigits: 0 },
    );
  }

  private getPreview() {
    const { status } = this.state;

    return "preview" in status ? status.preview : undefined;
  }

  private isBusy() {
    const { phase } = this.state.status;

    return phase === "loading" || phase === "cleaning";
  }

  private getSections(preview: DataCleaningPreview | undefined): Section[] {
    if (!preview) return [];
    const { sections } = getDictionary(this.props.language).pages.import
      .cleaning;
    const counts: Record<DataCleaningGroupKind, number> = {
      fullyCancelled: preview.fullyCancelledGroups,
      partiallyCancelled:
        preview.groupsWithCancellations - preview.fullyCancelledGroups,
      uncancelled: preview.duplicateGroups - preview.groupsWithCancellations,
    };

    return (Object.keys(counts) as DataCleaningGroupKind[])
      .map((kind) => ({ kind, ...sections[kind], count: counts[kind] }))
      .filter((section) => section.count > 0);
  }

  private clean = async (preview: DataCleaningPreview) => {
    this.setState({ status: { phase: "cleaning", preview } });
    const result = await this.props.actions.cleanCancelledLines();

    if (!this.mounted) return;
    this.setState({
      status: result.ok
        ? { phase: "done", count: result.count }
        : { phase: "error", error: result.error, preview },
    });
  };

  private close = () => {
    const { status } = this.state;

    this.props.onClose(status.phase === "done" && status.count > 0);
  };

  private selectKind(kind: DataCleaningGroupKind) {
    this.setState(({ visited }) => ({
      selected: kind,
      visited: visited.includes(kind) ? visited : [...visited, kind],
    }));
  }

  private renderSummary(preview: DataCleaningPreview) {
    const t = getDictionary(this.props.language).pages.import.cleaning;
    const format = (value: number) => this.format(value);
    const removable = removableLines(preview);
    const rows = [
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
      [t.withCancellations, t.groups(format(preview.groupsWithCancellations))],
      [
        t.fullyCancelled,
        t.groupLines(
          format(preview.fullyCancelledGroups),
          format(preview.fullyCancelledLines),
        ),
      ],
      [t.paired, t.lines(format(preview.pairedLines))],
      [t.unused, t.lines(format(preview.unusedBatchLines))],
    ];

    return (
      <>
        <dl className="divide-y divide-separator/70 rounded-xl border border-separator/70 text-sm">
          {rows.map(([label, value]) => (
            <div
              key={label}
              className="flex items-center justify-between gap-4 px-4 py-2.5"
            >
              <dt className="text-muted">{label}</dt>
              <dd className="text-right font-semibold tabular-nums">{value}</dd>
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
      </>
    );
  }

  private renderSectionNav(
    sections: Section[],
    selectedKind?: DataCleaningGroupKind,
  ) {
    const t = getDictionary(this.props.language).pages.import.cleaning;

    if (!sections.length) return null;

    return (
      <nav aria-label={t.batches} className="flex flex-col gap-2">
        <h3 className="text-sm font-bold">{t.batches}</h3>
        {sections.map(({ kind, title, help, count }) => (
          <button
            key={kind}
            aria-current={kind === selectedKind ? "true" : undefined}
            className="flex items-center gap-3 rounded-xl border border-separator/70 px-4 py-3 text-left hover:bg-surface-secondary aria-[current=true]:border-accent aria-[current=true]:bg-accent-soft"
            type="button"
            onClick={() => this.selectKind(kind)}
          >
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-semibold">{title}</span>
              <span className="block text-xs text-muted">{help}</span>
            </span>
            <span className="shrink-0 text-sm font-semibold tabular-nums">
              {t.groups(this.format(count))}
            </span>
            <ChevronRight className="shrink-0 text-muted" size={16} />
          </button>
        ))}
      </nav>
    );
  }

  private renderFooter(preview: DataCleaningPreview | undefined) {
    const t = getDictionary(this.props.language).pages.import.cleaning;
    const { status } = this.state;
    const removable = preview ? removableLines(preview) : 0;

    return (
      <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-separator/70 px-6 py-4">
        <div className="min-w-0 flex-1 text-sm">
          {status.phase === "cleaning" ? (
            <p className="flex items-center gap-2 font-semibold" role="status">
              <LoaderCircle className="animate-spin text-accent" size={18} />
              {t.cleaning}
            </p>
          ) : null}
          {status.phase === "done" ? (
            <p className="flex items-center gap-2 font-semibold" role="status">
              <CheckCircle2 className="text-success" size={18} />
              {t.done(this.format(status.count))}
            </p>
          ) : null}
          {status.phase === "error" ? (
            <p
              className="flex items-start gap-2 break-words text-danger"
              role="alert"
            >
              <CircleAlert className="mt-0.5 shrink-0" size={18} />
              {t.failed}: {status.error}
            </p>
          ) : null}
          {status.phase === "ready" && removable > 0 ? (
            <p className="text-xs text-muted">{t.warning}</p>
          ) : null}
        </div>
        <div className="flex gap-3">
          <Button
            borderRadius="xl"
            isDisabled={this.isBusy()}
            type="button"
            variant="outline"
            onClick={this.close}
          >
            {t.close}
          </Button>
          {preview && removable > 0 && status.phase !== "cleaning" ? (
            <Button
              borderRadius="xl"
              className="font-bold"
              type="button"
              variant="danger"
              onClick={() => this.clean(preview)}
            >
              <Eraser size={16} />
              {t.clean(this.format(removable))}
            </Button>
          ) : null}
        </div>
      </footer>
    );
  }

  render() {
    const { actions, language } = this.props;
    const { status, visited } = this.state;
    const t = getDictionary(language).pages.import.cleaning;
    const preview = this.getPreview();
    const sections = this.getSections(preview);
    const selectedKind = this.state.selected ?? sections[0]?.kind;

    return (
      <dialog
        ref={this.dialogRef}
        aria-labelledby="data-cleaning-title"
        className="m-auto flex h-[min(92vh,52rem)] w-[min(96vw,80rem)] flex-col overflow-hidden rounded-2xl border border-separator bg-surface p-0 text-foreground shadow-2xl backdrop:bg-black/50"
        onCancel={(event) => {
          event.preventDefault();
          if (!this.isBusy()) this.close();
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
            {status.phase === "loading" ? (
              <p
                className="flex items-center gap-3 font-semibold"
                role="status"
              >
                <LoaderCircle className="animate-spin text-accent" size={22} />
                {t.loading}
              </p>
            ) : null}
            {preview ? this.renderSummary(preview) : null}
            {this.renderSectionNav(sections, selectedKind)}
          </aside>

          <section className="flex min-h-0 flex-col p-6 lg:overflow-y-auto">
            {sections.map(({ kind, title, help, count }) =>
              kind === selectedKind || visited.includes(kind) ? (
                <DataCleaningGroups
                  key={kind}
                  description={help}
                  getDataCleaningGroups={actions.getDataCleaningGroups}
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
                {status.phase === "loading" ? t.loading : t.nothing}
              </p>
            ) : null}
          </section>
        </div>

        {this.renderFooter(preview)}
      </dialog>
    );
  }
}
