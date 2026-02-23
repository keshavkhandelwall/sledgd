import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";

interface Match {
  id: string;
  team1: string;
  team2: string;
  venue: string;
  date: string;
  is_live?: boolean;
  team1_score?: string;
  team2_score?: string;
  status?: string;
}

const TEAMS = ["IND", "PAK", "AUS", "ENG", "SA", "NZ", "SL", "WI", "BAN", "AFG"];

const TEAM_FULL: Record<string, string> = {
  IND: "India", PAK: "Pakistan", AUS: "Australia", ENG: "England",
  SA: "South Africa", NZ: "New Zealand", SL: "Sri Lanka",
  WI: "West Indies", BAN: "Bangladesh", AFG: "Afghanistan",
};

const LIVE_FALLBACK: Match[] = [
  { id: "live1", team1: "IND", team2: "PAK", venue: "Ahmedabad", date: "Today", is_live: true, team1_score: "142/4 (18.0)", team2_score: "Yet to bat", status: "IND batting" },
  { id: "live2", team1: "AUS", team2: "ENG", venue: "Sydney", date: "Today", is_live: true, team1_score: "198/6 (20.0)", team2_score: "142/3 (15.2)", status: "ENG chasing" },
];

const PAST_FALLBACK: Match[] = [
  { id: "past1", team1: "SA", team2: "NZ", venue: "Cape Town", date: "Feb 16", is_live: false, team1_score: "178/5", team2_score: "161/8", status: "SA won by 17 runs" },
  { id: "past2", team1: "BAN", team2: "WI", venue: "Dhaka", date: "Feb 15", is_live: false, team1_score: "143/9", team2_score: "146/4", status: "WI won by 6 wkts" },
  { id: "past3", team1: "SL", team2: "AFG", venue: "Colombo", date: "Feb 14", is_live: false, team1_score: "165/7", team2_score: "158/10", status: "SL won by 7 runs" },
];

// ─── Team Picker Modal ────────────────────────────────────────────────────────
function TeamPickerModal({ current, onSelect, onClose }: {
  current: string; onSelect: (t: string) => void; onClose: () => void;
}) {
  return (
    <>
      <div onClick={onClose} style={{
        position: "fixed", inset: 0, zIndex: 500,
        background: "rgba(0,0,0,0.85)", backdropFilter: "blur(10px)",
      }} />
      <div style={{
        position: "fixed", bottom: 0, left: 0, right: 0, zIndex: 501,
        background: "#111", borderRadius: "22px 22px 0 0",
        borderTop: "1px solid rgba(255,255,255,0.07)",
        padding: "16px 24px 44px",
        animation: "sheetUp 0.22s ease",
        fontFamily: "'DM Sans', sans-serif",
      }}>
        <style>{`@keyframes sheetUp { from{transform:translateY(100%)} to{transform:translateY(0)} }`}</style>
        <div style={{ width: 36, height: 4, borderRadius: 2, background: "rgba(255,255,255,0.1)", margin: "0 auto 20px" }} />
        <div style={{ fontSize: 11, fontWeight: 800, color: "rgba(255,255,255,0.3)", letterSpacing: "0.22em", textTransform: "uppercase", marginBottom: 18, textAlign: "center" }}>
          Pick Your Favourite Team
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(5, 1fr)", gap: 10 }}>
          {TEAMS.map(code => {
            const isSelected = current === code;
            return (
              <button key={code} onClick={() => { onSelect(code); onClose(); }} style={{
                background: isSelected ? "rgba(227,111,71,0.15)" : "rgba(255,255,255,0.03)",
                border: isSelected ? "1px solid rgba(227,111,71,0.5)" : "1px solid rgba(255,255,255,0.07)",
                borderRadius: 14, padding: "14px 6px",
                display: "flex", flexDirection: "column", alignItems: "center", gap: 6,
                cursor: "pointer", transition: "all 0.15s",
              }}>
                <div style={{
                  width: 36, height: 36, borderRadius: "50%",
                  background: isSelected ? "rgba(227,111,71,0.2)" : "#1a1a1b",
                  border: isSelected ? "1.5px solid #E36F47" : "1px solid rgba(255,255,255,0.1)",
                  display: "flex", alignItems: "center", justifyContent: "center",
                  fontSize: 9, fontWeight: 800,
                  color: isSelected ? "#E36F47" : "rgba(255,255,255,0.6)",
                }}>{code}</div>
                <span style={{
                  fontSize: 8, fontWeight: 700, letterSpacing: "0.05em",
                  color: isSelected ? "#E36F47" : "rgba(255,255,255,0.35)",
                  textTransform: "uppercase",
                }}>{TEAM_FULL[code] || code}</span>
              </button>
            );
          })}
        </div>
        {current && (
          <button onClick={() => { onSelect(""); onClose(); }} style={{
            width: "100%", marginTop: 16, padding: "12px",
            background: "transparent", border: "1px solid rgba(255,255,255,0.06)",
            borderRadius: 12, color: "rgba(255,255,255,0.25)",
            fontSize: 10, fontWeight: 700, letterSpacing: "0.1em",
            textTransform: "uppercase", cursor: "pointer",
          }}>Clear Favourite</button>
        )}
      </div>
    </>
  );
}

