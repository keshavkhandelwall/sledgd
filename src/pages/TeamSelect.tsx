import { useParams, useNavigate, useLocation } from "react-router-dom";
import { TeamBadge } from "../components/cricket";

// ── Design Tokens ───────────────────────────────────────────
const B = {
  bg:      "#0B0B0C",
  surface: "#111112",
  s2:      "#18181A",
  border:  "rgba(255,255,255,0.06)",
  accent:  "#E36F47",
  white:   "#FFFFFF",
  dim:     "rgba(255,255,255,0.3)",
};

const F = {
  h: "'Bebas Neue', sans-serif",
  b: "'DM Sans', sans-serif",
};

// Map team code to squad key used in PlayerRate.tsx
const SQUAD_KEY: Record<string, string> = {
  IND: "ind", PAK: "pak", AUS: "aus", ENG: "eng",
  NZ:  "nz",  SA:  "sa",  SL:  "sl",  WI:  "wi",
  BAN: "ban", AFG: "afg", IRE: "ire", ZIM: "zim",
  SCO: "sco", NED: "ned", NEP: "nep", USA: "usa",
};

export default function TeamSelect() {
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const match = location.state?.match;

  const team1Code = match?.team1 || "IND";
  const team2Code = match?.team2 || "PAK";
  const team1Full = match?.team1_full || team1Code;
  const team2Full = match?.team2_full || team2Code;

  const handleTeamClick = (teamCode: string) => {
    const squadKey = SQUAD_KEY[teamCode] || teamCode.toLowerCase();
    navigate(
      `/players/${id}/${squadKey}?t1=${encodeURIComponent(team1Full)}&t2=${encodeURIComponent(team2Full)}`,
      { state: { match } }
    );
  };

  return (
    <div style={{
      minHeight: "100vh", background: B.bg, color: B.white,
      display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center",
      padding: "24px", fontFamily: F.b,
    }}>
      {/* Head fonts for safety */}
      <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Bebas+Neue&family=DM+Sans:wght@400;700;800&display=swap" />

      {match && (
        <div style={{ 
          fontFamily: F.b, fontSize: 10, color: B.dim, fontWeight: 900, 
          letterSpacing: "0.3em", textTransform: "uppercase", marginBottom: 12 
        }}>
          {match.series || "Indian Premier League 2026"}
        </div>
      )}

      <h1 style={{ 
        fontFamily: F.h, fontSize: "clamp(32px, 8vw, 48px)", fontWeight: 800, 
        letterSpacing: "0.02em", margin: "0 0 8px 0", textTransform: "uppercase" 
      }}>
        Select Team
      </h1>
      <p style={{ 
        color: B.dim, fontSize: 11, letterSpacing: "0.4em", 
        textTransform: "uppercase", marginBottom: 60, fontWeight: 700 
      }}>
        Whose performance are you rating?
      </p>

      <div style={{ 
        display: "flex", flexWrap: "wrap", gap: 20, width: "100%", maxWidth: 800, 
        justifyContent: "center" 
      }}>
        {/* Team 1 Card */}
        <button
          onClick={() => handleTeamClick(team1Code)}
          style={{
            flex: "1 1 300px", background: `linear-gradient(135deg, ${B.surface} 0%, ${B.s2} 100%)`,
            border: `1px solid ${B.border}`, padding: "60px 40px", borderRadius: 32,
            cursor: "pointer", transition: "all 0.3s cubic-bezier(0.4, 0, 0.2, 1)",
            display: "flex", flexDirection: "column", alignItems: "center", position: "relative",
            outline: "none",
          }}
          onMouseEnter={(e) => {
            e.currentTarget.style.borderColor = B.accent;
            e.currentTarget.style.transform = "translateY(-8px) scale(1.02)";
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.borderColor = B.border;
            e.currentTarget.style.transform = "none";
          }}
        >
          <div style={{ marginBottom: 28 }}>
            <TeamBadge teamName={team1Code} size={90} />
          </div>
          <h2 style={{ 
            fontFamily: F.h, fontSize: 32, margin: 0, textTransform: "uppercase", 
            letterSpacing: "0.01em", color: B.white 
          }}>
            {team1Full}
          </h2>
          <div style={{ 
            fontSize: 12, fontWeight: 800, color: B.dim, 
            letterSpacing: "0.2em", marginTop: 8 
          }}>
            {team1Code}
          </div>
        </button>

        {/* Team 2 Card */}
        <button
          onClick={() => handleTeamClick(team2Code)}
          style={{
            flex: "1 1 300px", background: `linear-gradient(135deg, ${B.surface} 0%, ${B.s2} 100%)`,
            border: `1px solid ${B.border}`, padding: "60px 40px", borderRadius: 32,
            cursor: "pointer", transition: "all 0.3s cubic-bezier(0.4, 0, 0.2, 1)",
            display: "flex", flexDirection: "column", alignItems: "center", position: "relative",
            outline: "none",
          }}
          onMouseEnter={(e) => {
            e.currentTarget.style.borderColor = B.accent;
            e.currentTarget.style.transform = "translateY(-8px) scale(1.02)";
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.borderColor = B.border;
            e.currentTarget.style.transform = "none";
          }}
        >
          <div style={{ marginBottom: 28 }}>
            <TeamBadge teamName={team2Code} size={90} />
          </div>
          <h2 style={{ 
            fontFamily: F.h, fontSize: 32, margin: 0, textTransform: "uppercase", 
            letterSpacing: "0.01em", color: B.white 
          }}>
            {team2Full}
          </h2>
          <div style={{ 
            fontSize: 12, fontWeight: 800, color: B.dim, 
            letterSpacing: "0.2em", marginTop: 8 
          }}>
            {team2Code}
          </div>
        </button>
      </div>

      <button
        onClick={() => navigate(-1)}
        style={{
          marginTop: 60, background: "none", border: "none", color: B.dim,
          fontSize: 11, fontWeight: 900, textTransform: "uppercase",
          letterSpacing: "0.2em", cursor: "pointer", display: "flex", 
          alignItems: "center", gap: 8, transition: "color 0.2s"
        }}
        onMouseEnter={(e) => e.currentTarget.style.color = B.white}
        onMouseLeave={(e) => e.currentTarget.style.color = B.dim}
      >
        <span>←</span> Back to Scorecard
      </button>
    </div>
  );
}
