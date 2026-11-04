"use client";

import type {
  ImportBatchPage,
  ImportPageActions,
} from "@/src/core/models/import/importActions.model";
import type { LanguageMode } from "@/src/lib/navigation";

import { Component } from "react";
import Link from "next/link";
import { Eraser, FileArchive, Trash2 } from "lucide-react";

import { Panel, PanelHeader } from "@/src/components/layout/panel";
import { Button } from "@/src/components/ui/button";
import { Checkbox } from "@/src/components/ui/checkbox";
import { Toast } from "@/src/components/ui/toast";
import { getDictionary } from "@/src/i18n/dictionary";

type ImportHistoryProps = {
  deleteImportBatches: ImportPageActions["deleteImportBatches"];
  /** True while an upload runs, so history cannot change under it. */
  isBusy: boolean;
  language: LanguageMode;
  list: ImportBatchPage;
  onOpenCleaning: () => void;
};

type ImportHistoryState = {
  selected: number[];
  deleting: boolean;
};

// The imported data sets, newest first, with paging and bulk delete.
export class ImportHistory extends Component<
  ImportHistoryProps,
  ImportHistoryState
> {
  state: ImportHistoryState = { selected: [], deleting: false };

  private remove = async () => {
    const { selected } = this.state;
    const t = getDictionary(this.props.language).pages.import.history;

    if (!selected.length || !window.confirm(t.confirm(selected.length))) return;
    this.setState({ deleting: true });
    try {
      const result = await this.props.deleteImportBatches(selected);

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
      this.setState({ deleting: false });
    }
  };

  private toggle(ids: number[], checked: boolean) {
    this.setState(({ selected }) => ({
      selected: checked
        ? [...new Set([...selected, ...ids])]
        : selected.filter((id) => !ids.includes(id)),
    }));
  }

  private renderPager() {
    const { language, list } = this.props;
    const t = getDictionary(language).pages.import.history;
    const isFirst = list.page <= 1;
    const isLast = list.page * list.size >= list.total;
    const pageLink = (page: number, disabled: boolean, label: string) => (
      <Link
        aria-disabled={disabled}
        className="rounded-lg border border-separator px-3 py-2 aria-disabled:opacity-40"
        href={disabled ? "#" : `/import?page=${page}`}
        onClick={(event) => {
          if (disabled) event.preventDefault();
        }}
      >
        {label}
      </Link>
    );

    return (
      <div className="flex items-center justify-between gap-3 text-sm text-muted">
        <span>
          {list.total
            ? `${(list.page - 1) * list.size + 1}–${Math.min(list.page * list.size, list.total)} / ${list.total.toLocaleString()}`
            : "0"}
        </span>
        <div className="flex gap-2">
          {pageLink(list.page - 1, isFirst, t.previous)}
          {pageLink(list.page + 1, isLast, t.next)}
        </div>
      </div>
    );
  }

  render() {
    const { isBusy, language, list, onOpenCleaning } = this.props;
    const { deleting, selected } = this.state;
    const t = getDictionary(language).pages.import.history;
    const pending = isBusy || deleting;
    const visibleIds = list.batches.map((batch) => batch.id);
    const allSelected =
      visibleIds.length > 0 && visibleIds.every((id) => selected.includes(id));
    const dateFormat = new Intl.DateTimeFormat(
      language === "th" ? "th-TH" : "en-US",
      { dateStyle: "medium", timeStyle: "short" },
    );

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
              onClick={onOpenCleaning}
            >
              <Eraser size={16} />
              {t.clean}
            </Button>
          }
          title={t.title}
        />
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Checkbox
            className="text-sm text-muted"
            isDisabled={!visibleIds.length || pending}
            isIndeterminate={
              visibleIds.some((id) => selected.includes(id)) && !allSelected
            }
            isSelected={allSelected}
            onChange={(checked) => this.toggle(visibleIds, checked)}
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
                  onChange={(checked) => this.toggle([batch.id], checked)}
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
                  {dateFormat.format(new Date(batch.createdAt))}
                </time>
              </li>
            ))}
          </ul>
        ) : (
          <p className="rounded-xl border border-separator/70 px-4 py-8 text-center text-sm text-muted">
            {t.empty}
          </p>
        )}
        {this.renderPager()}
      </Panel>
    );
  }
}
