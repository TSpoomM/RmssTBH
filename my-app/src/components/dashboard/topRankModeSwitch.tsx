"use client";

import { useRouter } from "next/navigation";
import clsx from "clsx";
import { getDictionary } from "@/src/i18n/dictionary";
import type { LanguageMode } from "@/src/lib/navigation";
import { topRankOptions, type TopRank } from "@/src/lib/topRank";

export function TopRankModeSwitch({
  language,
  rank,
}: {
  language: LanguageMode;
  rank: TopRank;
}) {
  const router = useRouter();
  const t = getDictionary(language).topRanking;

  const handleChange = (selectedRank: TopRank) => {
    const url = new URL(window.location.href);

    if (selectedRank === 10) {
      url.searchParams.delete("rank");
    } else {
      url.searchParams.set("rank", String(selectedRank));
    }

    router.replace(`${url.pathname}${url.search}`, { scroll: false });
  };

  return (
    <div
      aria-label={t.rankSelectLabel}
      className="inline-flex max-w-full overflow-x-auto rounded-xl border border-separator bg-surface-secondary p-1"
      role="group"
    >
      {topRankOptions.map((option) => (
        <button
          key={option}
          aria-pressed={rank === option}
          className={clsx(
            "h-9 shrink-0 rounded-lg px-4 text-sm font-bold transition-colors",
            rank === option
              ? "bg-accent text-accent-foreground shadow-sm"
              : "text-muted hover:bg-accent-soft hover:text-accent",
          )}
          type="button"
          onClick={() => handleChange(option)}
        >
          {t.rankOption(option)}
        </button>
      ))}
    </div>
  );
}
