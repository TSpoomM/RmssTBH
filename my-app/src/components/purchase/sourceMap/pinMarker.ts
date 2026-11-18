import { pinColor } from "./style";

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
