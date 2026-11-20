// How the source map looks: its colours and borders.

// Low to high volume, blue to orange.
export const volumeColors = [
  // "#6EE7B7",
  // "#10B981",
  // "#2b9778",
  // "#047857",
  // "#022C22",
  "#BFDBFE",
  "#60A5FA",
  "#3B82F6",
  "#1D4ED8",
  "#1E40AF",
  // "#1e3a8a",
  // "#2563eb",
  // "#38bdf8",
  // "#fbbf24",
  // "#f97316",
];
export const emptyColor = "#94a3b8";
export const hoverColor = "#fde68a";
// The map pin over the selected area, red so it stands out from the
// blue-to-orange volume colours.
export const pinColor = "#dc2626";
// The bubbles to click to see what lies within an area: orange, apart from
// the blue areas under them.
export const bubbleColor = "#ea580c";
// Each region's top province: amber, apart from the red selected pin.
export const topPinColor = "#d97706";

// How opaque the areas are over the base map: areas with data clearly,
// those without only faintly, so the base map shows through.
export const dataOpacity = 0.75;
export const emptyOpacity = 0.18;

// Finer areas get fainter borders, so thousands of subdistricts do not wash
// the map out in white.
export const borderWidths: Record<string, number> = {
  regions: 1.2,
  provinces: 0.9,
  district: 0.7,
  subdistrict: 0.5,
};

// Layers with more areas than this show a note while they redraw.
export const busyAreas = 1000;

/** The colour at `ratio` (0 to 1) along `volumeColors`. */
export const volumeColor = (ratio: number) => {
  const position = Math.min(Math.max(ratio, 0), 1) * (volumeColors.length - 1);
  const index = Math.min(Math.floor(position), volumeColors.length - 2);
  const [from, to] = [volumeColors[index], volumeColors[index + 1]].map((hex) =>
    [1, 3, 5].map((start) => parseInt(hex.slice(start, start + 2), 16)),
  );
  const step = position - index;

  return `rgb(${from.map((value, channel) => Math.round(value + (to[channel] - value) * step)).join(",")})`;
};
