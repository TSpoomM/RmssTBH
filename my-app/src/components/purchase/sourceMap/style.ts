// How the source map looks: its colours, heights and camera.

// Low to high volume, blue to orange.
export const volumeColors = [
  "#1e3a8a",
  "#2563eb",
  "#38bdf8",
  "#fbbf24",
  "#f97316",
];
export const emptyColor = "#94a3b8";
// The same grey as it looked at 55% opacity, but solid: one see-through area
// makes echarts-gl re-sort every triangle of the 3D map on every frame,
// which with thousands of subdistricts takes most of a second.
export const solidEmptyColor = "#a3aebd";
export const hoverColor = "#fde68a";
// The map pin over the selected area, red so it stands out from the
// blue-to-orange volume colours.
export const pinColor = "#dc2626";

// Every area is raised a little; the largest volume reaches the peak.
export const baseHeight = 0.6;
export const peakHeight = 22;
export const boxWidth = 60;

// Finer areas get fainter borders, so thousands of subdistricts do not wash
// the map out in white.
export const borderWidths: Record<string, number> = {
  regions: 0.9,
  provinces: 0.6,
  district: 0.35,
  subdistrict: 0.15,
};

// The 3D camera over the whole country. Thailand runs far south, so it aims
// below the middle to keep the peninsula, where most rubber comes from, in view.
export const countryCamera = { center: [0, 0, 24], distance: 114 };
// The starting tilt and heading, restored whenever the camera moves.
export const cameraAngle = { alpha: 55, beta: 0 };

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
