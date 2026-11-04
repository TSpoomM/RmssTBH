export const materialMarkerSymbols = {
  tnr: "ᵀᴺᴿ",
  fsc: "FSC",
} as const;

export type MaterialMarker = keyof typeof materialMarkerSymbols;

const traceablePattern = /tracea?ble/i;
const fscPattern = /fsc/i;
const markerPrefixPattern = /^(?:(?:ᵀᴺᴿ|ᶠˢᶜ)\s*)+/u;

export const getMaterialLabelParts = (
  name: string,
): {
  name: string;
  markers: MaterialMarker[];
} => {
  const hadTnrPrefix = name.startsWith(materialMarkerSymbols.tnr);
  let plainName = name.replace(markerPrefixPattern, "");

  // An uppercase FSC marker can precede a raw name that itself starts with FSC.
  if (
    (hadTnrPrefix || /^FSC\s+FSC\b/i.test(plainName)) &&
    /^FSC\s+/i.test(plainName)
  ) {
    plainName = plainName.replace(/^FSC\s+/i, "");
  }
  const markers: MaterialMarker[] = [];

  if (
    traceablePattern.test(plainName) ||
    name.includes(materialMarkerSymbols.tnr)
  ) {
    markers.push("tnr");
  }
  if (fscPattern.test(plainName) || name.includes(materialMarkerSymbols.fsc)) {
    markers.push("fsc");
  }

  return { name: plainName, markers };
};

export const formatMaterialLabel = (name: string): string => {
  const parts = getMaterialLabelParts(name);

  return parts.markers.length
    ? `${parts.markers.map((marker) => materialMarkerSymbols[marker]).join(" ")} ${parts.name}`
    : parts.name;
};

const escapeHtml = (value: string): string =>
  value.replace(
    /[&<>"']/g,
    (character) =>
      ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;",
      })[character] ?? character,
  );

export const formatMaterialLabelMarkup = (name: string): string => {
  const parts = getMaterialLabelParts(name);

  if (!parts.markers.length) return parts.name;

  const markers = parts.markers.map((marker) =>
    marker === "fsc"
      ? `<span style="color:var(--fsc-label);font-weight:800;font-size:0.75em;baseline-shift:super">${materialMarkerSymbols.fsc}</span>`
      : `<span style="color:var(--tnr-label);font-weight:800">${materialMarkerSymbols.tnr}</span>`,
  );

  return `${markers.join(" ")} ${escapeHtml(parts.name)}`;
};
