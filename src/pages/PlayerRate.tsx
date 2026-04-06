import { useState } from "react";
import { useParams, useNavigate, useSearchParams } from "react-router-dom";
import { SQUADS, getSquadKey, getPlayerImg, type Player } from "../data/squads";
import { TeamBadge, ratingColor } from "../components/cricket";

// ── Brand ─────────────────────────────────────────────────────
const B = {
  bg:      "#0A0A0A",
  surface: "#111111",
  s2:      "#181818",
  border:  "rgba(255,255,255,0.07)",
  white:   "#FFFFFF",
  dim:     "rgba(255,255,255,0.4)",
  dimmer:  "rgba(255,255,255,0.18)",
  green:   "#00FF1E",
  red:     "#FF3B3B",
};
const F = { h: "'Bebas Neue', sans-serif", b: "'DM Sans', sans-serif" };

const API = import.meta.env.VITE_API_URL ?? "http://localhost:4000";

// ── IPL team colors ───────────────────────────────────────────
const IPL_COLORS: Record<string, string> = {
  csk:"#F9CD05", mi:"#004BA0", rcb:"#EC1C24", kkr:"#3A225D",
  srh:"#F26522", rr:"#EA1A85", pbks:"#ED1B24", dc:"#0078BC",
  gt:"#C8A951", lsg:"#A72056",
};



// ── Player photo ──────────────────────────────────────────────
function PlayerAvatar({ player, size = 48 }: { player: Player; size?: number }) {
  const [err, setErr] = useState(false);
  const initials = player.name.split(" ").map(w => w[0]).join("").slice(0, 2).toUpperCase();
  return (
    <div style={{
      width: size, height: size, borderRadius: "50%",
      overflow: "hidden", flexShrink: 0,
      background: B.s2, border: `1.5px solid ${B.border}`,
    }}>
      {!err ? (
        <img
          src={`${player.localImg}.webp`} alt={player.name}
          onError={(e) => {
            const t = e.target as HTMLImageElement;
            const espn = getPlayerImg(player.localImg);
            if (t.src !== espn && espn) t.src = espn;
            else setErr(true);
          }}
          style={{ width: "100%", height: "100%", objectFit: "cover", objectPosition: "top" }}
        />
      ) : (
        <div style={{
          width: "100%", height: "100%", display: "flex",
          alignItems: "center", justifyContent: "center",
          fontSize: size * 0.3, fontWeight: 700, color: B.dim,
          fontFamily: F.b,
        }}>{initials}</div>
      )}
    </div>
  );
}

// ── Rating display ────────────────────────────────────────────
function RatingBadge({ value }: { value: number }) {
  const colorObj = ratingColor(value);
  const color = typeof colorObj === "string" ? colorObj : colorObj.bg;
  return (
    <span style={{
      fontFamily: F.h, fontSize: 22, letterSpacing: "0.05em",
      color: value === 0 ? B.dimmer : color,
      minWidth: 48, textAlign: "right",
    }}>
      {value === 0 ? "0.0" : value.toFixed(1)}
    </span>
  );
}

