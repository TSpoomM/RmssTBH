/*
 * Slides drawn on screen (".slide" sections, 16:9) saved as files in the
 * browser, with no trip to another page: PNG images (one, or a zip of
 * several) or one PDF with a slide on each page.
 */

/** A slide's size as drawn, in CSS pixels. */
export type SlideSize = { width: number; height: number };

export type SlideFileOptions = SlideSize & {
  /** Pixels in the file for each CSS pixel. */
  pixelRatio: number;
  /** Told "3 / 9" as each slide is turned into an image. */
  onProgress?: (progress: string) => void;
};

/** A file name made safe for every system. */
export const safeFileName = (name: string) =>
  name.replace(/[\\/:*?"<>|]+/g, "-").trim() || "export";

/** Hands `blob` to the browser to save as `name`. */
export const saveBlob = (blob: Blob, name: string) => {
  const link = document.createElement("a");

  link.href = URL.createObjectURL(blob);
  link.download = name;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(link.href), 10_000);
};

// Each slide as an image of `type`, in order.
const captureSlides = async (
  slides: HTMLElement[],
  type: "image/png" | "image/jpeg",
  { height, onProgress, pixelRatio, width }: SlideFileOptions,
) => {
  const { toCanvas } = await import("html-to-image");
  const images: Blob[] = [];

  for (const [index, slide] of slides.entries()) {
    onProgress?.(`${index + 1} / ${slides.length}`);
    const canvas = await toCanvas(slide, {
      width,
      height,
      pixelRatio,
      backgroundColor: "#ffffff",
      // The slide alone, without its on-screen margin and shadow.
      style: { margin: "0", boxShadow: "none" },
    });
    // Encoded here: html-to-image's own toBlob ignores the type and always
    // makes a PNG, which a PDF reading it as a JPEG draws as a blank page.
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, type, 0.92),
    );

    if (blob && blob.type === type) images.push(blob);
  }

  return images;
};

/**
 * The slides as PNG images: one slide is one image; several, a zip of
 * them numbered in order. Returns the file and its extension.
 */
export const slidesToImages = async (
  slides: HTMLElement[],
  options: SlideFileOptions,
) => {
  const images = await captureSlides(slides, "image/png", options);

  if (images.length <= 1) {
    return images[0] ? { file: images[0], extension: "png" } : null;
  }
  const { default: JSZip } = await import("jszip");
  const zip = new JSZip();
  const digits = String(images.length).length;

  images.forEach((image, index) =>
    zip.file(`slide-${String(index + 1).padStart(digits, "0")}.png`, image),
  );

  return {
    file: await zip.generateAsync({ type: "blob" }),
    extension: "zip",
  };
};

/** The slides as one PDF, a page per slide at the slide's 16:9 shape. */
export const slidesToPdf = async (
  slides: HTMLElement[],
  options: SlideFileOptions,
) => {
  const images = await captureSlides(slides, "image/jpeg", options);

  if (!images.length) return null;
  const pixels = {
    width: Math.round(options.width * options.pixelRatio),
    height: Math.round(options.height * options.pixelRatio),
  };
  // 96 CSS pixels an inch, 72 points: a 1280 × 720 slide is 13.333 ×
  // 7.5 in, PowerPoint's widescreen page.
  const page = {
    width: (options.width * 72) / 96,
    height: (options.height * 72) / 96,
  };

  return buildImagePdf(
    await Promise.all(
      images.map(async (image) => new Uint8Array(await image.arrayBuffer())),
    ),
    pixels,
    page,
  );
};

/**
 * A JPEG's size in pixels, from its frame header (SOF0-SOF15, but not
 * DHT, JPG or DAC); null if `bytes` is not a JPEG.
 */
export const jpegSize = (bytes: Uint8Array): SlideSize | null => {
  if (bytes[0] !== 0xff || bytes[1] !== 0xd8) return null;
  let at = 2;

  while (at + 9 < bytes.length) {
    if (bytes[at] !== 0xff) return null;
    const marker = bytes[at + 1];
    const length = (bytes[at + 2] << 8) | bytes[at + 3];

    if (
      marker >= 0xc0 &&
      marker <= 0xcf &&
      marker !== 0xc4 &&
      marker !== 0xc8 &&
      marker !== 0xcc
    ) {
      return {
        height: (bytes[at + 5] << 8) | bytes[at + 6],
        width: (bytes[at + 7] << 8) | bytes[at + 8],
      };
    }
    at += 2 + length;
  }

  return null;
};

/**
 * A PDF of JPEG images, one filling each page. Written by hand: the format
 * needs only a catalog, the page tree, and per page its object, drawing
 * and image, then a table of where each object starts.
 */
export const buildImagePdf = (
  jpegs: Uint8Array[],
  pixels: SlideSize,
  page: SlideSize,
) => {
  const encoder = new TextEncoder();
  const parts: Uint8Array[] = [];
  const offsets: number[] = [];
  let length = 0;
  const push = (part: string | Uint8Array) => {
    const bytes = typeof part === "string" ? encoder.encode(part) : part;

    parts.push(bytes);
    length += bytes.length;
  };
  const object = (id: number, ...body: (string | Uint8Array)[]) => {
    offsets[id] = length;
    push(`${id} 0 obj\n`);
    body.forEach(push);
    push("\nendobj\n");
  };
  // Objects: 1 catalog, 2 pages, then three for each page from 3.
  const pageId = (index: number) => 3 + index * 3;
  const w = page.width.toFixed(2);
  const h = page.height.toFixed(2);

  push("%PDF-1.4\n%\xE2\xE3\xCF\xD3\n");
  object(1, "<< /Type /Catalog /Pages 2 0 R >>");
  object(
    2,
    `<< /Type /Pages /Count ${jpegs.length} /Kids [${jpegs
      .map((_, index) => `${pageId(index)} 0 R`)
      .join(" ")}] >>`,
  );
  jpegs.forEach((jpeg, index) => {
    const id = pageId(index);
    const size = jpegSize(jpeg) ?? pixels;
    const draw = `q ${w} 0 0 ${h} 0 0 cm /Slide Do Q`;

    object(
      id,
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${w} ${h}] /Resources << /XObject << /Slide ${id + 2} 0 R >> >> /Contents ${id + 1} 0 R >>`,
    );
    object(id + 1, `<< /Length ${draw.length} >>\nstream\n${draw}\nendstream`);
    object(
      id + 2,
      `<< /Type /XObject /Subtype /Image /Width ${size.width} /Height ${size.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpeg.length} >>\nstream\n`,
      jpeg,
      "\nendstream",
    );
  });
  const count = 3 + jpegs.length * 3;
  const xref = length;

  push(`xref\n0 ${count}\n0000000000 65535 f \n`);
  for (let id = 1; id < count; id += 1) {
    push(`${String(offsets[id]).padStart(10, "0")} 00000 n \n`);
  }
  push(`trailer\n<< /Size ${count} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`);

  return new Blob(parts as BlobPart[], { type: "application/pdf" });
};
