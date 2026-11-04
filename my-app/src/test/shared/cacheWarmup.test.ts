import { afterEach, describe, expect, it, vi } from "vitest";

import { warmDashboardCache } from "../../lib/cacheWarmup";

const pageCount = 7;

describe("warmDashboardCache", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("does nothing outside production", () => {
    const fetch = vi.fn();

    vi.stubGlobal("fetch", fetch);
    warmDashboardCache();
    expect(fetch).not.toHaveBeenCalled();
  });

  it("loads each page in turn and queues one more pass when called again", async () => {
    const fetch = vi.fn(async (url: string) => {
      void url;

      return new Response("ok");
    });

    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("PORT", "5000");
    vi.stubGlobal("fetch", fetch);

    warmDashboardCache();
    warmDashboardCache();
    warmDashboardCache();
    await vi.waitFor(() => expect(fetch).toHaveBeenCalledTimes(pageCount * 2));
    await new Promise((resolve) => setTimeout(resolve, 20));

    expect(fetch).toHaveBeenCalledTimes(pageCount * 2);
    expect(fetch.mock.calls[0][0]).toBe("http://127.0.0.1:5000/purchasing");
  });

  it("keeps going when a page fails", async () => {
    const fetch = vi.fn(async () => {
      throw new Error("down");
    });

    vi.stubEnv("NODE_ENV", "production");
    vi.stubGlobal("fetch", fetch);
    vi.spyOn(console, "warn").mockImplementation(() => {});

    warmDashboardCache();
    await vi.waitFor(() => expect(fetch).toHaveBeenCalledTimes(pageCount));
  });
});
