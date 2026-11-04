"use client";

import type { Dictionary } from "@/src/i18n/dictionary";

import { Component } from "react";
import clsx from "clsx";
import {
  Check,
  LoaderCircle,
  RotateCcw,
  SlidersHorizontal,
  Undo2,
} from "lucide-react";

import { Button } from "@/src/components/ui/button";

type FilterShellDictionary = Dictionary["filterShell"];

export class FilterHeader extends Component<{
  activeCount: number;
  isResetDisabled: boolean;
  onReset: () => void;
  t: FilterShellDictionary;
}> {
  render() {
    const { activeCount, isResetDisabled, onReset, t } = this.props;

    return (
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="grid size-10 place-items-center rounded-xl bg-accent-soft text-accent">
            <SlidersHorizontal size={20} strokeWidth={2.2} />
          </span>
          <div>
            <p className="text-base font-bold leading-tight text-foreground">
              {t.header.title}
            </p>
            <p className="text-xs text-muted sm:text-sm">
              {activeCount > 0
                ? t.header.activeCount(activeCount)
                : t.header.noFilter}
            </p>
          </div>
        </div>
        <Button
          bordered
          borderColor="separator"
          borderRadius="lg"
          className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg border border-separator px-3 text-sm font-semibold text-muted transition-colors hover:border-danger hover:text-danger disabled:opacity-40"
          isDisabled={isResetDisabled}
          type="button"
          variant="outline"
          onClick={onReset}
        >
          <RotateCcw size={15} />
          <span className="hidden sm:inline">{t.header.reset}</span>
        </Button>
      </div>
    );
  }
}

export class FilterActions extends Component<{
  isDirty: boolean;
  isPending: boolean;
  onApply: () => void;
  onDiscard: () => void;
  t: FilterShellDictionary;
}> {
  render() {
    const { isDirty, isPending, onApply, onDiscard, t } = this.props;

    return (
      <div className="ml-auto flex w-full items-center justify-end gap-2 pt-1 sm:w-auto sm:pt-0">
        {isDirty ? (
          <span className="mr-1 hidden text-xs font-semibold text-warning md:inline">
            {t.dirtyHint}
          </span>
        ) : null}
        <Button
          bordered
          borderColor="separator"
          borderRadius="xl"
          className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-separator px-4 text-sm font-semibold text-muted transition-colors hover:text-foreground disabled:opacity-40"
          isDisabled={isPending || !isDirty}
          type="button"
          variant="outline"
          onClick={onDiscard}
        >
          <Undo2 size={16} />
          {t.discard}
        </Button>
        <Button
          borderRadius="xl"
          className={clsx(
            "inline-flex h-10 items-center gap-1.5 rounded-xl px-5 text-sm font-bold shadow-sm transition-colors disabled:cursor-not-allowed disabled:opacity-40",
            isDirty
              ? "bg-accent text-accent-foreground hover:bg-accent-hover"
              : "bg-surface-tertiary text-muted",
          )}
          isDisabled={isPending || !isDirty}
          type="button"
          variant="primary"
          onClick={onApply}
        >
          {isPending ? (
            <LoaderCircle className="animate-spin" size={16} />
          ) : (
            <Check size={16} strokeWidth={2.6} />
          )}
          {t.apply}
        </Button>
      </div>
    );
  }
}

export class FilterProgressBar extends Component<Record<string, never>> {
  render() {
    return (
      <span
        aria-hidden
        className="absolute inset-x-0 bottom-0 h-1 overflow-hidden bg-accent-soft"
      >
        <span className="block h-full w-1/3 animate-[filter-progress_1.1s_ease-in-out_infinite] rounded-full bg-accent" />
      </span>
    );
  }
}

export class FilterLoadingToast extends Component<{
  t: FilterShellDictionary;
}> {
  render() {
    const { t } = this.props;

    return (
      <div
        className="fixed inset-x-0 bottom-6 z-50 flex justify-center px-4"
        role="status"
      >
        <span className="inline-flex items-center gap-2.5 rounded-full bg-[var(--sidebar)] px-5 py-3 text-sm font-semibold text-[var(--sidebar-foreground)] shadow-xl">
          <LoaderCircle className="animate-spin" size={18} />
          {t.loadingToast}
        </span>
      </div>
    );
  }
}
