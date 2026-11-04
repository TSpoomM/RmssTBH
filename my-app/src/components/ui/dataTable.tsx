"use client";

import { Component, type ReactNode } from "react";
import clsx from "clsx";

import { Button } from "@/src/components/ui/button";

export type TableSort = {
  key: string;
  direction: "ascending" | "descending";
};

export type DataTableColumn<T> = {
  key: string;
  label: ReactNode;
  sortValue: (row: T) => number | string | null | undefined;
  render: (row: T, index: number) => ReactNode;
  align?: "left" | "center" | "right";
  headerClassName?: string;
  cellClassName?: string;
};

type DataTableProps<T> = {
  rows: T[];
  columns: DataTableColumn<T>[];
  rowKey: (row: T, index: number) => string;
  minWidth?: number;
  rowLimit?: number;
  className?: string;
  defaultHeaderClassName?: string;
  defaultCellClassName?: string;
};

export class TableRows {
  static nextSort(sort: TableSort | null, key: string): TableSort | null {
    if (sort?.key === key) {
      return sort.direction === "ascending"
        ? null
        : { key, direction: "ascending" };
    }

    return { key, direction: "descending" };
  }

  static sort<T>(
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

  static select<T>(
    rows: T[],
    sort: TableSort | null,
    getValue: (row: T, key: string) => number | string | null | undefined,
    limit?: number,
  ): T[] {
    const sortedRows = this.sort(rows, sort, getValue);

    return limit === undefined ? sortedRows : sortedRows.slice(0, limit);
  }
}

export class DataTable<T> extends Component<
  DataTableProps<T>,
  { sort: TableSort | null }
> {
  state: { sort: TableSort | null } = { sort: null };

  private handleSort = (key: string) => {
    this.setState((state) => ({ sort: TableRows.nextSort(state.sort, key) }));
  };

  render() {
    const {
      rows,
      columns,
      rowKey,
      minWidth,
      rowLimit,
      className,
      defaultHeaderClassName,
      defaultCellClassName,
    } = this.props;
    const visibleRows = TableRows.select(
      rows,
      this.state.sort,
      (row, key) =>
        columns.find((column) => column.key === key)?.sortValue(row),
      rowLimit,
    );

    return (
      <div className="min-w-0 overflow-x-auto">
        <table
          className={clsx(
            "w-full border-collapse text-left",
            className ?? "text-sm",
          )}
          style={minWidth ? { minWidth } : undefined}
        >
          <thead>
            <tr className="bg-[var(--table-header)] text-[var(--table-header-foreground)]">
              {columns.map((column) => {
                const direction =
                  this.state.sort?.key === column.key
                    ? this.state.sort.direction
                    : undefined;

                return (
                  <th
                    key={column.key}
                    aria-sort={direction ?? "none"}
                    className={clsx(
                      "border border-separator font-bold",
                      defaultHeaderClassName ?? "px-3 py-2",
                      column.headerClassName,
                    )}
                  >
                    <Button.Native
                      className={clsx(
                        "flex w-full items-center gap-1.5 text-inherit hover:opacity-80 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-current",
                        column.align === "center"
                          ? "justify-center text-center"
                          : column.align === "right"
                            ? "justify-end text-right"
                            : "justify-start text-left",
                      )}
                      type="button"
                      onClick={() => this.handleSort(column.key)}
                    >
                      <span>{column.label}</span>
                      <span aria-hidden="true" className="text-xs opacity-80">
                        {direction === "ascending"
                          ? "↑"
                          : direction === "descending"
                            ? "↓"
                            : "↕"}
                      </span>
                    </Button.Native>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {visibleRows.map((row, index) => (
              <tr
                key={rowKey(row, index)}
                className={
                  index % 2 === 0 ? "bg-surface-secondary/60" : "bg-surface"
                }
              >
                {columns.map((column) => (
                  <td
                    key={column.key}
                    className={clsx(
                      "border border-separator",
                      defaultCellClassName ?? "px-3 py-2",
                      column.cellClassName,
                    )}
                  >
                    {column.render(row, index)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }
}
