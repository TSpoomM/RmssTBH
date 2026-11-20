import { pinColor, topPinColor } from "./style";

const pinSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 26 34" width="22" height="29" style="display:block;margin:0 auto"><path d="M13 33C13 33 2 20.5 2 12.5a11 11 0 0 1 22 0C24 20.5 13 33 13 33z" fill="${pinColor}" stroke="#ffffff" stroke-width="2" stroke-linejoin="round"/><circle cx="13" cy="12.5" r="4.2" fill="#ffffff"/></svg>`;

/**
 * The selected area's marker: a dark card with one line per level,
 * outermost (province) first and the area itself last in bold, joined by a
 * red bar to a pin whose tip (the element's bottom) marks the area. The card
 * is dark so it reads on the pale map, the imagery and the coloured areas.
 */
export const pinMarkerElement = (lines: string[]) => {
  const element = document.createElement("div");

  element.style.pointerEvents = "none";
  const card = document.createElement("div");

  Object.assign(card.style, {
    background: "rgba(15,23,42,0.92)",
    borderRadius: "7px 7px 0 0",
    borderBottom: `4px solid ${pinColor}`,
    padding: "6px 12px",
    textAlign: "center",
    whiteSpace: "nowrap",
    fontFamily: "inherit",
    boxShadow: "0 4px 14px rgba(15,23,42,0.35)",
  });
  lines.forEach((text, index) => {
    const line = document.createElement("div");
    const isLast = index === lines.length - 1;

    line.textContent = text;
    Object.assign(line.style, {
      color: isLast ? "#ffffff" : "#cbd5e1",
      fontSize: isLast ? "14px" : "12px",
      fontWeight: isLast ? "700" : "400",
      lineHeight: "1.45",
    });
    card.appendChild(line);
  });
  element.appendChild(card);
  element.insertAdjacentHTML("beforeend", pinSvg);

  return element;
};

const topPinSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 26 34" width="16" height="21" style="display:block;margin:0 auto"><path d="M13 33C13 33 2 20.5 2 12.5a11 11 0 0 1 22 0C24 20.5 13 33 13 33z" fill="${topPinColor}" stroke="#ffffff" stroke-width="2.2" stroke-linejoin="round"/><circle cx="13" cy="12.5" r="4.2" fill="#ffffff"/></svg>`;

/**
 * A region's top province: a small card (a muted first line, the province
 * and its volume in bold) on an amber pin, smaller than the selected
 * area's red pin so the two read apart. Its tip (the bottom) marks the
 * province.
 */
export const topMarkerElement = (lines: string[]) => {
  const element = document.createElement("div");

  element.style.pointerEvents = "none";
  const card = document.createElement("div");

  Object.assign(card.style, {
    background: "rgba(255,255,255,0.96)",
    border: `1px solid ${topPinColor}`,
    borderRadius: "6px",
    padding: "2px 7px",
    textAlign: "center",
    whiteSpace: "nowrap",
    fontFamily: "inherit",
    boxShadow: "0 2px 8px rgba(15,23,42,0.22)",
    marginBottom: "1px",
  });
  lines.forEach((text, index) => {
    const line = document.createElement("div");
    const isLast = index === lines.length - 1;

    line.textContent = text;
    Object.assign(line.style, {
      color: isLast ? "#0f172a" : "#b45309",
      fontSize: isLast ? "11.5px" : "10px",
      fontWeight: "700",
      lineHeight: "1.35",
    });
    card.appendChild(line);
  });
  element.appendChild(card);
  element.insertAdjacentHTML("beforeend", topPinSvg);

  return element;
};
