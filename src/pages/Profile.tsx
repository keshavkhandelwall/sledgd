import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";

// ── Match name lookup by match ID (same IDs used in Home.tsx mock data) ───────
const MATCH_NAMES: Record<string, string> = {
  "wc-live-1": "IND vs PAK",
  "wc-live-2": "AUS vs ENG",
  "wc-past-1": "SA vs NZ",
  "wc-past-2": "WI vs AFG",
  "wc-past-3": "SL vs BAN",
  "wc-past-4": "IND vs AUS",
  "wc-past-5": "AUS vs SA",
  "wc-past-6": "WI vs ENG",
  "wc-past-7": "SA vs NZ",
  "wc-past-8": "AFG vs BAN",
};

// Build clean match name from stored log
function resolveMatchName(log: any): string {
  // 1. If matchName looks like "Team1 vs Team2" — use it
  if (log.matchName && /\bvs\b/i.test(log.matchName)) {
    // Remove any trailing "- TEAM" artifacts like "IND VS NZ - INDIA"
    return log.matchName.replace(/\s*[-–]\s*\w+\s*$/i, "").trim().toUpperCase();
  }
  // 2. Lookup by match ID
  if (log.id && MATCH_NAMES[log.id]) {
    return MATCH_NAMES[log.id].toUpperCase();
  }
  // 3. Fallback to team name
  return (log.team || "Match").toUpperCase();
}

// ── Rating colour ─────────────────────────────────────────────────────────────
function ratingColor(score: number): string {
  if (score <= 3.0) return "#E53935";
  if (score <= 5.5) return "#FF9800";
  if (score <= 7.5) return "#43A047";
  return "#1E88E5";
}

// ── Stars (0–5, half precision) ───────────────────────────────────────────────
function StarRow({ avg }: { avg: number }) {
  const stars = Math.round((avg / 10) * 5 * 2) / 2;
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 3 }}>
      {[1, 2, 3, 4, 5].map(i => {
        const full = i <= Math.floor(stars);
        const half = !full && i - 0.5 <= stars;
        return (
          <svg key={i} width="13" height="13" viewBox="0 0 24 24">
            <defs>
              <linearGradient id={`hg${i}`}>
                <stop offset="50%" stopColor="#E36F47" />
                <stop offset="50%" stopColor="transparent" />
              </linearGradient>
            </defs>
            <polygon
              points="12,2 15.09,8.26 22,9.27 17,14.14 18.18,21.02 12,17.77 5.82,21.02 7,14.14 2,9.27 8.91,8.26"
              fill={full ? "#E36F47" : half ? `url(#hg${i})` : "transparent"}
              stroke={full || half ? "none" : "rgba(255,255,255,0.12)"}
              strokeWidth="1.5"
            />
          </svg>
        );
      })}
      <span style={{ fontSize: 9, fontWeight: 700, color: "rgba(255,255,255,0.3)", marginLeft: 3 }}>
        {avg > 0 ? avg.toFixed(1) : "0.0"}
      </span>
    </div>
  );
}

// ── MVP + avg helpers ─────────────────────────────────────────────────────────
function getMVP(ratings: Record<string, number>): [string, number] | null {
  const entries = Object.entries(ratings).filter(([, v]) => Number(v) > 0);
  if (!entries.length) return null;
  const best = entries.reduce((a, b) => Number(a[1]) >= Number(b[1]) ? a : b);
  return [best[0], Number(best[1])];
}

function getAvg(ratings: Record<string, number>): number {
  const vals = Object.values(ratings).map(Number).filter(v => v > 0);
  if (!vals.length) return 0;
  return vals.reduce((a, b) => a + b, 0) / vals.length;
}

// ── Short display name for MVP (last name) ────────────────────────────────────
function shortName(full: string): string {
  const parts = full.trim().split(" ");
  return parts[parts.length - 1].toUpperCase();
}

// ── Team abbreviation ─────────────────────────────────────────────────────────
function teamCode(team: string): string {
  const map: Record<string, string> = {
    india: "IND", pakistan: "PAK", australia: "AUS", england: "ENG",
    "south africa": "SA", "new zealand": "NZ", "west indies": "WI",
    afghanistan: "AFG", bangladesh: "BAN", "sri lanka": "SL",
  };
  return map[team?.toLowerCase()] || team?.slice(0, 3).toUpperCase() || "?";
}

