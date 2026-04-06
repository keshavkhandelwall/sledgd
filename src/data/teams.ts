export interface Team {
  code: string;
  name: string;
  color: string;
}

export const TEAMS: Team[] = [
  /* IPL Teams */
  { code: "MI",   name: "Mumbai Indians",        color: "#00358E" },
  { code: "CSK",  name: "Chennai Super Kings",   color: "#F9CD05" },
  { code: "RCB",  name: "Royal Challengers B.",  color: "#EC1C24" },
  { code: "KKR",  name: "Kolkata Knight Riders", color: "#3A225D" },
  { code: "SRH",  name: "Sunrisers Hyderabad",   color: "#F26522" },
  { code: "RR",   name: "Rajasthan Royals",      color: "#EA1A85" },
  { code: "PBKS", name: "Punjab Kings",          color: "#ED1B24" },
  { code: "DC",   name: "Delhi Capitals",        color: "#00A8E1" },
  { code: "GT",   name: "Gujarat Titans",        color: "#1C2D5B" }, // Adjusted for better visibility
  { code: "LSG",  name: "Lucknow Super Giants",  color: "#A72056" },

  /* International Teams */
  { code: "IND", name: "India",          color: "#0078BC" },
  { code: "PAK", name: "Pakistan",       color: "#1B5E20" },
  { code: "AUS", name: "Australia",      color: "#F9A825" },
  { code: "ENG", name: "England",        color: "#B71C1C" },
  { code: "SA",  name: "South Africa",   color: "#1B5E20" },
  { code: "NZ",  name: "New Zealand",    color: "#1A237E" },
  { code: "WI",  name: "West Indies",    color: "#4A148C" },
  { code: "SL",  name: "Sri Lanka",      color: "#0D47A1" },
  { code: "BAN", name: "Bangladesh",     color: "#1B5E20" },
  { code: "AFG", name: "Afghanistan",    color: "#1A237E" },
  { code: "ZIM", name: "Zimbabwe",       color: "#B71C1C" },
  { code: "NEP", name: "Nepal",          color: "#B71C1C" },
  { code: "IRE", name: "Ireland",        color: "#1B5E20" },
  { code: "NED", name: "Netherlands",    color: "#E65100" },
  { code: "USA", name: "USA",            color: "#B71C1C" },
];

export const TEAM_MAP = TEAMS.reduce((acc, t) => {
  acc[t.code] = t;
  return acc;
}, {} as Record<string, Team>);

export const DEFAULT_ACCENT = "#E94560"; // SLEDGD pink-red
