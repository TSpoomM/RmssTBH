// @vitest-environment jsdom
import type { ComponentProps } from "react";

import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { CanvasToolbar } from "@/src/components/pages/analysis/canvas/toolbar";

const actions = () => ({
  onAddChart: vi.fn(),
  onEditChart: vi.fn(),
  onAddText: vi.fn(),
  onChangeText: vi.fn(),
  onTheme: vi.fn(),
  onArrangeAll: vi.fn(),
  onOpen: vi.fn(),
  onDuplicate: vi.fn(),
  onToFront: vi.fn(),
  onMoveToPage: vi.fn(),
  onRemove: vi.fn(),
  onDeselect: vi.fn(),
  onFold: vi.fn(),
});

const toolbar = (
  props: Partial<ComponentProps<typeof CanvasToolbar>> = {},
  handlers = actions(),
) => {
  render(
    <CanvasToolbar
      canAddChart
      canAddText
      canvas={{ texts: [], pages: 2, theme: "forest" }}
      isFolded={false}
      language="en"
      page={0}
      pages={2}
      selected={null}
      selectedPage={0}
      {...handlers}
      {...props}
    />,
  );

  return handlers;
};

describe("CanvasToolbar", () => {
  afterEach(cleanup);

  it("says how to select something when nothing is", () => {
    toolbar();
    expect(screen.getByText(/Click to select/)).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Duplicate" })).toBeNull();
  });

  it("acts on the selected chart", async () => {
    const handlers = toolbar({ selected: { kind: "chart", index: 2 } });

    await userEvent.click(screen.getByRole("button", { name: "Duplicate" }));
    await userEvent.click(screen.getByRole("button", { name: "Edit chart" }));
    await userEvent.click(screen.getByRole("button", { name: "Delete" }));
    expect(handlers.onDuplicate).toHaveBeenCalledWith({
      kind: "chart",
      index: 2,
    });
    expect(handlers.onEditChart).toHaveBeenCalledWith(2);
    expect(handlers.onRemove).toHaveBeenCalledWith({ kind: "chart", index: 2 });
  });

  it("adds a chart to the current page, unless the page is full", async () => {
    const handlers = toolbar({ page: 1 });

    await userEvent.click(screen.getByRole("button", { name: "Chart" }));
    expect(handlers.onAddChart).toHaveBeenCalledWith(1);
    cleanup();
    toolbar({ canAddChart: false });
    expect(
      screen.getByRole("button", { name: "Chart" }).hasAttribute("disabled") ||
        screen
          .getByRole("button", { name: "Chart" })
          .getAttribute("aria-disabled") === "true",
    ).toBe(true);
  });

  it("folds to one row with a way back", async () => {
    const handlers = toolbar({ isFolded: true });

    expect(screen.queryByRole("button", { name: "Chart" })).toBeNull();
    await userEvent.click(screen.getByRole("button", { name: /Show tools/ }));
    expect(handlers.onFold).toHaveBeenCalledWith(false);
  });
});
