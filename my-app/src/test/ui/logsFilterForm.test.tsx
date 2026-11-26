// @vitest-environment jsdom
import type { AnchorHTMLAttributes } from "react";

import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("next/link", () => ({
  default: ({
    href,
    children,
    ...props
  }: AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

import { LogsFilterForm } from "@/src/components/pages/logs/filterForm";

// What the GET form sends to /logs, as the browser would.
const sent = (container: HTMLElement) =>
  Object.fromEntries(
    new FormData(container.querySelector("form") as HTMLFormElement),
  );

describe("LogsFilterForm", () => {
  afterEach(cleanup);

  it("sends the filter it was opened with", () => {
    const { container } = render(
      <LogsFilterForm
        filter={{
          userId: "1001",
          action: "auth.login",
          from: "2026-01-01",
          to: "2026-01-31",
          search: "export",
          page: 1,
        }}
        language="en"
        tab="activity"
        users={[{ id: "1001", name: "Somchai" }]}
      />,
    );

    expect(sent(container)).toMatchObject({
      user: "1001",
      action: "auth.login",
      from: "2026-01-01",
      to: "2026-01-31",
      q: "export",
    });
  });

  it("sends no filter for everyone and every type, and keeps the tab", () => {
    const { container } = render(
      <LogsFilterForm
        filter={{ page: 1, viewId: 7 }}
        language="en"
        tab="history"
        users={[]}
      />,
    );

    expect(sent(container)).toMatchObject({
      tab: "history",
      view: "7",
      user: "",
      action: "",
      from: "",
      to: "",
    });
  });
});
