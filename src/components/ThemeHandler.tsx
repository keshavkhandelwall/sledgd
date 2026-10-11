import { useEffect } from "react";
import { TEAM_MAP, DEFAULT_ACCENT } from "../data/teams";

/**
 * ThemeHandler
 *
 * Injects dynamic CSS variables into the document element based on the
 * user's favorite team stored in localStorage. The accent drives the whole
 * "Stadium Floodlights" look: highlights, the glow in the top-right corner
 * of every page, the active tab and the buttons.
 */

// Accent colours sit on a near-black page, so very dark team colours (MI navy, KKR purple,
// GT navy) are lightened, keeping their hue, until they read clearly.
const PAGE_BG_LUMINANCE = 0.004;
const MIN_CONTRAST = 3.4;

function toRgb(hex: string): [number, number, number] {
  const h = hex.replace("#", "");
  return [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16)) as [number, number, number];
}

function luminance([r, g, b]: [number, number, number]): number {
  const f = (v: number) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
}

function rgbToHsl([r, g, b]: [number, number, number]): [number, number, number] {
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

/** The team colour, lightened only if it would be hard to see on the dark page. */
function readableAccent(hex: string): string {
  let rgb = toRgb(hex);
  if ((luminance(rgb) + 0.05) / (PAGE_BG_LUMINANCE + 0.05) >= MIN_CONTRAST) return hex;
  const [h, s, l] = rgbToHsl(rgb);
  let light = l;
  let out = hex;
  while (light < 0.9) {
    light += 0.02;
    out = hslToHex([h, s, light]);
    rgb = toRgb(out);
    if ((luminance(rgb) + 0.05) / (PAGE_BG_LUMINANCE + 0.05) >= MIN_CONTRAST) break;
  }
  return out;
}

export default function ThemeHandler() {
  function applyTheme() {
    const favTeamCode = localStorage.getItem("sledgd_fav_team");
    const team = favTeamCode ? TEAM_MAP[favTeamCode] : null;
    const accent = readableAccent(team ? team.color : DEFAULT_ACCENT);

    const root = document.documentElement;
    root.style.setProperty("--accent", accent);
    root.style.setProperty("--accent-dim", `${accent}1A`);      // ~10% opacity
    root.style.setProperty("--accent-border", `${accent}40`);   // ~25% opacity
    root.style.setProperty("--accent-glow", `0 0 24px ${accent}59`); // ~35% opacity glow
    root.style.setProperty("--shadow-accent", `0 8px 32px ${accent}40`); // ~25% opacity shadow
  }

  useEffect(() => {
    // Initial apply
    applyTheme();

    // Listen for custom "teamChanged" events from the Profile/Onboarding pages
    const handleTeamChange = () => applyTheme();
    window.addEventListener("sledgd_theme_update", handleTeamChange);

    return () => {
      window.removeEventListener("sledgd_theme_update", handleTeamChange);
    };
  }, []);

  return null; // Logic-only component
}

/**
 * Utility to trigger a theme refresh across the app
 */
export function triggerThemeUpdate() {
  window.dispatchEvent(new Event("sledgd_theme_update"));
}
