import { beforeEach, describe, expect, it, vi } from "vitest";

// No database: the grade rows below are made up.
const db = vi.hoisted(() => ({
  query: vi.fn(),
  connection: {
    beginTransaction: vi.fn(),
    query: vi.fn(),
    commit: vi.fn(),
    rollback: vi.fn(),
    release: vi.fn(),
  },
}));
const factories = vi.hoisted(() => vi.fn());
// Whether the signed-in user may change grades (an admin).
const access = vi.hoisted(() => ({ canManage: true }));

vi.mock("@/src/lib/db", () => ({
  dbPool: { query: db.query, getConnection: async () => db.connection },
}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/src/lib/auth/access", () => ({
  hasPermission: async () => access.canManage,
}));
vi.mock("@/src/lib/activity", () => ({ logActivity: async () => {} }));
vi.mock("@/src/core/services/dashboard/purchasing", () => ({
  PurchasingSummaryService: class {
    getFilterOptions = factories;
  },
}));

import {
  CustomerGradeService,
  DuplicateGradeError,
  limitColumn,
} from "@/src/core/services/storage/customerGrades";
import { saveCustomerGrade } from "@/src/app/(pages)/storage/actions";

beforeEach(() => {
  access.canManage = true;
  db.query.mockReset();
  db.connection.query.mockReset();
  factories.mockResolvedValue({
    factories: [
      { value: "H1", label: "Hatyai (H1)" },
      { value: "H2", label: "Yala (H2)" },
    ],
  });
});

describe("CustomerGradeService", () => {
  it("names a limit column by its bound", () => {
    expect(limitColumn({ key: "pri", bound: "min" })).toBe("pri_min");
    expect(limitColumn({ key: "mv", bound: "max" })).toBe("mv_max");
  });

  it("reads each grade's limits, skipping empty ones", async () => {
    db.query.mockResolvedValueOnce([
      [
        {
          id: 4,
          customer: "Acme",
          grade: "STR20",
          factoryCodes: "H1,H2",
          priorities: "mv,p0,pri",
          p0_min: 30,
          pri_min: null,
          mv_min: 50,
          mv_max: "60",
          dirt_max: "0.05",
          ash_max: null,
          pri_tol: "3",
          mv_tol: null,
          dirt_tol: "0",
        },
      ],
    ]);

    expect(await new CustomerGradeService().list()).toEqual([
      {
        id: 4,
        customer: "Acme",
        grade: "STR20",
        factoryCodes: ["H1", "H2"],
        priorities: ["mv", "p0", "pri"],
        limits: [
          { key: "p0", bound: "min", value: 30 },
          { key: "mv", bound: "min", value: 50 },
          { key: "mv", bound: "max", value: 60 },
          { key: "dirt", bound: "max", value: 0.05 },
        ],
        // Only a tolerance above zero is kept.
        tolerances: { pri: 3 },
      },
    ]);
  });

  it("reports a repeated grade name", async () => {
    db.connection.query.mockRejectedValueOnce(
      Object.assign(new Error("dup"), { code: "ER_DUP_ENTRY" }),
    );

    await expect(
      new CustomerGradeService().save({
        customer: "Acme",
        grade: "STR20",
        factoryCodes: ["H2"],
        limits: [],
        tolerances: {},
        priorities: [],
      }),
    ).rejects.toBeInstanceOf(DuplicateGradeError);
    expect(db.connection.rollback).toHaveBeenCalled();
  });
});

describe("saveCustomerGrade", () => {
  const input = {
    customer: "  Acme ",
    grade: "STR20",
    factoryCodes: ["H2", "H1", "H2"],
    limits: [{ key: "pri" as const, bound: "min" as const, value: 70 }],
    tolerances: { pri: 2 },
    priorities: ["mv" as const, "p0" as const, "zz" as "p0", "mv" as const],
  };

  it("saves trimmed names, the limits in table order and each factory once", async () => {
    db.connection.query
      .mockResolvedValueOnce([{ insertId: 7 }])
      .mockResolvedValueOnce([{}]);

    expect(await saveCustomerGrade(input, "en")).toEqual({ ok: true });
    const [[, values], [, [factoryRows]]] = db.connection.query.mock.calls;

    expect(values).toEqual([
      "Acme",
      "STR20",
      "mv,p0",
      null,
      null,
      70,
      ...Array(7).fill(null),
      // Tolerances: P0, PRI, MV, Dirt, Ash.
      null,
      2,
      null,
      null,
      null,
    ]);
    expect(factoryRows).toEqual([
      [7, "H2"],
      [7, "H1"],
    ]);
    expect(db.connection.commit).toHaveBeenCalled();
  });

  it("refuses unknown factories, missing names and bad limits", async () => {
    expect(
      await saveCustomerGrade({ ...input, factoryCodes: ["H2", "ZZ"] }, "en"),
    ).toMatchObject({ ok: false });
    expect(
      await saveCustomerGrade({ ...input, factoryCodes: [] }, "en"),
    ).toMatchObject({ ok: false });
    expect(await saveCustomerGrade({ ...input, customer: " " }, "en")).toEqual({
      ok: false,
      error: "Enter a customer name",
    });
    expect(
      await saveCustomerGrade(
        {
          ...input,
          limits: [{ key: "pri", bound: "min", value: Number.NaN }],
        },
        "en",
      ),
    ).toMatchObject({ ok: false });
    expect(
      await saveCustomerGrade({ ...input, tolerances: { pri: -1 } }, "en"),
    ).toEqual({ ok: false, error: "Each ± must be a number of 0 or more" });
    expect(db.connection.query).not.toHaveBeenCalled();
  });

  it("turns a repeated grade into a message", async () => {
    db.connection.query.mockRejectedValueOnce(
      Object.assign(new Error("dup"), { code: "ER_DUP_ENTRY" }),
    );

    expect(await saveCustomerGrade(input, "en")).toEqual({
      ok: false,
      error: "This customer already has a grade with this name",
    });
  });

  it("refuses a user who is not an admin, before touching anything", async () => {
    access.canManage = false;
    factories.mockClear();

    expect(await saveCustomerGrade(input, "en")).toEqual({
      ok: false,
      error: "Only admins can change customer grades",
    });
    expect(factories).not.toHaveBeenCalled();
    expect(db.connection.query).not.toHaveBeenCalled();
  });
});
