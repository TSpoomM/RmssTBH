import { describe, expect, it } from "vitest";

import {
  buildImagePdf,
  jpegSize,
  safeFileName,
} from "@/src/lib/export/slideFiles";

const fakeJpeg = (fill: number) =>
  new Uint8Array([0xff, 0xd8, fill, fill, fill, 0xff, 0xd9]);

describe("buildImagePdf", () => {
  it("writes a page per image, each object where the table says", async () => {
    const pdf = await buildImagePdf(
      [fakeJpeg(1), fakeJpeg(2)],
      { width: 1920, height: 1080 },
      { width: 960, height: 540 },
    );
    const bytes = new Uint8Array(await pdf.arrayBuffer());
    const text = new TextDecoder("latin1").decode(bytes);

    expect(pdf.type).toBe("application/pdf");
    expect(text.startsWith("%PDF-1.4")).toBe(true);
    expect(text).toContain("/Count 2 /Kids [3 0 R 6 0 R]");
    expect(text).toContain("/MediaBox [0 0 960.00 540.00]");
    expect(
      text.match(/\/Subtype \/Image \/Width 1920 \/Height 1080/g),
    ).toHaveLength(2);

    const xref = Number(text.match(/startxref\n(\d+)/)?.[1]);

    expect(text.slice(xref, xref + 4)).toBe("xref");
    const offsets = [...text.slice(xref).matchAll(/(\d{10}) 00000 n/g)].map(
      (match) => Number(match[1]),
    );

    expect(offsets).toHaveLength(8);
    offsets.forEach((offset, index) =>
      expect(text.slice(offset).startsWith(`${index + 1} 0 obj`)).toBe(true),
    );
  });
});

describe("jpegSize", () => {
  it("reads the size from the frame header, past other segments", () => {
    const jpeg = new Uint8Array([
      0xff, 0xd8,
      // An APP0 segment of 4 bytes, skipped.
      0xff, 0xe0, 0x00, 0x04, 0x00, 0x00,
      // SOF0: length, precision, height 1080, width 1920.
      0xff, 0xc0, 0x00, 0x11, 0x08, 0x04, 0x38, 0x07, 0x80, 0x03,
    ]);

    expect(jpegSize(jpeg)).toEqual({ width: 1920, height: 1080 });
  });

  it("is null for what is not a JPEG", () => {
    expect(jpegSize(new Uint8Array([0x89, 0x50, 0x4e, 0x47]))).toBeNull();
  });
});

describe("safeFileName", () => {
  it("drops characters no system allows", () => {
    expect(safeFileName('Q1: "sales" / cost')).toBe("Q1- -sales- - cost");
    expect(safeFileName("  ")).toBe("export");
  });
});
