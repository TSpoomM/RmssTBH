import { describe, expect, it } from "vitest";

import { sameProps, sameValue } from "@/src/lib/sameProps";

describe("sameValue", () => {
  it("compares data by value", () => {
    expect(
      sameValue(
        { series: [{ name: "a", data: [1, null, 3] }], height: 360 },
        { series: [{ name: "a", data: [1, null, 3] }], height: 360 },
      ),
    ).toBe(true);
    expect(sameValue([1, 2], [1, 2, 3])).toBe(false);
    expect(sameValue({ a: 1 }, { a: 1, b: undefined })).toBe(false);
    expect(sameValue(new Date(5), new Date(5))).toBe(true);
    expect(sameValue(Number.NaN, Number.NaN)).toBe(true);
  });

  it("counts a function or element the same only when it is the same one", () => {
    const format = (value: number) => String(value);

    expect(sameProps({ format }, { format })).toBe(true);
    expect(
      sameProps(
        { format: (value: number) => String(value) },
        { format: (value: number) => String(value) },
      ),
    ).toBe(false);
    expect(
      sameValue(
        { $$typeof: Symbol.for("react.element") },
        {
          $$typeof: Symbol.for("react.element"),
        },
      ),
    ).toBe(false);
  });
});