// ── Match Card ────────────────────────────────────────────────────────────────
function MatchCard({ log, onViewBoard }: { log: any; onViewBoard: () => void }) {
  const ratings: Record<string, number> = log.ratings
    ? Object.fromEntries(Object.entries(log.ratings).map(([k, v]) => [k, Number(v)]))
    : {};

  const mvp        = getMVP(ratings);
  const avg        = getAvg(ratings);
  const ratedCount = Object.values(ratings).filter(v => Number(v) > 0).length;
  const matchName  = resolveMatchName(log);
  const code       = teamCode(log.team);

  const dateStr = log.date
    ? new Date(log.date).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", year: "numeric" })
    : "";

  return (
    <div style={{
      background: "#111", border: "1px solid rgba(255,255,255,0.06)",
      borderRadius: 18, padding: "16px 18px",
      fontFamily: "'Inter', sans-serif",
      display: "flex", flexDirection: "column", gap: 0,
      transition: "border-color 0.2s",
    }}
      onMouseEnter={e => (e.currentTarget.style.borderColor = "rgba(227,111,71,0.35)")}
      onMouseLeave={e => (e.currentTarget.style.borderColor = "rgba(255,255,255,0.06)")}
    >
      {/* MVP row */}
      <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 10 }}>
        <span style={{ fontSize: 8, fontWeight: 800, color: "#E36F47", letterSpacing: "0.18em", textTransform: "uppercase" }}>
          Your MVP:
        </span>
        <span style={{ fontSize: 10, fontWeight: 700, color: "#fff", textTransform: "uppercase", letterSpacing: "0.04em", flex: 1 }}>
          {mvp ? shortName(mvp[0]) : "—"}
        </span>
        {mvp && (
          <span style={{ fontSize: 13, fontWeight: 800, color: ratingColor(mvp[1]), letterSpacing: "-0.3px" }}>
            {mvp[1].toFixed(1)}
          </span>
        )}
      </div>

      {/* Date */}
      <div style={{ fontSize: 9, fontWeight: 600, color: "rgba(255,255,255,0.25)", letterSpacing: "0.12em", textTransform: "uppercase", marginBottom: 5 }}>
        {dateStr}
      </div>

      {/* Match name — full e.g. AUS VS SL */}
      <div style={{ fontSize: 24, fontWeight: 800, color: "#fff", letterSpacing: "-0.3px", lineHeight: 1.1, marginBottom: 8 }}>
        {matchName}
      </div>

      {/* Stars + team badge + rated count */}
      <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 14 }}>
        <StarRow avg={avg} />
        <div style={{
          fontSize: 8, fontWeight: 700, color: "rgba(255,255,255,0.35)",
          letterSpacing: "0.12em", textTransform: "uppercase",
          border: "1px solid rgba(255,255,255,0.1)",
          padding: "2px 8px", borderRadius: 100,
        }}>
          {code}
        </div>
        <span style={{ fontSize: 8, color: "rgba(255,255,255,0.2)", marginLeft: "auto" }}>
          {ratedCount} rated
        </span>
      </div>

      {/* Team label + View Board */}
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", borderTop: "1px solid rgba(255,255,255,0.04)", paddingTop: 12 }}>
        <span style={{ fontSize: 9, fontWeight: 600, color: "rgba(255,255,255,0.28)", letterSpacing: "0.14em", textTransform: "uppercase" }}>
          Team: {log.team}
        </span>
        <button
          onClick={e => { e.stopPropagation(); onViewBoard(); }}
          style={{
            padding: "8px 16px", background: "#1a1a1a",
            border: "1px solid rgba(255,255,255,0.08)", borderRadius: 10,
            color: "#81B622", fontSize: 9, fontWeight: 800,
            letterSpacing: "0.12em", textTransform: "uppercase", cursor: "pointer",
          }}
          onMouseEnter={e => (e.currentTarget.style.background = "#222")}
          onMouseLeave={e => (e.currentTarget.style.background = "#1a1a1a")}
        >
          View Board
        </button>
      </div>
    </div>
  );
}