// ─── NavBar ───────────────────────────────────────────────────────────────────
function NavBar({ favTeam, onFavClick }: { favTeam: string; onFavClick: () => void }) {
  const navigate = useNavigate();
  const iconStyle: React.CSSProperties = {
    width: "34px", height: "34px", borderRadius: "10px",
    background: "rgba(255,255,255,0.04)",
    border: "1px solid rgba(255,255,255,0.06)",
    color: "rgba(255,255,255,0.4)",
    display: "flex", alignItems: "center", justifyContent: "center",
    cursor: "pointer",
  };

  return (
    <nav style={{
      position: "sticky", top: 0, zIndex: 100,
      display: "flex", alignItems: "center", justifyContent: "space-between",
      padding: "0 24px", height: "56px",
      background: "rgba(11,11,12,0.92)", backdropFilter: "blur(20px)",
      borderBottom: "1px solid rgba(255,255,255,0.05)",
    }}>
      <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
        <span onClick={() => navigate("/")} style={{
          fontFamily: "'Bebas Neue', sans-serif", fontSize: "22px",
          color: "#E36F47", letterSpacing: "0.08em", cursor: "pointer",
          textShadow: "0 0 24px rgba(227,111,71,0.35)",
        }}>SLEDGD</span>
        <span style={{
          fontSize: "8px", fontWeight: 800, letterSpacing: "0.2em",
          color: "#E36F47", background: "rgba(227,111,71,0.12)",
          border: "1px solid rgba(227,111,71,0.25)",
          padding: "2px 7px", borderRadius: "100px",
        }}>BETA</span>
      </div>

      <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>

        {/* ── Favourite team pill ── */}
        <button onClick={onFavClick} style={{
          display: "flex", alignItems: "center", gap: 6,
          padding: "5px 12px 5px 8px",
          background: favTeam ? "rgba(227,111,71,0.1)" : "rgba(255,255,255,0.04)",
          border: favTeam ? "1px solid rgba(227,111,71,0.3)" : "1px solid rgba(255,255,255,0.07)",
          borderRadius: 100, cursor: "pointer", transition: "all 0.2s",
        }}>
          {favTeam ? (
            <>
              <div style={{
                width: 20, height: 20, borderRadius: "50%",
                background: "rgba(227,111,71,0.2)",
                border: "1px solid rgba(227,111,71,0.4)",
                display: "flex", alignItems: "center", justifyContent: "center",
                fontSize: 7, fontWeight: 800, color: "#E36F47",
              }}>{favTeam}</div>
              <span style={{ fontSize: 9, fontWeight: 800, color: "#E36F47", letterSpacing: "0.08em" }}>
                {favTeam}
              </span>
            </>
          ) : (
            <>
              <span style={{ fontSize: 13 }}>⭐</span>
              <span style={{ fontSize: 9, fontWeight: 700, color: "rgba(255,255,255,0.35)", letterSpacing: "0.08em" }}>
                Pick Team
              </span>
            </>
          )}
        </button>

        <button style={iconStyle}>
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><circle cx="11" cy="11" r="7"/><path d="M21 21l-4.35-4.35"/></svg>
        </button>
        <button style={iconStyle}>
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg>
        </button>
        <button style={iconStyle}>
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>
        </button>
        <button onClick={() => navigate("/profile")} style={{
          width: "34px", height: "34px", borderRadius: "50%",
          background: "linear-gradient(135deg, #E36F47, #f59e6b)",
          border: "none", color: "#fff", fontWeight: 800, fontSize: "13px",
          cursor: "pointer", boxShadow: "0 0 14px rgba(227,111,71,0.35)",
        }}>U</button>
      </div>
    </nav>
  );
}

