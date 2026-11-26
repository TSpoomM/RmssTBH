// Builds the page fonts (`yarn fonts:build`): each TTF in data/fonts, cut to
// the characters the app shows and saved as WOFF2 in src/fonts, where
// src/config/fonts.ts loads them. Run again when a source font changes, or
// when the app starts showing characters outside `ranges`.
import {
  mkdirSync,
  readFileSync,
  readdirSync,
  statSync,
  writeFileSync,
} from "node:fs";
import path from "node:path";

import subsetFont from "subset-font";

const root = path.resolve(import.meta.dirname, "..");
const sourceDir = path.join(root, "data/fonts");
const outDir = path.join(root, "src/fonts");

// Thai and Latin (with the accented letters vendor and place names may
// have), Greek, superscript letters (the lab tests' units), and the
// punctuation, arrows, maths signs and marks the app's text uses.
const ranges = [
  [0x0020, 0x007e],
  [0x00a0, 0x017f],
  [0x0250, 0x02ff],
  [0x0370, 0x03ff],
  [0x0e00, 0x0e7f],
  [0x1d00, 0x1dbf],
  [0x2000, 0x206f],
  [0x20a0, 0x20cf],
  [0x2100, 0x214f],
  [0x2190, 0x21ff],
  [0x2200, 0x22ff],
  [0x25a0, 0x25ff],
  [0x2700, 0x27bf],
];
const text = ranges
  .flatMap(([from, to]) =>
    Array.from({ length: to - from + 1 }, (_, index) =>
      String.fromCodePoint(from + index),
    ),
  )
  .join("");

mkdirSync(outDir, { recursive: true });
for (const file of readdirSync(sourceDir).filter((name) =>
  name.endsWith(".ttf"),
)) {
  const source = path.join(sourceDir, file);
  const target = path.join(outDir, file.replace(/\.ttf$/, ".woff2"));
  const font = await subsetFont(readFileSync(source), text, {
    targetFormat: "woff2",
  });

  writeFileSync(target, font);
  console.log(
    `  ${file}: ${Math.round(statSync(source).size / 1024)} KB -> ${Math.round(font.length / 1024)} KB`,
  );
}
