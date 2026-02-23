import { useState, useEffect } from "react";
import { useParams, useNavigate, useLocation } from "react-router-dom";

// ── ESPN Cricinfo player photo helper ──────────────────────
// ESPN hosts headshots at a predictable CDN URL using player ID
// We map common player names to their ESPN IDs
const ESPN_PLAYER_IDS: Record<string, string> = {
  // India
  "rohit sharma": "34102", "virat kohli": "253802", "shubman gill": "1174287",
  "suryakumar yadav": "1207645", "hardik pandya": "625371", "rishabh pant": "931581",
  "kl rahul": "422108", "ishan kishan": "1151232", "abhishek sharma": "1434351",
  "tilak varma": "1434359", "shivam dube": "1148968", "rinku singh": "1158393",
  "kuldeep yadav": "559235", "yuzvendra chahal": "433208", "arshdeep singh": "1209989",
  "mohammed siraj": "1175427", "jasprit bumrah": "625383", "ravindra jadeja": "234675",
  "axar patel": "554691", "varun chakaravarthy": "1270913",
  // Pakistan
  "babar azam": "348144", "shaheen afridi": "1175580", "mohammad rizwan": "311680",
  "shadab khan": "793463", "haris rauf": "1213985", "naseem shah": "1282591",
  "fakhar zaman": "71655", "saim ayub": "1432834",
  // Australia
  "pat cummins": "492681", "david warner": "219889", "steve smith": "267192",
  "travis head": "434986", "mitchell starc": "311592", "josh hazlewood": "311469",
  "adam zampa": "432598", "marcus stoinis": "559212", "glenn maxwell": "366733",
  // England
  "jos buttler": "308967", "ben stokes": "481896", "jofra archer": "669855",
  "adil rashid": "233906", "mark wood": "492481", "sam curran": "974227",
  "harry brook": "1151765", "phil salt": "1151830",
  // New Zealand
  "kane williamson": "277906", "trent boult": "389720", "tim southee": "206696",
  "devon conway": "1133500", "martin guptill": "75180", "mitchell santner": "559234",
  // South Africa
  "quinton de kock": "600498", "kagiso rabada": "600498", "anrich nortje": "969828",
  "david miller": "311698", "aiden markram": "823064",
  // West Indies
  "nicholas pooran": "800113", "andre russell": "247008", "sunil narine": "311667",
  "shimron hetmyer": "793463", "shai hope": "632888",
  // Afghanistan
  "rashid khan": "793463", "mohammad nabi": "234035", "mujeeb ur rahman": "1178429",
};

function getPlayerPhoto(name: string): string {
  const key = name.toLowerCase().trim();
  // Check exact match first
  if (ESPN_PLAYER_IDS[key]) {
    return `http://localhost:4000/api/player-image/${ESPN_PLAYER_IDS[key]}`;
  }
  // Check partial match (e.g. "V. Kohli" → "virat kohli")
  for (const [k, id] of Object.entries(ESPN_PLAYER_IDS)) {
    const lastName = k.split(" ").pop() || "";
    if (key.includes(lastName) && lastName.length > 3) {
      return `http://localhost:4000/api/player-image/${id}`;
    }
  }
  // Fallback to ui-avatars
  const clean = name.replace(/\./g, "").replace(/\s+/g, "+");
  return `https://ui-avatars.com/api/?name=${clean}&size=128&background=1a1a1a&color=ffffff&bold=true&format=png`;
}

// ── Smart player photo component ────────────────────────────
function PlayerAvatar({ name, size = 48 }: { name: string; size?: number }) {
  const [src, setSrc] = useState(getPlayerPhoto(name));
  const fallback = `https://ui-avatars.com/api/?name=${name.replace(/\s+/g, "+")}&size=128&background=1a1a1a&color=ffffff&bold=true`;

  return (
    <img
      src={src}
      alt={name}
      onError={() => setSrc(fallback)}
      style={{
        width: size, height: size, borderRadius: "50%",
        objectFit: "cover", objectPosition: "top",
        background: "#1a1a1b"
      }}
    />
  );
}

