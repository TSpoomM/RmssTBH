export const materialMarkerSymbols = {
  tnr: "ᵀᴺᴿ",
  fsc: "ᶠˢᶜ",
} as const;

export type MaterialMarker = keyof typeof materialMarkerSymbols;

const traceablePattern = /tracea?ble/i;
const fscPattern = /fsc/i;
const markerPrefixPattern = /^(?:(?:ᵀᴺᴿ|ᶠˢᶜ)\s*)+/u;

export const getMaterialLabelParts = (name: string): {
  name: string;
  markers: MaterialMarker[];
} => {
  const plainName = name.replace(markerPrefixPattern, "");
  const markers: MaterialMarker[] = [];

  if (traceablePattern.test(plainName) || name.includes(materialMarkerSymbols.tnr)) {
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
  value.replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  })[character] ?? character);

export const formatMaterialLabelMarkup = (name: string): string => {
  const parts = getMaterialLabelParts(name);
  if (!parts.markers.length) return parts.name;

  const markers = parts.markers.map((marker) =>
    `<span style="color:var(--${marker}-label);font-weight:800">${materialMarkerSymbols[marker]}</span>`,
  );
  return `${markers.join(" ")} ${escapeHtml(parts.name)}`;
};
