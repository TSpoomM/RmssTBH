"use client";

import type { ReactNode } from "react";

export type TableSort = {
  key: string;
  direction: "ascending" | "descending";
};

export const nextTableSort = (sort: TableSort | null, key: string): TableSort | null => {
  if (sort?.key === key) {
    if (sort.direction === "ascending") return null;
    return { key, direction: "ascending" };
  }

  return { key, direction: "descending" };
};

export function sortTableRows<T>(
  rows: T[],
  sort: TableSort | null,
  getValue: (row: T, key: string) => number | string | null | undefined,
): T[] {
  if (!sort) return rows;

  return [...rows].sort((first, second) => {
    const firstValue = getValue(first, sort.key);
    const secondValue = getValue(second, sort.key);
    if (firstValue == null) return secondValue == null ? 0 : 1;
    if (secondValue == null) return -1;

    const comparison =
      typeof firstValue === "number" && typeof secondValue === "number"
        ? firstValue - secondValue
        : String(firstValue).localeCompare(String(secondValue), "th");

    return sort.direction === "ascending" ? comparison : -comparison;
  });
}

export function SortableTableHeader({
  label,
  sortKey,
  sort,
  onSort,
  className,
  align = "left",
}: {
  label: ReactNode;
  sortKey: string;
  sort: TableSort | null;
  onSort: (key: string) => void;
  className: string;
  align?: "left" | "center" | "right";
}) {
  const direction = sort?.key === sortKey ? sort.direction : undefined;

  return (
    <th aria-sort={direction ?? "none"} className={className}>
      <button
        className={`flex w-full items-center gap-1.5 text-inherit hover:opacity-80 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-current ${
          align === "center"
            ? "justify-center text-center"
            : align === "right"
              ? "justify-end text-right"
              : "justify-start text-left"
        }`}
        type="button"
        onClick={() => onSort(sortKey)}
      >
        <span>{label}</span>
        <span aria-hidden="true" className="text-xs opacity-80">
          {direction === "ascending" ? "↑" : direction === "descending" ? "↓" : "↕"}
        </span>
      </button>
    </th>
  );
}
