import { useEffect } from "react";
import { applyTheme } from "../theme";

/**
 * ThemeHandler
 *
 * Applies the light / dark mode and the favourite-team accent (see src/theme.ts) to <html>,
 * and re-applies them when the team or mode changes, or when the device switches between
 * light and dark while the mode is set to "System".
 */
export default function ThemeHandler() {
  useEffect(() => {
    applyTheme();

    const refresh = () => applyTheme();
    window.addEventListener("sledgd_theme_update", refresh);
    const media = window.matchMedia?.("(prefers-color-scheme: light)");
    media?.addEventListener?.("change", refresh);

    return () => {
      window.removeEventListener("sledgd_theme_update", refresh);
      media?.removeEventListener?.("change", refresh);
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