// ── Team badge with photo ────────────────────────────────────
function TeamBadge({ code, full, score, highlight }: { code: string; full: string; score?: string; highlight?: boolean }) {
  // Try ESPN team logo
  const teamLogoMap: Record<string, string> = {
    "IND": "https://p.espncdn.com/i/teamlogos/cricket/500/6.png",
    "PAK": "https://p.espncdn.com/i/teamlogos/cricket/500/7.png",
    "AUS": "https://p.espncdn.com/i/teamlogos/cricket/500/2.png",
    "ENG": "https://p.espncdn.com/i/teamlogos/cricket/500/1.png",
    "SA":  "https://p.espncdn.com/i/teamlogos/cricket/500/8.png",
    "NZ":  "https://p.espncdn.com/i/teamlogos/cricket/500/5.png",
    "SL":  "https://p.espncdn.com/i/teamlogos/cricket/500/9.png",
    "WI":  "https://p.espncdn.com/i/teamlogos/cricket/500/4.png",
    "BAN": "https://p.espncdn.com/i/teamlogos/cricket/500/25.png",
    "AFG": "https://p.espncdn.com/i/teamlogos/cricket/500/40.png",
  };

  const [logoSrc, setLogoSrc] = useState(teamLogoMap[code] || "");

  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "10px", flex: 1 }}>
      <div style={{
        width: "80px", height: "80px", borderRadius: "50%",
        background: "#1a1a1b", border: `2px solid ${highlight ? "rgba(227,111,71,0.4)" : "rgba(255,255,255,0.08)"}`,
        display: "flex", alignItems: "center", justifyContent: "center",
        overflow: "hidden", boxShadow: highlight ? "0 0 24px rgba(227,111,71,0.2)" : "none"
      }}>
        {logoSrc ? (
          <img src={logoSrc} alt={code} onError={() => setLogoSrc("")}
            style={{ width: "60px", height: "60px", objectFit: "contain" }} />
        ) : (
          <span style={{ fontSize: "14px", fontWeight: 800, color: "rgba(255,255,255,0.7)" }}>{code}</span>
        )}
      </div>
      <span style={{ fontSize: "20px", fontWeight: 900, letterSpacing: "0.04em", textTransform: "uppercase" }}>{code}</span>
      {score && (
        <span style={{ fontSize: "18px", fontWeight: 700, color: highlight ? "#E36F47" : "rgba(255,255,255,0.55)" }}>
          {score}
        </span>
      )}
      <span style={{ fontSize: "11px", color: "rgba(255,255,255,0.3)", textAlign: "center" }}>{full}</span>
    </div>
  );
}

// ── Info row ─────────────────────────────────────────────────
function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <div style={{
      display: "flex", justifyContent: "space-between", alignItems: "center",
      padding: "12px 0", borderBottom: "1px solid rgba(255,255,255,0.04)"
    }}>
      <span style={{ fontSize: "12px", color: "rgba(255,255,255,0.35)", textTransform: "uppercase", letterSpacing: "0.08em" }}>{label}</span>
      <span style={{ fontSize: "13px", fontWeight: 700 }}>{value}</span>
    </div>
  );
}

