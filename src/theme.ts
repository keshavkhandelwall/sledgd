/**
 * Theme: light / dark mode plus the user's team accent.
 *
 * - Mode: "system" (follow the device, the default), "light" or "dark". Stored in
 *   localStorage under sledgd_theme. The effective mode is written to
 *   <html data-theme="light|dark">, which theme.css reads.
 * - Accent: the favourite team's colour (sledgd_fav_team), adjusted per mode so it stays
 *   readable: lightened on the dark page, darkened on the light page. --on-accent is the
 *   text colour to use on top of it.
 */
import { TEAM_MAP, DEFAULT_ACCENT } from "./data/teams";

export type ThemeChoice = "system" | "light" | "dark";
export type ThemeMode = "light" | "dark";

const STORAGE_KEY = "sledgd_theme";
const DARK_PAGE_LUMINANCE = 0.004;    // #0a0c12
const LIGHT_PAGE_LUMINANCE = 0.9;     // ~#f1f4fa
const MIN_CONTRAST = 3.4;

// ── colour maths ─────────────────────────────────────────────
type RGB = [number, number, number];

function toRgb(hex: string): RGB {
  const h = hex.replace("#", "");
  return [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16)) as RGB;
}

function luminance([r, g, b]: RGB): number {
  const f = (v: number) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
}

function contrast(l1: number, l2: number): number {
  const [hi, lo] = l1 > l2 ? [l1, l2] : [l2, l1];
  return (hi + 0.05) / (lo + 0.05);
}

function rgbToHsl([r, g, b]: RGB): [number, number, number] {
  const rn = r / 255, gn = g / 255, bn = b / 255;
  const max = Math.max(rn, gn, bn), min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  const h = max === rn ? (gn - bn) / d + (gn < bn ? 6 : 0) : max === gn ? (bn - rn) / d + 2 : (rn - gn) / d + 4;
  return [h / 6, s, l];
}

function hslToHex([h, s, l]: [number, number, number]): string {
  const hue = (p: number, q: number, t: number) => {
    const tt = t < 0 ? t + 1 : t > 1 ? t - 1 : t;
    if (tt < 1 / 6) return p + (q - p) * 6 * tt;
    if (tt < 1 / 2) return q;
    if (tt < 2 / 3) return p + (q - p) * (2 / 3 - tt) * 6;
    return p;
  };
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  const rgb = s === 0 ? [l, l, l] : [hue(p, q, h + 1 / 3), hue(p, q, h), hue(p, q, h - 1 / 3)];
  return "#" + rgb.map(v => Math.round(v * 255).toString(16).padStart(2, "0")).join("");
}

/** The team colour nudged (hue kept) until it reads clearly on the page for this mode. */
export function readableAccent(hex: string, mode: ThemeMode): string {
  const page = mode === "dark" ? DARK_PAGE_LUMINANCE : LIGHT_PAGE_LUMINANCE;
  if (contrast(luminance(toRgb(hex)), page) >= MIN_CONTRAST) return hex;
  const [h, s, l] = rgbToHsl(toRgb(hex));
  const step = mode === "dark" ? 0.02 : -0.02;
  let light = l;
  let out = hex;
  while (light > 0.08 && light < 0.92) {
    light += step;
    out = hslToHex([h, s, light]);
    if (contrast(luminance(toRgb(out)), page) >= MIN_CONTRAST) break;
  }
  return out;
}

/** White or near-black text, whichever is easier to read on this accent. */
export function onAccent(hex: string): string {
  // White unless the accent is so light (yellow, lime) that white text would be hard to read
  return contrast(luminance(toRgb(hex)), 1) >= 3 ? "#ffffff" : "#0f172a";
}

// ── mode ─────────────────────────────────────────────────────
export function getThemeChoice(): ThemeChoice {
  try {
    const v = localStorage.getItem(STORAGE_KEY);
    return v === "light" || v === "dark" ? v : "system";
  } catch {
    return "system";
  }
}

function systemMode(): ThemeMode {
  return typeof window !== "undefined" && window.matchMedia?.("(prefers-color-scheme: light)").matches ? "light" : "dark";
}

export function effectiveMode(choice: ThemeChoice = getThemeChoice()): ThemeMode {
  return choice === "system" ? systemMode() : choice;
}

/** Write the mode and the accent variables onto <html>. */
export function applyTheme() {
  const mode = effectiveMode();
  const root = document.documentElement;
  root.dataset.theme = mode;
  root.style.colorScheme = mode;

  const code = localStorage.getItem("sledgd_fav_team");
  const team = code ? TEAM_MAP[code] : null;
  const accent = readableAccent(team ? team.color : DEFAULT_ACCENT, mode);
  root.style.setProperty("--accent", accent);
  root.style.setProperty("--on-accent", onAccent(accent));
  root.style.setProperty("--accent-dim", `${accent}1A`);            // ~10% opacity
  root.style.setProperty("--accent-border", `${accent}40`);         // ~25% opacity
  root.style.setProperty("--accent-glow", `0 0 24px ${accent}59`);  // ~35% opacity glow
  root.style.setProperty("--shadow-accent", `0 8px 32px ${accent}40`);

  const meta = document.querySelector('meta[name="theme-color"]');
  meta?.setAttribute("content", mode === "dark" ? "#0a0c12" : "#eef1f8");
}

export function setThemeChoice(choice: ThemeChoice) {
  try {
    if (choice === "system") localStorage.removeItem(STORAGE_KEY);
    else localStorage.setItem(STORAGE_KEY, choice);
  } catch { /* private mode: the choice just won't persist */ }
  window.dispatchEvent(new Event("sledgd_theme_update"));
}
