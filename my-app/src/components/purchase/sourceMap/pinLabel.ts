import type { SourceMapView } from "./types";

import { baseHeight, pinColor } from "./style";

const pinSize = [20, 26];
const pinImage = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 26 34" width="52" height="68"><path d="M13 33C13 33 2 20.5 2 12.5a11 11 0 0 1 22 0C24 20.5 13 33 13 33z" fill="${pinColor}" stroke="#ffffff" stroke-width="2" stroke-linejoin="round"/><circle cx="13" cy="12.5" r="4.2" fill="#ffffff"/></svg>`,
)}`;

// How wide a line of the label is drawn, so all its lines can share the
// widest one's width.
let measureContext: CanvasRenderingContext2D | null = null;
const textWidth = (text: string, font: string) => {
  measureContext ??= document.createElement("canvas").getContext("2d");
  if (!measureContext) return text.length * 7;
  measureContext.font = font;

  return measureContext.measureText(text).width;
};

// Escapes the characters echarts' rich text gives meaning to.
const richText = (value: string) => value.replace(/[{}|]/g, " ");

/**
 * The selected area's echarts label: a card with one line per level,
 * outermost (province) first and the area itself last in bold, over a pin
 * whose tip marks the area at `height`. Each line's box is as tall as its
 * line and as wide as the widest, so the boxes join into one card; only its
 * outer corners are rounded, and a red bar along the bottom ties it to the
 * pin. The card is dark so it stands out on the pale sea as well as on the
 * coloured areas.
 */
export const pinLabel = (
  lines: string[],
  height: number,
  view: SourceMapView,
) => {
  const fontSize = view === "3d" ? 15 : 13;
  const last = lines.length - 1;
  const sizeOf = (index: number) => (index === last ? fontSize : fontSize - 2);
  const fontOf = (index: number) =>
    `${index === last ? "bold " : ""}${sizeOf(index)}px sans-serif`;
  const width = Math.ceil(
    Math.max(...lines.map((line, index) => textWidth(line, fontOf(index)))),
  );
  // Room above the first line and below the last, inside the card.
  const edge = 6;
  const line = (index: number) => {
    const rowHeight = sizeOf(index) + 7;
    const top = index === 0 ? edge : 0;
    const bottom = index === last ? edge : 0;

    return {
      color: index === last ? "#ffffff" : "#cbd5e1",
      fontSize: sizeOf(index),
      fontWeight: index === last ? ("bold" as const) : ("normal" as const),
      backgroundColor: "rgba(15,23,42,0.92)",
      width,
      height: rowHeight,
      // The box's full height, so the next line starts where it ends.
      lineHeight: rowHeight + top + bottom,
      padding: [top, 12, bottom, 12],
      borderRadius: [index === 0 ? 7 : 0, index === 0 ? 7 : 0, 0, 0],
      align: "center" as const,
    };
  };

  return {
    show: true,
    formatter: () =>
      [
        ...lines.map((value, index) => `{l${index}|${richText(value)}}`),
        "{bar|}",
        "{pin|}",
      ].join("\n"),
    rich: {
      ...Object.fromEntries(
        lines.map((_, index) => [`l${index}`, line(index)]),
      ),
      bar: {
        backgroundColor: pinColor,
        width: width + 24,
        height: 4,
        lineHeight: 4,
        borderRadius: [0, 0, 4, 4],
        align: "center",
      },
      pin: {
        backgroundColor: { image: pinImage },
        width: pinSize[0],
        height: pinSize[1],
        align: "center",
      },
    },
    // In 3D the label's `distance` lifts it above the map's base (see the
    // patch in ./echarts) to the top of the area. In 2D the label is centred
    // on the area, so it is lifted until the pin's tip is there.
    ...(view === "3d"
      ? { distance: height - baseHeight + 0.2 }
      : {
          offset: [
            0,
            -(
              pinSize[1] +
              lines.reduce((sum, _, index) => sum + sizeOf(index) + 7, 0) +
              edge * 2 +
              4
            ) / 2,
          ],
        }),
  };
};
