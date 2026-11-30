import { afterEach, describe, expect, it, vi } from "vitest";

const mock = vi.hoisted(() => ({
  fail: null as Error | null,
  language: "th" as "th" | "en",
  canImport: true,
}));

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
// The page's language, from its cookie in a real request.
vi.mock("@/src/lib/language/server", () => ({
  getServerLanguage: async () => mock.language,
}));
// The signed-in user's role, from the session and tb_user_roles.
vi.mock("@/src/lib/auth/access", () => ({
  hasPermission: async () => mock.canImport,
}));
vi.mock("@/src/core/services/import/materials", () => ({
  MaterialImportService: class {
    async importFile(
      _file: File,
      _name: string,
      onProgress: (event: unknown) => void,
    ) {
      onProgress({ stage: "reading", percent: 20 });
      onProgress({ stage: "validating", percent: 35 });
      onProgress({
        stage: "saving",
        percent: 40,
        processedRows: 0,
        totalRows: 2,
      });
      onProgress({
        stage: "saving",
        percent: 70,
        processedRows: 1,
        totalRows: 2,
      });
      if (mock.fail) throw mock.fail;
      onProgress({
        stage: "saving",
        percent: 99,
        processedRows: 2,
        totalRows: 2,
      });

      return { importedRows: 2, skippedRows: 3 };
    }
  },
}));

vi.mock("@/src/core/services/import/storageLocations", () => ({
  StorageLocationImportService: class {
    async importFile(_file: File, onProgress: (event: unknown) => void) {
      onProgress({
        stage: "saving",
        percent: 99,
        processedRows: 1,
        totalRows: 1,
      });
    }
  },
}));

import { POST } from "../../app/api/import/route";

import { importMaxBytes, importMaxMegabytes } from "@/src/lib/uploadLimit";
import { UserError } from "@/src/lib/userError";

const request = (mode?: string) => {
  const form = new FormData();

  form.set("file", new File(["data"], "materials.csv"));
  if (mode) form.set("mode", mode);
  else form.set("commitName", "October import");

  return new Request("http://localhost/api/import", {
    method: "POST",
    body: form,
  });
};

describe("import progress stream", () => {
  afterEach(() => {
    mock.fail = null;
    mock.language = "th";
    mock.canImport = true;
  });

  it("refuses a user who is not an admin", async () => {
    mock.canImport = false;
    const response = await POST(request());

    expect(response.status).toBe(403);
    expect(await response.json()).toEqual({
      error: "นำเข้าข้อมูลได้เฉพาะ admin",
    });
  });

  it("reports each processing stage and finishes at 100%", async () => {
    const response = await POST(request());
    const events = (await response.text())
      .trim()
      .split("\n")
      .map((line) => JSON.parse(line));

    expect(response.headers.get("content-type")).toContain(
      "application/x-ndjson",
    );
    expect(events.map((event) => [event.stage, event.percent])).toEqual([
      ["reading", 20],
      ["validating", 35],
      ["saving", 40],
      ["saving", 70],
      ["saving", 99],
      ["complete", 100],
    ]);
    expect(events.at(-1).skippedRows).toBe(3);
  });

  it("reports a processing error without claiming completion", async () => {
    mock.fail = new UserError("Invalid row");
    const consoleError = vi
      .spyOn(console, "error")
      .mockImplementation(() => {});
    const response = await POST(request());
    const events = (await response.text())
      .trim()
      .split("\n")
      .map((line) => JSON.parse(line));

    consoleError.mockRestore();

    expect(events.at(-1)).toEqual({
      stage: "error",
      percent: 70,
      error: "Invalid row",
    });
  });

  it("hides internal error details such as SQL from the browser", async () => {
    mock.fail = new Error(
      "ER_NO_SUCH_TABLE: Table 'rmss.tb_materials' doesn't exist",
    );
    const consoleError = vi
      .spyOn(console, "error")
      .mockImplementation(() => {});
    const response = await POST(request());
    const events = (await response.text())
      .trim()
      .split("\n")
      .map((line) => JSON.parse(line));

    consoleError.mockRestore();

    expect(events.at(-1)).toEqual({
      stage: "error",
      percent: 70,
      error: "นำเข้าข้อมูลไม่สำเร็จ",
    });
  });

  it("refuses an upload sent from another site", async () => {
    const response = await POST(
      new Request("http://localhost/api/import", {
        method: "POST",
        headers: { origin: "https://evil.example", host: "localhost" },
        body: "x",
      }),
    );

    expect(response.status).toBe(403);
  });

  it("accepts a 60 MB upload by its size", async () => {
    const response = await POST(
      new Request("http://localhost/api/import", {
        method: "POST",
        headers: { "content-length": String(60 * 1024 * 1024) },
        body: "x",
      }),
    );

    expect(response.status).not.toBe(413);
  });

  it("refuses an upload over the limit with 413", async () => {
    const response = await POST(
      new Request("http://localhost/api/import", {
        method: "POST",
        headers: { "content-length": String(importMaxBytes + 1) },
        body: "x",
      }),
    );

    expect(response.status).toBe(413);
    expect((await response.json()).error).toContain(String(importMaxMegabytes));
  });

  it("imports stock balance without a commit name", async () => {
    const response = await POST(request("storage"));
    const events = (await response.text())
      .trim()
      .split("\n")
      .map((line) => JSON.parse(line));

    expect(events.map((event) => event.stage)).toEqual(["saving", "complete"]);
  });

  it("rejects an unknown mode", async () => {
    const consoleError = vi
      .spyOn(console, "error")
      .mockImplementation(() => {});
    const response = await POST(request("other"));
    const events = (await response.text())
      .trim()
      .split("\n")
      .map((line) => JSON.parse(line));

    consoleError.mockRestore();

    expect(events.at(-1)).toMatchObject({
      stage: "error",
      error: "โหมดนำเข้าไม่ถูกต้อง",
    });
  });

  it("answers in the page's language", async () => {
    mock.language = "en";
    const consoleError = vi
      .spyOn(console, "error")
      .mockImplementation(() => {});
    const response = await POST(request("other"));
    const events = (await response.text())
      .trim()
      .split("\n")
      .map((line) => JSON.parse(line));

    consoleError.mockRestore();

    expect(events.at(-1)).toMatchObject({
      stage: "error",
      error: "Unknown import mode",
    });
  });
});