// ── Match Rating Component ───────────────────────────────────
function MatchRating({ matchId }: { matchId: string }) {
  const [hovered, setHovered] = useState(0);
  const [selected, setSelected] = useState(0);
  const [review, setReview] = useState("");
  const [submitted, setSubmitted] = useState(false);

  // Load existing rating from localStorage
  useEffect(() => {
    const saved = localStorage.getItem(`match_rating_${matchId}`);
    if (saved) {
      const data = JSON.parse(saved);
      setSelected(data.stars || 0);
      setReview(data.review || "");
      setSubmitted(true);
    }
  }, [matchId]);

  const handleSubmit = () => {
    if (!selected && !review.trim()) return;
    localStorage.setItem(`match_rating_${matchId}`, JSON.stringify({ stars: selected, review: review.trim() }));
    setSubmitted(true);
  };

  const handleEdit = () => setSubmitted(false);

  const starColor = (idx: number) => {
    const active = hovered || selected;
    if (idx <= active) return "#E36F47";
    return "rgba(255,255,255,0.1)";
  };

  return (
    <div style={{
      background: "#111112", border: "1px solid rgba(255,255,255,0.05)",
      borderRadius: "24px", padding: "22px 24px", marginBottom: "16px"
    }}>
      <p style={{ fontSize: "10px", fontWeight: 800, letterSpacing: "0.2em", textTransform: "uppercase", color: "rgba(255,255,255,0.2)", margin: "0 0 16px" }}>
        Rate This Match
      </p>

      {submitted ? (
        /* Submitted state */
        <div>
          <div style={{ display: "flex", alignItems: "center", gap: "4px", marginBottom: "10px" }}>
            {[1,2,3,4,5].map(i => (
              <svg key={i} width="22" height="22" viewBox="0 0 24 24" fill={i <= selected ? "#E36F47" : "rgba(255,255,255,0.08)"}>
                <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/>
              </svg>
            ))}
            <span style={{ marginLeft: "8px", fontSize: "11px", color: "rgba(255,255,255,0.3)", fontWeight: 700 }}>
              {selected > 0 ? `${selected}/5` : "No stars"}
            </span>
          </div>
          {review && (
            <p style={{ fontSize: "13px", color: "rgba(255,255,255,0.5)", margin: "0 0 12px", lineHeight: 1.5, fontStyle: "italic" }}>
              "{review}"
            </p>
          )}
          <button onClick={handleEdit} style={{
            background: "none", border: "1px solid rgba(255,255,255,0.08)",
            borderRadius: "100px", padding: "5px 14px",
            color: "rgba(255,255,255,0.3)", fontSize: "10px", fontWeight: 800,
            letterSpacing: "0.1em", textTransform: "uppercase", cursor: "pointer"
          }}>Edit</button>
        </div>
      ) : (
        /* Rating input state */
        <div>
          {/* Stars */}
          <div style={{ display: "flex", alignItems: "center", gap: "6px", marginBottom: "16px" }}>
            {[1,2,3,4,5].map(i => (
              <button key={i}
                onMouseEnter={() => setHovered(i)}
                onMouseLeave={() => setHovered(0)}
                onClick={() => setSelected(selected === i ? 0 : i)}
                style={{ background: "none", border: "none", padding: "2px", cursor: "pointer", transition: "transform 0.15s",
                  transform: (hovered || selected) >= i ? "scale(1.15)" : "scale(1)" }}
              >
                <svg width="28" height="28" viewBox="0 0 24 24"
                  fill={starColor(i)}
                  style={{ filter: i <= (hovered || selected) ? "drop-shadow(0 0 6px rgba(227,111,71,0.5))" : "none", transition: "all 0.15s" }}
                >
                  <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/>
                </svg>
              </button>
            ))}
            {selected > 0 && (
              <span style={{ marginLeft: "4px", fontSize: "12px", color: "#E36F47", fontWeight: 800 }}>
                {["", "Poor", "Fair", "Good", "Great", "Classic"][selected]}
              </span>
            )}
          </div>

          {/* Review text */}
          <textarea
            value={review}
            onChange={e => setReview(e.target.value)}
            placeholder="Add a review… (optional)"
            maxLength={280}
            rows={3}
            style={{
              width: "100%", background: "rgba(255,255,255,0.03)",
              border: "1px solid rgba(255,255,255,0.07)", borderRadius: "14px",
              padding: "12px 14px", color: "rgba(255,255,255,0.7)",
              fontSize: "13px", fontFamily: "'DM Sans', sans-serif",
              resize: "none", outline: "none", boxSizing: "border-box",
              marginBottom: "12px", lineHeight: 1.5,
              transition: "border 0.2s"
            }}
            onFocus={e => e.currentTarget.style.border = "1px solid rgba(227,111,71,0.3)"}
            onBlur={e => e.currentTarget.style.border = "1px solid rgba(255,255,255,0.07)"}
          />
          {review.length > 0 && (
            <div style={{ textAlign: "right", fontSize: "10px", color: "rgba(255,255,255,0.2)", marginBottom: "12px", marginTop: "-8px" }}>
              {review.length}/280
            </div>
          )}

          {/* Submit */}
          <button
            onClick={handleSubmit}
            disabled={!selected && !review.trim()}
            style={{
              width: "100%", padding: "12px",
              background: (selected || review.trim()) ? "rgba(227,111,71,0.12)" : "rgba(255,255,255,0.03)",
              border: `1px solid ${(selected || review.trim()) ? "rgba(227,111,71,0.3)" : "rgba(255,255,255,0.06)"}`,
              borderRadius: "14px",
              color: (selected || review.trim()) ? "#E36F47" : "rgba(255,255,255,0.2)",
              fontSize: "11px", fontWeight: 800, letterSpacing: "0.12em",
              textTransform: "uppercase", cursor: (selected || review.trim()) ? "pointer" : "default",
              transition: "all 0.2s", fontFamily: "'DM Sans', sans-serif"
            }}
          >
            {selected || review.trim() ? "Save Rating" : "Select stars or write a review"}
          </button>
        </div>
      )}
    </div>
  );
}

