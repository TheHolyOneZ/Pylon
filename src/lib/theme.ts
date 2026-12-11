export type ThemeName = "dusk" | "daylight" | "copper" | "blackout" | "contrast" | "system";
export type MotionLevel = "full" | "reduced" | "off";
type Tone = "dark" | "light";

export const THEMES: { id: ThemeName; label: string; note: string }[] = [
  { id: "dusk", label: "Dusk", note: "Blue-grey steel, glass-green line" },
  { id: "daylight", label: "Daylight", note: "Light grey, deep green line" },
  { id: "copper", label: "Copper", note: "Warm graphite, copper line" },
  { id: "blackout", label: "Blackout", note: "Black ground for OLED screens" },
  { id: "contrast", label: "High contrast", note: "White on black, strong lines" },
  { id: "system", label: "Match the system", note: "Dusk or Daylight, like your OS" },
];

const TONE: Record<Exclude<ThemeName, "system">, Tone> = {
  dusk: "dark",
  daylight: "light",
  copper: "dark",
  blackout: "dark",
  contrast: "dark",
};

const LEGACY: Record<string, ThemeName> = {
  "deep-void": "dusk",
  night: "dusk",
  "soft-void": "dusk",
  neon: "dusk",
  forest: "dusk",
  amber: "copper",
  rose: "copper",
};

export function normaliseTheme(name: string | undefined | null): ThemeName {
  if (!name) return "dusk";
  if (name in TONE || name === "system") return name as ThemeName;
  return LEGACY[name] ?? "dusk";
}

const systemDark = () => typeof window === "undefined" || !window.matchMedia || window.matchMedia("(prefers-color-scheme: dark)").matches;

export function resolveTheme(name: ThemeName): Exclude<ThemeName, "system"> {
  if (name === "system") return systemDark() ? "dusk" : "daylight";
  return name;
}

export function toneOf(name: ThemeName): Tone {
  return TONE[resolveTheme(name)];
}

export function applyTheme(name: ThemeName) {
  const el = document.documentElement;
  const resolved = resolveTheme(name);
  el.setAttribute("data-theme", resolved);
  el.setAttribute("data-tone", TONE[resolved]);
  window.dispatchEvent(new CustomEvent("pylon:theme", { detail: resolved }));
}

export function applyMotion(level: MotionLevel) {
  document.documentElement.setAttribute("data-motion", level);
}

export function motionAllowed(): boolean {
  const level = document.documentElement.getAttribute("data-motion");
  if (level === "off" || level === "reduced") return false;
  return !window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
}

export function watchSystemTheme(get: () => ThemeName) {
  const mq = window.matchMedia?.("(prefers-color-scheme: dark)");
  if (!mq) return () => {};
  const on = () => { if (get() === "system") applyTheme("system"); };
  mq.addEventListener("change", on);
  return () => mq.removeEventListener("change", on);
}
