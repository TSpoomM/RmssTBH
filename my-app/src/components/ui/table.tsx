"use client";

import { Component, type ComponentPropsWithoutRef } from "react";
import clsx from "clsx";

/*
 * The app's table parts. Every table is built from these rather than bare
 * <table> elements, so what all tables share is set here: a table that is
 * wider than its box scrolls inside it, and a sticky header stays on top.
 * Each part takes the element's own props (className, colSpan, ...), so a
 * table keeps its own look. `DataTable` (dataTable.tsx) is built on them
 * and adds sorting.
 */

type TableProps = ComponentPropsWithoutRef<"table"> & {
  /** Classes for the box around the table, which scrolls sideways. */
  wrapperClassName?: string;
  /** Leaves out the scrolling box, where one around the table scrolls. */
  bare?: boolean;
};

export class Table extends Component<TableProps> {
  render() {
    const { wrapperClassName, bare, ...props } = this.props;

    return bare ? (
      <table {...props} />
    ) : (
      <div className={clsx("min-w-0 overflow-x-auto", wrapperClassName)}>
        <table {...props} />
      </div>
    );
  }
}

type TableHeadProps = ComponentPropsWithoutRef<"thead"> & {
  /** Keeps the header in view while the rows scroll under it. */
  sticky?: boolean;
};

export class TableHead extends Component<TableHeadProps> {
  render() {
    const { sticky, className, ...props } = this.props;

    return (
      <thead
        className={clsx(sticky && "sticky top-0 z-[1]", className)}
        {...props}
      />
    );
  }
}

export class TableBody extends Component<ComponentPropsWithoutRef<"tbody">> {
  render() {
    return <tbody {...this.props} />;
  }
}

export class TableFoot extends Component<ComponentPropsWithoutRef<"tfoot">> {
  render() {
    return <tfoot {...this.props} />;
  }
}

export class TableRow extends Component<ComponentPropsWithoutRef<"tr">> {
  render() {
    return <tr {...this.props} />;
  }
}

export class TableHeaderCell extends Component<ComponentPropsWithoutRef<"th">> {
  render() {
    return <th {...this.props} />;
  }
}

export class TableCell extends Component<ComponentPropsWithoutRef<"td">> {
  render() {
    return <td {...this.props} />;
  }
}
