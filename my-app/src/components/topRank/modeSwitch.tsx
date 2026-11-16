"use client";

import type { LanguageMode } from "@/src/lib/navigation";

import { Component } from "react";
import Link from "next/link";
import clsx from "clsx";

import { getDictionary } from "@/src/i18n/dictionary";
import { topRankOptions, type TopRank } from "@/src/lib/dashboard/rank";

export class TopRankModeSwitch extends Component<{
  language: LanguageMode;
  rank: TopRank;
  searchParams: Record<string, string | string[] | undefined>;
}> {
  private getHref(selectedRank: TopRank) {
    const params = new URLSearchParams();

    Object.entries(this.props.searchParams).forEach(([key, value]) => {
      for (const entry of Array.isArray(value)
        ? value
        : value === undefined
          ? []
          : [value]) {
        params.append(key, entry);
      }
    });
    params.delete("rank");
    if (selectedRank !== 10) params.set("rank", String(selectedRank));

    return `/top-vendors${params.size ? `?${params}` : ""}`;
  }

  render() {
    const { language, rank } = this.props;
    const t = getDictionary(language).topRanking;

    return (
      <div
        aria-label={t.rankSelectLabel}
        className="inline-flex max-w-full overflow-x-auto rounded-xl border border-separator bg-surface-secondary p-1"
        role="group"
      >
        {topRankOptions.map((option) => (
          <Link
            key={option}
            aria-current={rank === option ? "page" : undefined}
            className={clsx(
              "inline-flex h-9 shrink-0 items-center justify-center rounded-lg px-4 text-center text-sm font-bold transition-colors",
              rank === option
                ? "bg-accent text-accent-foreground shadow-sm"
                : "text-muted hover:bg-accent-soft hover:text-accent",
            )}
            href={this.getHref(option)}
            prefetch={false}
            scroll={false}
          >
            {t.rankOption(option)}
          </Link>
        ))}
      </div>
    );
  }
}
