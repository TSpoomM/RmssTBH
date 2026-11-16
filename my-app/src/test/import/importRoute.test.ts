import { afterEach, describe, expect, it, vi } from "vitest";

const mock = vi.hoisted(() => ({ fail: null as Error | null }));

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/src/core/services/import/materialImport.service", () => ({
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

vi.mock("@/src/core/services/import/storageLocationImport.service", () => ({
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

  // There is no size limit for now (it used to be 50 MB).
  it("does not refuse a large upload by its size", async () => {
    const response = await POST(
      new Request("http://localhost/api/import", {
        method: "POST",
        headers: { "content-length": String(60 * 1024 * 1024) },
        body: "x",
      }),
    );

    expect(response.status).not.toBe(413);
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
});
