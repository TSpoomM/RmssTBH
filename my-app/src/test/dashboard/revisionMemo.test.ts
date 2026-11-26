import { afterEach, describe, expect, it, vi } from "vitest";

import {
  forgetMaterialRevision,
  rememberedRevision,
} from "@/src/core/services/dashboard/revisionMemo";

describe("rememberedRevision", () => {
  afterEach(() => {
    vi.useRealTimers();
    forgetMaterialRevision();
  });

  it("reads once for requests a moment apart", async () => {
    const read = vi.fn(async () => "r1");

    expect(await rememberedRevision(read)).toBe("r1");
    expect(await rememberedRevision(read)).toBe("r1");
    expect(read).toHaveBeenCalledTimes(1);
  });

  it("reads again after a few seconds", async () => {
    vi.useFakeTimers();
    const read = vi.fn(async () => "r");

    await rememberedRevision(read);
    vi.advanceTimersByTime(6_000);
    await rememberedRevision(read);
    expect(read).toHaveBeenCalledTimes(2);
  });

  it("reads again at once after the imports change here", async () => {
    const read = vi
      .fn<() => Promise<string>>()
      .mockResolvedValueOnce("before")
      .mockResolvedValueOnce("after");

    expect(await rememberedRevision(read)).toBe("before");
    forgetMaterialRevision();
    expect(await rememberedRevision(read)).toBe("after");
  });

  it("does not keep a failed read", async () => {
    const read = vi
      .fn<() => Promise<string>>()
      .mockRejectedValueOnce(new Error("down"))
      .mockResolvedValueOnce("ok");

    await expect(rememberedRevision(read)).rejects.toThrow("down");
    expect(await rememberedRevision(read)).toBe("ok");
  });
});