// ── Main ──────────────────────────────────────────────────────────────────────
export default function Profile() {
  const [logs, setLogs]   = useState<any[]>([]);
  const [tab, setTab]     = useState<"logged" | "watchlist">("logged");
  const navigate          = useNavigate();

  useEffect(() => {
    const saved: any[] = JSON.parse(localStorage.getItem("loggedMatches") || "[]");
    // Auto-fix stale entries where matchName is just a team name (no "vs")
    const fixed = saved.map(log => {
      // Already has "vs" — just strip any trailing "- TEAM" artifact
      if (log.matchName && /\bvs\b/i.test(log.matchName)) {
        return { ...log, matchName: log.matchName.replace(/\s*[-–]\s*\S+\s*$/i, "").trim() };
      }
      // No "vs" — try lookup by match ID
      if (log.id && MATCH_NAMES[log.id]) {
        return { ...log, matchName: MATCH_NAMES[log.id] };
      }
      return log;
    });
    localStorage.setItem("loggedMatches", JSON.stringify(fixed));
    setLogs(fixed);
  }, []);

  const handleViewBoard = (log: any) => {
    // Parse t1/t2 from the clean match name
    const name  = resolveMatchName(log);
    const parts = name.split(/\s+VS\s+/i);
    const t1    = parts[0]?.trim() || "";
    const t2    = parts[1]?.trim() || "";
    navigate(
      `/share/${log.id}?team=${encodeURIComponent(log.team)}&t1=${encodeURIComponent(t1)}&t2=${encodeURIComponent(t2)}`
    );
  };

  return (
    <div style={{ minHeight: "100vh", background: "#0B0B0C", color: "#fff", padding: "28px 20px", fontFamily: "'Inter', sans-serif" }}>
      <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&display=swap" />

      {/* Header */}
      <div style={{ display: "flex", alignItems: "center", gap: 16, marginBottom: 28, paddingBottom: 22, borderBottom: "1px solid rgba(255,255,255,0.04)" }}>
        <div style={{
          width: 60, height: 60, borderRadius: "50%",
          background: "linear-gradient(135deg,#E36F47,#c9562e)",
          display: "flex", alignItems: "center", justifyContent: "center",
          fontSize: 22, fontWeight: 800, color: "#fff",
          boxShadow: "0 0 20px rgba(227,111,71,0.2)",
        }}>U</div>
        <div>
          <div style={{ fontSize: 22, fontWeight: 800, letterSpacing: "-0.02em" }}>Your Profile</div>
          <div style={{ fontSize: 9, fontWeight: 700, color: "rgba(255,255,255,0.28)", letterSpacing: "0.2em", textTransform: "uppercase", marginTop: 3 }}>
            {logs.length} match{logs.length !== 1 ? "es" : ""} logged
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div style={{ display: "flex", gap: 24, marginBottom: 22, borderBottom: "1px solid rgba(255,255,255,0.04)", paddingBottom: 0 }}>
        {(["logged", "watchlist"] as const).map(t => (
          <button key={t} onClick={() => setTab(t)} style={{
            background: "none", border: "none", cursor: "pointer",
            fontSize: 10, fontWeight: 800, letterSpacing: "0.14em", textTransform: "uppercase",
            color: tab === t ? "#E36F47" : "rgba(255,255,255,0.28)",
            paddingBottom: 12,
            borderBottom: tab === t ? "2px solid #E36F47" : "2px solid transparent",
            transition: "color 0.15s",
          }}>
            {t === "logged" ? "Logged Matches" : "Watchlist"}
          </button>
        ))}
      </div>

      {/* Logged Matches */}
      {tab === "logged" && (
        logs.length === 0 ? (
          <div style={{ textAlign: "center", padding: "60px 0" }}>
            <div style={{ fontSize: 40, marginBottom: 14 }}>🏏</div>
            <div style={{ fontSize: 13, fontWeight: 600, color: "rgba(255,255,255,0.3)" }}>No matches logged yet</div>
            <div style={{ fontSize: 11, marginTop: 6, color: "rgba(255,255,255,0.15)" }}>Rate players after a match to see them here</div>
            <button onClick={() => navigate("/home")} style={{
              marginTop: 20, padding: "10px 24px",
              background: "#E36F47", border: "none", borderRadius: 100,
              color: "#fff", fontSize: 11, fontWeight: 800,
              cursor: "pointer", letterSpacing: "0.1em", textTransform: "uppercase",
            }}>Browse Matches →</button>
          </div>
        ) : (
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(300px, 1fr))", gap: 12 }}>
            {logs.map((log, i) => (
              <MatchCard key={`${log.id}-${log.team}-${i}`} log={log} onViewBoard={() => handleViewBoard(log)} />
            ))}
          </div>
        )
      )}

      {tab === "watchlist" && (
        <div style={{ textAlign: "center", padding: "60px 0" }}>
          <div style={{ fontSize: 40, marginBottom: 14 }}>👁</div>
          <div style={{ fontSize: 13, fontWeight: 600, color: "rgba(255,255,255,0.3)" }}>Watchlist coming soon</div>
          <div style={{ fontSize: 11, marginTop: 6, color: "rgba(255,255,255,0.15)" }}>Save upcoming matches to rate later</div>
        </div>
      )}
    </div>
  );
}