// ── Rating Bottom Sheet ───────────────────────────────────────
function RatingSheet({ player, rating, onChange, onClose }: {
  player: Player; rating: number; onChange: (v: number) => void; onClose: () => void;
}) {
  const colorObj = ratingColor(rating);
  const color = typeof colorObj === "string" ? colorObj : colorObj.bg;
  const initials = player.name.split(" ").map(w => w[0]).join("").slice(0, 2).toUpperCase();
  const [imgErr, setImgErr] = useState(false);

  return (
    <>
      <div onClick={onClose} style={{
        position: "fixed", inset: 0, zIndex: 400,
        background: "rgba(0,0,0,0.85)", backdropFilter: "blur(8px)",
      }} />
      <div style={{
        position: "fixed", bottom: 0, left: 0, right: 0, zIndex: 401,
        background: B.surface, borderRadius: "20px 20px 0 0",
        borderTop: `1px solid ${B.border}`,
        padding: "12px 24px 44px",
      }}>
        <style>{`
          .rslide{-webkit-appearance:none;appearance:none;width:100%;height:4px;border-radius:2px;background:#222;outline:none;cursor:pointer;}
          .rslide::-webkit-slider-thumb{-webkit-appearance:none;width:24px;height:24px;border-radius:50%;background:${color};border:3px solid ${B.bg};cursor:pointer;}
        `}</style>

        {/* Handle */}
        <div style={{ width: 36, height: 4, background: B.border, borderRadius: 2, margin: "0 auto 20px" }} />

        {/* Player row */}
        <div style={{ display: "flex", alignItems: "center", gap: 14, marginBottom: 24 }}>
          <div style={{ width: 64, height: 64, borderRadius: "50%", overflow: "hidden", border: `2px solid ${color}`, flexShrink: 0 }}>
            {!imgErr ? (
              <img src={`${player.localImg}.webp`} alt={player.name}
                onError={() => setImgErr(true)}
                style={{ width: "100%", height: "100%", objectFit: "cover", objectPosition: "top" }} />
            ) : (
              <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", background: B.s2, fontFamily: F.b, fontSize: 20, color: B.dim }}>{initials}</div>
            )}
          </div>
          <div style={{ flex: 1 }}>
            <div style={{ fontFamily: F.b, fontSize: 16, fontWeight: 700, color: B.white }}>{player.name}</div>
            <div style={{ fontFamily: F.b, fontSize: 11, color: B.dim, textTransform: "uppercase", letterSpacing: "0.12em" }}>
              {player.role}{player.isCaptain ? " · C" : ""}{player.isWK ? " · WK" : ""}
            </div>
          </div>
          <div style={{
            fontFamily: F.h, fontSize: 40, letterSpacing: "0.05em",
            color: rating === 0 ? B.dimmer : color,
          }}>{rating === 0 ? "0.0" : rating.toFixed(1)}</div>
        </div>

        {/* Color track */}
        <div style={{ display: "flex", height: 5, borderRadius: 3, overflow: "hidden", marginBottom: 12, gap: 2 }}>
          <div style={{ flex: 1, background: B.red, borderRadius: "3px 0 0 3px" }} />
          <div style={{ flex: 1, background: "#FF9800" }} />
          <div style={{ flex: 1, background: B.green }} />
          <div style={{ flex: 1, background: "#1E88E5", borderRadius: "0 3px 3px 0" }} />
        </div>

        {/* Slider */}
        <input type="range" min={0} max={10} step={0.1} value={rating}
          onChange={e => onChange(parseFloat(e.target.value))} className="rslide" />

        {/* Labels */}
        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 9, color: B.dimmer, fontFamily: F.b, letterSpacing: "0.1em", textTransform: "uppercase", margin: "6px 0 20px" }}>
          <span>Poor</span><span>Average</span><span>Good</span><span>Elite</span>
        </div>

        <button onClick={onClose} style={{
          width: "100%", padding: 16, background: B.white,
          border: "none", borderRadius: 12, color: B.bg,
          fontFamily: F.b, fontSize: 13, fontWeight: 800,
          cursor: "pointer", letterSpacing: "0.06em",
        }}>✓ Confirm</button>
      </div>
    </>
  );
}

// ── Player Row ────────────────────────────────────────────────
function PlayerRow({ player, rating, onTap }: {
  player: Player; rating: number; onTap: () => void;
}) {
  const [hov, setHov] = useState(false);
  return (
    <div onClick={onTap} onMouseEnter={() => setHov(true)} onMouseLeave={() => setHov(false)}
      style={{
        display: "flex", alignItems: "center", gap: 14,
        padding: "12px 20px", cursor: "pointer",
        background: hov ? B.s2 : "transparent",
        borderBottom: `1px solid ${B.border}`,
        transition: "background 0.15s",
      }}>
      <PlayerAvatar player={player} size={48} />
      <div style={{ flex: 1 }}>
        <div style={{ fontFamily: F.b, fontSize: 15, fontWeight: 600, color: B.white }}>
          {player.name}
          {player.isCaptain && <span style={{ marginLeft: 6, fontSize: 10, color: "#FFD700", fontWeight: 800 }}>C</span>}
          {player.isWK && <span style={{ marginLeft: 4, fontSize: 10, color: B.dim, fontWeight: 700 }}>WK</span>}
        </div>
        <div style={{ fontFamily: F.b, fontSize: 11, color: B.dim, textTransform: "uppercase", letterSpacing: "0.1em", marginTop: 2 }}>
          {player.role}
        </div>
      </div>
      <RatingBadge value={rating} />
    </div>
  );
}