// ── MAIN ─────────────────────────────────────────────────────
export default function MatchDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const [match, setMatch] = useState<any>(location.state?.match || null);
  const [loading, setLoading] = useState(!location.state?.match);

  useEffect(() => {
    // If we already have match data from navigation state, skip API call
    if (location.state?.match) {
      setLoading(false);
      return;
    }
    // Otherwise fetch from backend
    fetch(`http://localhost:4000/api/match/${id}`)
      .then(res => res.json())
      .then(data => {
        if (data.success && data.match) setMatch(data.match);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, [id]);

  if (loading) {
    return (
      <div style={{ minHeight: "100vh", background: "#0B0B0C", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", flexDirection: "column", gap: "12px", fontFamily: "'DM Sans', sans-serif" }}>
        <div style={{ fontSize: "40px" }}>🏏</div>
        <p style={{ color: "rgba(255,255,255,0.4)", fontSize: "13px" }}>Loading match…</p>
      </div>
    );
  }

  if (!match) {
    return (
      <div style={{ minHeight: "100vh", background: "#0B0B0C", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", flexDirection: "column", gap: "16px", fontFamily: "'DM Sans', sans-serif" }}>
        <p style={{ color: "rgba(255,255,255,0.4)" }}>Match not found</p>
        <button onClick={() => navigate("/home")} style={{ padding: "10px 24px", background: "#E36F47", border: "none", borderRadius: "100px", color: "#fff", fontWeight: 800, cursor: "pointer" }}>
          Back to Home
        </button>
      </div>
    );
  }

  const t1 = match.team1_full || match.team1 || "Team 1";
  const t2 = match.team2_full || match.team2 || "Team 2";

  return (
    <div style={{ minHeight: "100vh", background: "#0B0B0C", color: "#fff", fontFamily: "'DM Sans', sans-serif" }}>
      <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Bebas+Neue&family=DM+Sans:wght@400;700;800;900&display=swap" />

      {/* Sticky mini nav */}
      <nav style={{
        position: "sticky", top: 0, zIndex: 100,
        display: "flex", alignItems: "center", gap: "12px",
        padding: "0 24px", height: "52px",
        background: "rgba(11,11,12,0.92)", backdropFilter: "blur(20px)",
        borderBottom: "1px solid rgba(255,255,255,0.05)"
      }}>
        <button onClick={() => navigate("/home")} style={{
          background: "none", border: "none", color: "rgba(255,255,255,0.4)",
          cursor: "pointer", fontSize: "13px", fontWeight: 700, display: "flex", alignItems: "center", gap: "6px"
        }}>← Back</button>
        <span style={{ color: "rgba(255,255,255,0.1)" }}>|</span>
        <span style={{ fontSize: "11px", fontWeight: 800, textTransform: "uppercase", letterSpacing: "0.12em", color: "rgba(255,255,255,0.3)" }}>
          Match Detail
        </span>
        {match.is_live && (
          <span style={{
            marginLeft: "auto", display: "flex", alignItems: "center", gap: "5px",
            fontSize: "9px", fontWeight: 800, color: "#ff4444", letterSpacing: "0.2em", textTransform: "uppercase"
          }}>
            <span style={{ width: "6px", height: "6px", borderRadius: "50%", background: "#ff4444", boxShadow: "0 0 8px #ff4444" }} />
            Live
          </span>
        )}
      </nav>

      <div style={{ maxWidth: "640px", margin: "0 auto", padding: "32px 24px" }}>

        {/* Series label */}
        <div style={{ textAlign: "center", marginBottom: "10px" }}>
          <span style={{ fontSize: "10px", fontWeight: 800, letterSpacing: "0.25em", textTransform: "uppercase", color: "#E36F47" }}>
            {match.matchType || "T20"} · {match.series || "ICC T20 World Cup 2026"}
          </span>
        </div>

        {/* Title */}
        <h1 style={{
          textAlign: "center", fontFamily: "'Bebas Neue', sans-serif",
          fontSize: "clamp(32px, 7vw, 52px)", fontWeight: 400,
          letterSpacing: "0.04em", margin: "0 0 6px", lineHeight: 1.1
        }}>
          {t1} vs {t2}
        </h1>

        <p style={{ textAlign: "center", fontSize: "12px", color: "rgba(255,255,255,0.3)", margin: "0 0 32px" }}>
          {match.venue} · {match.date}
        </p>

        {/* Score card */}
        <div style={{
          background: "#111112", border: "1px solid rgba(255,255,255,0.06)",
          borderRadius: "28px", padding: "32px 24px", marginBottom: "16px"
        }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
            <TeamBadge code={match.team1} full={t1} score={match.team1_score !== "---" ? match.team1_score : undefined} highlight />
            <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "8px" }}>
              <span style={{ fontSize: "13px", fontWeight: 800, color: "rgba(255,255,255,0.15)", letterSpacing: "0.15em" }}>VS</span>
              {match.is_live && (
                <span style={{ fontSize: "8px", fontWeight: 800, color: "#ff4444", letterSpacing: "0.2em", textTransform: "uppercase" }}>● LIVE</span>
              )}
            </div>
            <TeamBadge code={match.team2} full={t2} score={match.team2_score !== "---" ? match.team2_score : undefined} />
          </div>

          {/* Status bar */}
          <div style={{
            marginTop: "24px", paddingTop: "16px", borderTop: "1px solid rgba(255,255,255,0.05)",
            textAlign: "center"
          }}>
            <span style={{
              display: "inline-block", padding: "6px 18px", borderRadius: "100px",
              fontSize: "11px", fontWeight: 800, textTransform: "uppercase", letterSpacing: "0.1em",
              background: match.is_live ? "rgba(255,68,68,0.15)" : "rgba(255,255,255,0.05)",
              color: match.is_live ? "#ff6b6b" : "rgba(255,255,255,0.4)",
              border: match.is_live ? "1px solid rgba(255,68,68,0.3)" : "1px solid rgba(255,255,255,0.07)"
            }}>
              {match.status || "Upcoming"}
            </span>
          </div>
        </div>

        {/* Match info */}
        <div style={{
          background: "#111112", border: "1px solid rgba(255,255,255,0.05)",
          borderRadius: "24px", padding: "20px 24px", marginBottom: "24px"
        }}>
          <p style={{ fontSize: "10px", fontWeight: 800, letterSpacing: "0.2em", textTransform: "uppercase", color: "rgba(255,255,255,0.2)", margin: "0 0 4px" }}>Match Information</p>
          <InfoRow label="Venue"  value={match.venue  || "TBA"} />
          <InfoRow label="Date"   value={match.date   || "TBA"} />
          <InfoRow label="Format" value={match.matchType || "T20"} />
          <InfoRow label="Series" value={match.series || "ICC Tournament"} />
        </div>

        {/* Match Rating */}
        <MatchRating matchId={id || ""} />

        {/* Rate Players button */}
        <button
          onClick={() => navigate(`/team/${id}`, { state: { match } })}
          style={{
            width: "100%", padding: "18px",
            background: "linear-gradient(135deg, #E36F47, #d4593a)",
            border: "none", borderRadius: "20px",
            color: "#fff", fontSize: "13px", fontWeight: 900,
            textTransform: "uppercase", letterSpacing: "0.18em",
            cursor: "pointer", boxShadow: "0 8px 32px rgba(227,111,71,0.35)",
            transition: "all 0.2s"
          }}
          onMouseEnter={e => e.currentTarget.style.transform = "translateY(-2px)"}
          onMouseLeave={e => e.currentTarget.style.transform = "translateY(0)"}
        >
          Rate Players →
        </button>
      </div>
    </div>
  );
}

// Export the helper so PlayerRate.tsx can use it too
export { getPlayerPhoto, PlayerAvatar };
