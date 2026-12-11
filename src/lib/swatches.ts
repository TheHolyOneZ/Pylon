export const SWATCHES = ["glass", "sky", "leaf", "sun", "clay", "slate"] as const;
export type Swatch = (typeof SWATCHES)[number];

export const SWATCH_LABEL: Record<Swatch, string> = {
  glass: "Glass",
  sky: "Sky",
  leaf: "Leaf",
  sun: "Sun",
  clay: "Clay",
  slate: "Slate",
};

export const SWATCH_CLASS: Record<Swatch, { bg: string; text: string }> = {
  glass: { bg: "bg-swatch-glass", text: "text-swatch-glass" },
  sky: { bg: "bg-swatch-sky", text: "text-swatch-sky" },
  leaf: { bg: "bg-swatch-leaf", text: "text-swatch-leaf" },
  sun: { bg: "bg-swatch-sun", text: "text-swatch-sun" },
  clay: { bg: "bg-swatch-clay", text: "text-swatch-clay" },
  slate: { bg: "bg-swatch-slate", text: "text-swatch-slate" },
};

function hue(hex: string): number | null {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return null;
  const n = parseInt(m[1], 16);
  const r = ((n >> 16) & 255) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
  if (d < 0.08) return -1;
  let h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  h *= 60;
  return h < 0 ? h + 360 : h;
}

export function toSwatch(color: string | null | undefined): Swatch {
  if (!color) return "glass";
  if ((SWATCHES as readonly string[]).includes(color)) return color as Swatch;
  const h = hue(color);
  if (h === null || h < 0) return "slate";
  if (h < 20 || h >= 320) return "clay";
  if (h < 70) return "sun";
  if (h < 150) return "leaf";
  if (h < 195) return "glass";
  if (h < 260) return "sky";
  return "slate";
}