// ── Team Tab ──────────────────────────────────────────────────
function TeamTab({ label, active, color, onClick, teamKey }: { label: string; active: boolean; color: string; onClick: () => void; teamKey: string }) {
  return (
    <button onClick={onClick} style={{
      flex: 1, padding: "10px 8px", border: "none",
      background: active ? "rgba(255,255,255,0.08)" : "rgba(255,255,255,0.03)",
      borderBottom: active ? `2px solid ${color}` : "2px solid transparent",
      color: active ? B.white : B.dim,
      fontFamily: F.b, fontSize: 13, fontWeight: 700,
      cursor: "pointer", transition: "all 0.2s",
      borderRadius: "12px 12px 4px 4px",
      display: "flex", alignItems: "center", justifyContent: "center", gap: 10,
    }}>
      <TeamBadge teamName={teamKey} size={20} />
      <span>{label}</span>
    </button>
  );
}

// ── Main ──────────────────────────────────────────────────────
export default function PlayerRate() {
  const { id, teamId } = useParams<{ id: string; teamId: string }>();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const t1Full = searchParams.get("t1") || "";
  const t2Full = searchParams.get("t2") || "";

  // Determine both teams
  const team1Key = getSquadKey(teamId || "");
  const team2Key = getSquadKey(t2Full);

  const squad1 = SQUADS[team1Key] || null;
  const squad2 = SQUADS[team2Key] || null;

  const [activeTeam, setActiveTeam] = useState<"team1" | "team2">("team1");
  const [ratings, setRatings]       = useState<Record<string, number>>({});
  const [active, setActive]         = useState<Player | null>(null);

  const currentSquad = activeTeam === "team1" ? squad1 : squad2;
  const currentKey   = activeTeam === "team1" ? team1Key : team2Key;
  const currentLabel = activeTeam === "team1" ? (t1Full || team1Key.toUpperCase()) : (t2Full || team2Key.toUpperCase());
  const teamColor1   = IPL_COLORS[team1Key] || B.white;
  const teamColor2   = IPL_COLORS[team2Key] || B.white;

  const allPlayers: Player[] = currentSquad
    ? Object.values(currentSquad).flat().filter((p): p is Player => typeof p !== "string" && !!p)
    : [];
  const ratedCount = Object.keys(ratings).length;

  const handleFinalize = async () => {
    if (ratedCount === 0) { alert("Rate at least one player!"); return; }
    const matchLog = {
      id, team: currentLabel, ratings,
      date: new Date().toISOString(),
      matchName: t1Full && t2Full ? `${t1Full} vs ${t2Full}` : currentLabel,
    };
    const logs = JSON.parse(localStorage.getItem("loggedMatches") || "[]");
    localStorage.setItem("loggedMatches", JSON.stringify([matchLog, ...logs.filter((m: any) => m.id !== id)]));
    try {
      await fetch(`${API}/api/save-ratings`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ matchId: id, team: currentLabel, ratings }),
      });
    } catch {}
    navigate(`/share/${id}?team=${encodeURIComponent(currentLabel)}&t1=${encodeURIComponent(t1Full)}&t2=${encodeURIComponent(t2Full)}`);
  };

  return (
    <div style={{ minHeight: "100vh", background: B.bg, color: B.white, paddingBottom: 100, fontFamily: F.b }}>
      <style>{`@import url('https://fonts.googleapis.com/css2?family=Bebas+Neue&family=DM+Sans:wght@400;600;700;800&display=swap'); *{box-sizing:border-box;}`}</style>

      {/* Header */}
      <div style={{
        position: "sticky", top: 0, zIndex: 100,
        background: "rgba(10,10,10,0.96)", backdropFilter: "blur(20px)",
        borderBottom: `1px solid ${B.border}`,
      }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "14px 20px 10px" }}>
          <button onClick={() => navigate(-1)} style={{ background: "none", border: "none", color: B.dim, fontSize: 24, cursor: "pointer", padding: 0 }}>‹</button>
          <span style={{ fontFamily: F.h, fontSize: 20, letterSpacing: "0.1em", color: B.white }}>RATE PLAYERS</span>
          <div style={{ fontFamily: F.b, fontSize: 12, fontWeight: 700, color: ratedCount > 0 ? B.green : B.dimmer }}>
            {ratedCount}/{allPlayers.length}
          </div>
        </div>

        {/* Progress bar */}
        <div style={{ height: 2, background: B.s2 }}>
          <div style={{ height: "100%", width: `${allPlayers.length ? (ratedCount / allPlayers.length) * 100 : 0}%`, background: B.green, transition: "width 0.3s" }} />
        </div>

        {/* Team tabs */}
        <div style={{ display: "flex", gap: 8, padding: "10px 16px" }}>
          <TeamTab 
            label={t1Full || team1Key.toUpperCase()} 
            teamKey={team1Key}
            active={activeTeam === "team1"} 
            color={teamColor1} 
            onClick={() => setActiveTeam("team1")} 
          />
          {squad2 && (
            <TeamTab 
              label={t2Full || team2Key.toUpperCase()} 
              teamKey={team2Key}
              active={activeTeam === "team2"} 
              color={teamColor2} 
              onClick={() => setActiveTeam("team2")} 
            />
          )}
        </div>
      </div>

      {/* Player list */}
      {!currentSquad ? (
        <div style={{ padding: 40, textAlign: "center", color: B.dim, fontFamily: F.b }}>
          No squad data for {currentLabel}
        </div>
      ) : (
        Object.entries(currentSquad).map(([category, players]) => (
          <div key={category}>
            {/* Category header */}
            <div style={{
              padding: "10px 20px", background: B.s2,
              fontFamily: F.b, fontSize: 11, fontWeight: 700,
              color: B.dimmer, letterSpacing: "0.15em", textTransform: "uppercase",
              borderBottom: `1px solid ${B.border}`,
            }}>{category}</div>

            {/* Players */}
            {category !== "IMPACT" && (players as Player[]).map(player => (
              <PlayerRow
                key={player.name}
                player={player}
                rating={ratings[player.name] ?? 0}
                onTap={() => setActive(active?.name === player.name ? null : player)}
              />
            ))}
          </div>
        ))
      )}

      {/* Rating sheet */}
      {active && (
        <RatingSheet
          player={active}
          rating={ratings[active.name] ?? 0}
          onChange={v => setRatings(prev => ({ ...prev, [active.name]: v }))}
          onClose={() => setActive(null)}
        />
      )}

      {/* Finalize button */}
      <div style={{
        position: "fixed", bottom: 0, left: 0, right: 0,
        padding: "14px 20px 32px",
        background: `linear-gradient(to top, ${B.bg} 70%, transparent)`,
        zIndex: 200,
      }}>
        <button onClick={handleFinalize} disabled={ratedCount === 0} style={{
          width: "100%", padding: 16, border: "none", borderRadius: 12,
          background: ratedCount > 0 ? B.white : B.s2,
          color: ratedCount > 0 ? B.bg : B.dimmer,
          fontFamily: F.b, fontSize: 14, fontWeight: 800,
          cursor: ratedCount > 0 ? "pointer" : "default",
          transition: "all 0.2s", letterSpacing: "0.04em",
        }}>
          {ratedCount === 0 ? "Tap a player to rate" : `Finalize & Share →  (${ratedCount} rated)`}
        </button>
      </div>
    </div>
  );
}