// ─── Fav Team Banner ──────────────────────────────────────────────────────────
function FavTeamBanner({ team, matches, onMatchClick }: {
  team: string; matches: Match[]; onMatchClick: (m: Match) => void;
}) {
  if (!matches.length) {
    return (
      <div style={{
        background: "rgba(227,111,71,0.05)", border: "1px solid rgba(227,111,71,0.12)",
        borderRadius: 18, padding: "16px 18px", marginBottom: 24,
        display: "flex", alignItems: "center", gap: 10,
      }}>
        <span style={{ fontSize: 18 }}>⭐</span>
        <div>
          <div style={{ fontSize: 10, fontWeight: 800, color: "#E36F47", letterSpacing: "0.18em", textTransform: "uppercase" }}>
            {TEAM_FULL[team] || team}
          </div>
          <div style={{ fontSize: 10, color: "rgba(255,255,255,0.25)", marginTop: 2 }}>
            No matches scheduled yet
          </div>
        </div>
      </div>
    );
  }

  return (
    <div style={{
      background: "linear-gradient(135deg, rgba(227,111,71,0.08), rgba(227,111,71,0.02))",
      border: "1px solid rgba(227,111,71,0.18)",
      borderRadius: 20, padding: "16px 18px", marginBottom: 28,
    }}>
      {/* Header */}
      <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 14 }}>
        <span style={{ fontSize: 14 }}>⭐</span>
        <span style={{ fontSize: 9, fontWeight: 800, color: "#E36F47", letterSpacing: "0.2em", textTransform: "uppercase" }}>
          Your Team · {TEAM_FULL[team] || team}
        </span>
        <span style={{
          marginLeft: "auto", fontSize: 8, fontWeight: 700,
          color: "rgba(255,255,255,0.25)", letterSpacing: "0.12em", textTransform: "uppercase",
        }}>
          {matches.length} match{matches.length !== 1 ? "es" : ""}
        </span>
      </div>

      {/* Match rows */}
      <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        {matches.map(m => (
          <div key={m.id} onClick={() => onMatchClick(m)} style={{
            background: "#111", borderRadius: 13, padding: "11px 14px",
            cursor: "pointer", display: "flex", alignItems: "center", gap: 12,
            border: m.is_live ? "1px solid rgba(255,68,68,0.2)" : "1px solid rgba(255,255,255,0.05)",
            transition: "border-color 0.2s",
          }}
            onMouseEnter={e => (e.currentTarget.style.borderColor = "rgba(227,111,71,0.35)")}
            onMouseLeave={e => (e.currentTarget.style.borderColor = m.is_live ? "rgba(255,68,68,0.2)" : "rgba(255,255,255,0.05)")}
          >
            {m.is_live && (
              <span style={{ width: 6, height: 6, borderRadius: "50%", background: "#ff4444", display: "block", flexShrink: 0, boxShadow: "0 0 6px rgba(255,68,68,0.8)" }} />
            )}
            <div style={{ flex: 1 }}>
              <div style={{ fontSize: 13, fontWeight: 800, color: "#fff", marginBottom: 2 }}>
                {m.team1} <span style={{ color: "rgba(255,255,255,0.2)" }}>vs</span> {m.team2}
              </div>
              <div style={{ fontSize: 9, color: "rgba(255,255,255,0.3)", textTransform: "uppercase", letterSpacing: "0.08em" }}>
                {m.venue} · {m.date}
              </div>
            </div>
            <div style={{ textAlign: "right", flexShrink: 0 }}>
              <span style={{ fontSize: 9, fontWeight: 700, letterSpacing: "0.06em", color: m.is_live ? "#ff4444" : "rgba(255,255,255,0.3)" }}>
                {m.status}
              </span>
            </div>
            <span style={{ fontSize: 16, color: "rgba(227,111,71,0.4)", flexShrink: 0 }}>›</span>
          </div>
        ))}
      </div>
    </div>
  );
}

