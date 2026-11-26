// @vitest-environment jsdom
import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { RolesPageView } from "@/src/components/pages/roles/pageView";

const assignments = [
  {
    fsId: "1",
    userName: "boss",
    name: "Boss",
    role: "superAdmin" as const,
    fromEnv: true,
    updatedBy: "",
    updatedAt: null,
  },
  {
    fsId: "2",
    userName: "me",
    name: "Me",
    role: "superAdmin" as const,
    fromEnv: false,
    updatedBy: "1",
    updatedAt: "2026-11-01T00:00:00.000Z",
  },
  {
    fsId: "3",
    userName: "ann",
    name: "Ann",
    role: "admin" as const,
    fromEnv: false,
    updatedBy: "2",
    updatedAt: "2026-11-02T00:00:00.000Z",
  },
];

const view = () =>
  render(
    <RolesPageView
      accounts={assignments.map(({ fsId, userName, name }) => ({
        fsId,
        userName,
        name,
      }))}
      actions={{ setUserRole: vi.fn() }}
      assignments={assignments}
      currentFsId="2"
      isTableMissing={false}
      language="en"
    />,
  );

const rowOf = (name: string) =>
  screen.getAllByRole("row").find((row) => row.textContent?.includes(name))!;

describe("RolesPageView", () => {
  afterEach(cleanup);

  it("lists super admins first, then admins", () => {
    view();
    const order = screen
      .getAllByRole("row")
      .slice(1)
      // The name, before the username and id beside it.
      .map(
        (row) =>
          within(row).getAllByRole("cell")[0].querySelector("span")
            ?.textContent,
      );

    expect(order).toEqual(["Boss", "Me", "Ann"]);
  });

  it("lets a role be changed in place, but not one's own or SUPER_ADMIN_IDS'", () => {
    view();
    // A picker for Ann; a plain badge for oneself and for Boss.
    expect(within(rowOf("Ann")).queryByRole("button")).not.toBeNull();
    expect(within(rowOf("Me")).queryByRole("button")).toBeNull();
    expect(within(rowOf("Boss")).queryByRole("button")).toBeNull();
    expect(
      within(rowOf("Boss")).getByText("Set in SUPER_ADMIN_IDS"),
    ).toBeTruthy();
    expect(within(rowOf("Me")).getByText("You")).toBeTruthy();
  });

  it("warns when the roles table is missing", () => {
    render(
      <RolesPageView
        isTableMissing
        accounts={[]}
        actions={{ setUserRole: vi.fn() }}
        assignments={[]}
        currentFsId="2"
        language="en"
      />,
    );
    expect(screen.getByText(/tb_user_roles table is missing/)).toBeTruthy();
  });
});
