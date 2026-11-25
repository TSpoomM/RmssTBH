import { afterEach, describe, expect, it } from "vitest";

import {
  can,
  canOpenPage,
  envSuperAdminIds,
  isRole,
} from "@/src/lib/auth/roles";

describe("can", () => {
  it("lets a user only view", () => {
    expect(can("user", "importData")).toBe(false);
    expect(can("user", "manageGrades")).toBe(false);
    expect(can("user", "manageSharedTemplates")).toBe(false);
    expect(can("user", "viewLogs")).toBe(false);
    expect(can("user", "manageRoles")).toBe(false);
  });

  it("lets an admin change data but not see logs or roles", () => {
    expect(can("admin", "importData")).toBe(true);
    expect(can("admin", "manageGrades")).toBe(true);
    expect(can("admin", "manageSharedTemplates")).toBe(true);
    expect(can("admin", "viewLogs")).toBe(false);
    expect(can("admin", "manageRoles")).toBe(false);
  });

  it("lets a super admin do everything", () => {
    expect(can("superAdmin", "importData")).toBe(true);
    expect(can("superAdmin", "viewLogs")).toBe(true);
    expect(can("superAdmin", "manageRoles")).toBe(true);
  });

  it("lets no one signed out do anything", () => {
    expect(can(null, "importData")).toBe(false);
    expect(can(undefined, "viewLogs")).toBe(false);
  });
});

describe("canOpenPage", () => {
  it("opens the dashboards to everyone signed in", () => {
    expect(canOpenPage("user", "purchasing")).toBe(true);
    expect(canOpenPage("user", "storage")).toBe(true);
    expect(canOpenPage(null, "purchasing")).toBe(false);
  });

  it("keeps the tools to their roles", () => {
    expect(canOpenPage("user", "import")).toBe(false);
    expect(canOpenPage("admin", "import")).toBe(true);
    expect(canOpenPage("admin", "logs")).toBe(false);
    expect(canOpenPage("admin", "roles")).toBe(false);
    expect(canOpenPage("superAdmin", "roles")).toBe(true);
  });
});

describe("isRole", () => {
  it("knows the three roles only", () => {
    expect(isRole("admin")).toBe(true);
    expect(isRole("superAdmin")).toBe(true);
    expect(isRole("super_admin")).toBe(false);
    expect(isRole("root")).toBe(false);
  });
});

describe("envSuperAdminIds", () => {
  afterEach(() => {
    delete process.env.SUPER_ADMIN_IDS;
  });

  it("reads the ids, comma separated", () => {
    process.env.SUPER_ADMIN_IDS = " 1001, ,1002 ";
    expect(envSuperAdminIds()).toEqual(["1001", "1002"]);
  });

  it("is empty when unset", () => {
    expect(envSuperAdminIds()).toEqual([]);
  });
});