// ─── Match cards (same as original) ──────────────────────────────────────────
function TeamBlock({ name, score, highlight }: { name: string; score?: string; highlight?: boolean }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "6px", flex: 1 }}>
      <div style={{
        width: "48px", height: "48px", borderRadius: "50%",
        background: "#1a1a1b", border: "1px solid rgba(255,255,255,0.06)",
        display: "flex", alignItems: "center", justifyContent: "center",
        fontSize: "10px", fontWeight: 800, color: "rgba(255,255,255,0.65)", letterSpacing: "0.03em",
      }}>{name.substring(0, 3)}</div>
      <span style={{ fontSize: "10px", fontWeight: 800, textTransform: "uppercase", letterSpacing: "0.1em", color: "rgba(255,255,255,0.45)" }}>{name}</span>
      {score && <span style={{ fontSize: "12px", fontWeight: 700, color: highlight ? "#E36F47" : "rgba(255,255,255,0.4)" }}>{score}</span>}
    </div>
  );
}

function MiniTeam({ name, score }: { name: string; score?: string }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "4px", flex: 1 }}>
      <div style={{
        width: "34px", height: "34px", borderRadius: "50%",
        background: "#1a1a1b", border: "1px solid rgba(255,255,255,0.05)",
        display: "flex", alignItems: "center", justifyContent: "center",
        fontSize: "9px", fontWeight: 800, color: "rgba(255,255,255,0.55)",
      }}>{name.substring(0, 3)}</div>
      <span style={{ fontSize: "9px", fontWeight: 800, textTransform: "uppercase", letterSpacing: "0.07em", color: "rgba(255,255,255,0.4)" }}>{name}</span>
      <span style={{ fontSize: "10px", fontWeight: 700, color: "rgba(255,255,255,0.5)" }}>{score}</span>
    </div>
  );
}

function LiveCard({ match, onClick }: { match: Match; onClick: () => void }) {
  const [hovered, setHovered] = useState(false);
  return (
    <div onClick={onClick} onMouseEnter={() => setHovered(true)} onMouseLeave={() => setHovered(false)}
      style={{
        background: "#111112",
        border: `1px solid ${hovered ? "rgba(227,111,71,0.3)" : "rgba(255,255,255,0.06)"}`,
        borderTop: "1px solid rgba(227,111,71,0.35)",
        borderRadius: "24px", padding: "22px", cursor: "pointer",
        transform: hovered ? "translateY(-3px)" : "translateY(0)",
        transition: "all 0.25s ease",
        boxShadow: hovered ? "0 16px 40px rgba(0,0,0,0.5)" : "none",
      }}>
      <div style={{ display: "flex", alignItems: "center", gap: "6px", marginBottom: "16px" }}>
        <span style={{ width: "7px", height: "7px", borderRadius: "50%", background: "#ff4444", display: "inline-block", boxShadow: "0 0 8px rgba(255,68,68,0.8)" }} />
        <span style={{ fontSize: "9px", fontWeight: 800, letterSpacing: "0.3em", color: "#ff4444", textTransform: "uppercase" }}>Live</span>
      </div>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "18px" }}>
        <TeamBlock name={match.team1} score={match.team1_score} highlight />
        <span style={{ fontSize: "11px", fontWeight: 800, color: "rgba(255,255,255,0.15)", letterSpacing: "0.1em" }}>VS</span>
        <TeamBlock name={match.team2} score={match.team2_score} />
      </div>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", paddingTop: "14px", borderTop: "1px solid rgba(255,255,255,0.04)" }}>
        <span style={{ fontSize: "10px", color: "rgba(255,255,255,0.25)", textTransform: "uppercase", letterSpacing: "0.08em" }}>{match.venue}</span>
        <button style={{
          padding: "7px 16px", background: "#E36F47", border: "none", borderRadius: "100px",
          color: "#fff", fontSize: "10px", fontWeight: 800, letterSpacing: "0.08em",
          textTransform: "uppercase", cursor: "pointer", boxShadow: "0 4px 16px rgba(227,111,71,0.4)",
        }}>Rate Players →</button>
      </div>
    </div>
  );
}

