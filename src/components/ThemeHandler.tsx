import { useEffect } from "react";
import { TEAM_MAP, DEFAULT_ACCENT } from "../data/teams";

/**
 * ThemeHandler
 * 
 * Injects dynamic CSS variables into the document element based on the
 * user's favorite team stored in localStorage.
 */
export default function ThemeHandler() {
  function applyTheme() {
    const favTeamCode = localStorage.getItem("sledgd_fav_team");
    const team = favTeamCode ? TEAM_MAP[favTeamCode] : null;
    const accent = team ? team.color : DEFAULT_ACCENT;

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