function PastCard({ match, onClick }: { match: Match; onClick: () => void }) {
  const [hovered, setHovered] = useState(false);
  return (
    <div onClick={onClick} onMouseEnter={() => setHovered(true)} onMouseLeave={() => setHovered(false)}
      style={{
        background: "#111112",
        border: `1px solid ${hovered ? "rgba(227,111,71,0.2)" : "rgba(255,255,255,0.05)"}`,
        borderRadius: "20px", padding: "16px 18px", cursor: "pointer",
        transform: hovered ? "translateY(-2px)" : "translateY(0)",
        transition: "all 0.2s ease",
      }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "12px" }}>
        <MiniTeam name={match.team1} score={match.team1_score} />
        <span style={{ fontSize: "9px", fontWeight: 800, color: "rgba(255,255,255,0.12)", letterSpacing: "0.1em" }}>VS</span>
        <MiniTeam name={match.team2} score={match.team2_score} />
      </div>
      <div style={{
        display: "flex", alignItems: "center", justifyContent: "space-between",
        background: "rgba(255,255,255,0.03)", borderRadius: "10px", padding: "7px 12px", marginBottom: "10px",
      }}>
        <span style={{ fontSize: "10px", fontWeight: 700, color: "rgba(255,255,255,0.4)", textTransform: "uppercase", letterSpacing: "0.05em" }}>{match.status}</span>
        <button style={{
          padding: "4px 12px", background: "transparent",
          border: "1px solid rgba(227,111,71,0.35)", borderRadius: "100px",
          color: "#E36F47", fontSize: "9px", fontWeight: 800,
          letterSpacing: "0.08em", textTransform: "uppercase", cursor: "pointer",
        }}>Rate →</button>
      </div>
      <div style={{ display: "flex", justifyContent: "space-between", fontSize: "9px", fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.07em" }}>
        <span style={{ color: "rgba(255,255,255,0.2)" }}>{match.venue}</span>
        <span style={{ color: "rgba(227,111,71,0.6)", fontWeight: 700 }}>{match.date}</span>
      </div>
    </div>
  );
}

// ─── Main ─────────────────────────────────────────────────────────────────────
export default function Home() {
  const navigate = useNavigate();
  const [liveMatches, setLiveMatches] = useState<Match[]>([]);
  const [pastMatches, setPastMatches] = useState<Match[]>([]);
  const [loading, setLoading] = useState(true);

  // Persisted favourite team
  const [favTeam, setFavTeam] = useState<string>(
    () => localStorage.getItem("sledgd_fav_team") || ""
  );
  const [showPicker, setShowPicker] = useState(false);

  const handleFavSelect = (code: string) => {
    setFavTeam(code);
    if (code) localStorage.setItem("sledgd_fav_team", code);
    else localStorage.removeItem("sledgd_fav_team");
  };

  useEffect(() => {
    fetch("http://localhost:4000/api/world-cup-matches")
      .then(res => res.json())
      .then(data => {
        if (!Array.isArray(data) || data.length === 0) {
          setLiveMatches(LIVE_FALLBACK); setPastMatches(PAST_FALLBACK); return;
        }
        const liveKeywords = ["live", "batting", "bowling", "innings", " ov)", "in progress"];
        const isLive = (m: Match) =>
          m.is_live === true || liveKeywords.some(k => (m.status || "").toLowerCase().includes(k));
        setLiveMatches(data.filter(isLive));
        setPastMatches(data.filter((m: Match) => !isLive(m)));
      })
      .catch(() => { setLiveMatches(LIVE_FALLBACK); setPastMatches(PAST_FALLBACK); })
      .finally(() => setLoading(false));
  }, []);

  const allMatches = [...liveMatches, ...pastMatches];
  const favMatches = favTeam
    ? allMatches.filter(m => m.team1.toUpperCase() === favTeam || m.team2.toUpperCase() === favTeam)
    : [];

  const handleMatchClick = (m: Match) => navigate(`/rate/${m.id}`);

  if (loading) return (
    <div style={{ minHeight: "100vh", background: "#0B0B0C", color: "#fff", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: "12px" }}>
      <div style={{ fontSize: "40px" }}>🏏</div>
      <p style={{ color: "rgba(255,255,255,0.4)", fontSize: "13px", margin: 0 }}>Loading matches…</p>
    </div>
  );

  return (
    <div style={{ minHeight: "100vh", background: "#0B0B0C", color: "#fff", fontFamily: "'DM Sans', sans-serif" }}>
      <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Bebas+Neue&family=DM+Sans:wght@400;700;800&display=swap" />

      <NavBar favTeam={favTeam} onFavClick={() => setShowPicker(true)} />

      {showPicker && (
        <TeamPickerModal
          current={favTeam}
          onSelect={handleFavSelect}
          onClose={() => setShowPicker(false)}
        />
      )}

      <div style={{ maxWidth: "1100px", margin: "0 auto", padding: "32px 24px", minHeight: "calc(100vh - 56px)" }}>

        {/* ── Fav team section at top ── */}
        {favTeam && (
          <FavTeamBanner team={favTeam} matches={favMatches} onMatchClick={handleMatchClick} />
        )}

        {/* ── Two-column split ── */}
        <div style={{ display: "grid", gridTemplateColumns: "1fr 40px 1fr" }}>

          {/* LEFT: Live */}
          <div style={{ paddingRight: "24px" }}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "20px" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                <span style={{ width: "8px", height: "8px", borderRadius: "50%", background: "#ff4444", display: "inline-block", boxShadow: "0 0 10px rgba(255,68,68,0.8)" }} />
                <h2 style={{ margin: 0, fontSize: "16px", fontWeight: 800, textTransform: "uppercase", letterSpacing: "0.02em" }}>Live Now</h2>
              </div>
              <span style={{ fontSize: "10px", fontWeight: 700, letterSpacing: "0.1em", textTransform: "uppercase", color: "rgba(255,255,255,0.25)" }}>{liveMatches.length} matches</span>
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
              {liveMatches.map(m => <LiveCard key={m.id} match={m} onClick={() => handleMatchClick(m)} />)}
            </div>
          </div>

          {/* Center divider */}
          <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: "12px" }}>
            <div style={{ flex: 1, width: "1px", background: "rgba(255,255,255,0.06)" }} />
            <span style={{ fontSize: "7px", fontWeight: 800, letterSpacing: "0.3em", textTransform: "uppercase", color: "rgba(255,255,255,0.1)", writingMode: "vertical-rl" }}>T20 WC 2026</span>
            <div style={{ flex: 1, width: "1px", background: "rgba(255,255,255,0.06)" }} />
          </div>

          {/* RIGHT: Past */}
          <div style={{ paddingLeft: "24px" }}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "20px" }}>
              <h2 style={{ margin: 0, fontSize: "16px", fontWeight: 800, textTransform: "uppercase", letterSpacing: "0.02em" }}>Recent Results</h2>
              <span style={{ fontSize: "10px", fontWeight: 700, letterSpacing: "0.1em", textTransform: "uppercase", color: "rgba(255,255,255,0.25)" }}>{pastMatches.length} logged</span>
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
              {pastMatches.map(m => <PastCard key={m.id} match={m} onClick={() => handleMatchClick(m)} />)}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
