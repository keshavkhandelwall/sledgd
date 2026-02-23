import { useState } from "react";
import { useParams, useNavigate, useSearchParams } from "react-router-dom";
import { SQUADS, getSquadKey, getPlayerImg, type Player } from "../data/squads";

// ─── Team logo mapping ─────────────────────────────────────────────────────
function getTeamLogo(teamName: string): { code: string; logo: string } {
  const teamMap: Record<string, { code: string; logo: string }> = {
    "india": { code: "IND", logo: "https://p.espncdn.com/i/teamlogos/cricket/500/6.png" },
    "pakistan": { code: "PAK", logo: "https://p.espncdn.com/i/teamlogos/cricket/500/7.png" },
    "australia": { code: "AUS", logo: "https://p.espncdn.com/i/teamlogos/cricket/500/2.png" },
    "england": { code: "ENG", logo: "https://p.espncdn.com/i/teamlogos/cricket/500/1.png" },
    "south africa": { code: "SA", logo: "https://p.espncdn.com/i/teamlogos/cricket/500/8.png" },
    "new zealand": { code: "NZ", logo: "https://p.espncdn.com/i/teamlogos/cricket/500/5.png" },
    "sri lanka": { code: "SL", logo: "https://p.espncdn.com/i/teamlogos/cricket/500/9.png" },
    "west indies": { code: "WI", logo: "https://p.espncdn.com/i/teamlogos/cricket/500/4.png" },
    "bangladesh": { code: "BAN", logo: "https://p.espncdn.com/i/teamlogos/cricket/500/25.png" },
    "afghanistan": { code: "AFG", logo: "https://p.espncdn.com/i/teamlogos/cricket/500/40.png" },
    "usa": { code: "USA", logo: "" },
    "nepal": { code: "NEP", logo: "" },
    "zimbabwe": { code: "ZIM", logo: "" },
    "netherlands": { code: "NED", logo: "" },
    "ireland": { code: "IRE", logo: "" },
  };
  const key = teamName.toLowerCase().trim();
  return teamMap[key] || { code: teamName.substring(0, 3).toUpperCase(), logo: "" };
}

// ─── Team badge component ─────────────────────────────────────────────────────
function TeamBadge({ teamName, size = 32 }: { teamName: string; size?: number }) {
  const [imgErr, setImgErr] = useState(false);
  const { code, logo } = getTeamLogo(teamName);
  const initials = code.substring(0, 3);

  return (
    <div style={{
      display: "flex", alignItems: "center", justifyContent: "center",
      width: size, height: size, borderRadius: "50%",
      background: "#1a1a1b", border: "1.5px solid rgba(255,255,255,0.12)",
      overflow: "hidden",
      boxShadow: "0 2px 8px rgba(0,0,0,0.4), inset 0 1px 0 rgba(255,255,255,0.05)",
      flexShrink: 0,
    }}>
      {logo && !imgErr ? (
        <img src={logo} alt={code} onError={() => setImgErr(true)}
          style={{ width: size * 0.7, height: size * 0.7, objectFit: "contain" }} />
      ) : (
        <span style={{ fontSize: size * 0.28, fontWeight: 800, color: "rgba(255,255,255,0.7)", letterSpacing: "0.02em" }}>
          {initials}
        </span>
      )}
    </div>
  );
}

function ratingColor(score: number) {
  if (score === 0)  return { bg: "#2a2a2a", text: "rgba(255,255,255,0.3)" };
  if (score <= 5.0) return { bg: "#E53935", text: "#fff" };
  if (score <= 5.5) return { bg: "#FF9800", text: "#fff" };
  if (score <= 7.5) return { bg: "#43A047", text: "#fff" };
  return                   { bg: "#1E88E5", text: "#fff" };
}

// ─── Reusable player photo — tries avif → webp → ESPN CDN → initials ──────────
function PlayerPhoto({
  player, size, onErr, isErr,
  objectPosition = "top center",
}: {
  player: Player; size: number;
  onErr: () => void; isErr: boolean;
  objectPosition?: string;
}) {
  const initials = player.name.split(" ").map(w => w[0]).join("").slice(0, 2).toUpperCase();

  if (isErr) {
    return (
      <div style={{
        width: "100%", height: "100%", display: "flex",
        alignItems: "center", justifyContent: "center",
        fontSize: size * 0.28, fontWeight: 700,
        color: "rgba(255,255,255,0.5)", background: "#222",
        fontFamily: "'Inter', sans-serif",
      }}>{initials}</div>
    );
  }

  return (
    <picture>
      <source srcSet={`${player.localImg}.webp`} type="image/webp" />
      <img
        src={`${player.localImg}.webp`}
        alt={player.name}
        loading="eager"
        decoding="async"
        onError={(e) => {
          const t = e.target as HTMLImageElement;
          // Try ESPN CDN as next fallback
          const espnUrl = getPlayerImg(player.id); // Pass player.id instead of whole player object
          if (t.src !== espnUrl) {
            t.src = espnUrl;
          } else {
            onErr();
          }
        }}
        style={{
          width: "100%", height: "100%",
          objectFit: "cover",
          objectPosition,
        }}
      />
    </picture>
  );
}

// ─── Single player bubble ─────────────────────────────────────────────────────
function PlayerBubble({
  player, rating, isActive, onClick, size = 76,
}: {
  player: Player; rating: number; isActive: boolean; onClick: () => void; size?: number;
}) {
  const [imgErr, setImgErr] = useState(false);
  const rc = ratingColor(rating);

  return (
    <div
      onClick={onClick}
      style={{
        display: "flex", flexDirection: "column",
        alignItems: "center", gap: 6,
        cursor: "pointer", userSelect: "none",
      }}
    >
      <div style={{ position: "relative", width: size, height: size }}>
        {/* Active glow ring */}
        {isActive && (
          <div style={{
            position: "absolute", inset: -3, borderRadius: "50%",
            border: "2px solid rgba(255,255,255,0.5)",
            boxShadow: "0 0 18px rgba(255,255,255,0.12)",
            zIndex: 1, pointerEvents: "none",
          }} />
        )}

        {/* Photo circle */}
        <div style={{
          width: size, height: size, borderRadius: "50%",
          overflow: "hidden", background: "#1e1e1e",
          border: `2px solid ${isActive ? "rgba(255,255,255,0.3)" : "rgba(255,255,255,0.08)"}`,
          transition: "border-color 0.2s",
        }}>
          <PlayerPhoto
            player={player} size={size}
            isErr={imgErr} onErr={() => setImgErr(true)}
          />
        </div>

        {/* Rating badge — top-left */}
        <div style={{
          position: "absolute", top: -5, left: -7, zIndex: 3,
          minWidth: 34, padding: "2px 7px", borderRadius: 7,
          background: rc.bg, color: rc.text,
          fontSize: 12, fontWeight: 800, textAlign: "center",
          boxShadow: "0 2px 8px rgba(0,0,0,0.7)",
          letterSpacing: "-0.2px", lineHeight: 1.4,
          fontFamily: "'Inter', sans-serif",
        }}>
          {rating.toFixed(1)}
        </div>

        {/* Captain badge — top-right */}
        {player.isCaptain && (
          <div style={{
            position: "absolute", top: -5, right: -7, zIndex: 3,
            width: 20, height: 20, borderRadius: "50%",
            background: "#FFD700", color: "#000",
            fontSize: 9, fontWeight: 900, display: "flex",
            alignItems: "center", justifyContent: "center",
            boxShadow: "0 2px 6px rgba(0,0,0,0.6)",
            fontFamily: "'Inter', sans-serif",
          }}>C</div>
        )}

        {/* WK glove badge — bottom-right */}
        {player.role === "WK" && (
          <div style={{
            position: "absolute", bottom: -3, right: -5, zIndex: 3,
            width: 20, height: 20, borderRadius: "50%",
            background: "#7B1FA2", color: "#fff",
            fontSize: 9, display: "flex",
            alignItems: "center", justifyContent: "center",
            boxShadow: "0 2px 6px rgba(0,0,0,0.6)",
          }}>🧤</div>
        )}
      </div>

      {/* Short name */}
      <span style={{
        fontSize: 10, fontWeight: 600,
        color: isActive ? "#fff" : "rgba(255,255,255,0.5)",
        textTransform: "uppercase", letterSpacing: "0.07em",
        textAlign: "center", lineHeight: 1.2,
        maxWidth: size + 16,
        fontFamily: "'Inter', sans-serif",
      }}>
        {player.shortName}
      </span>
    </div>
  );
}

// ─── Rating bottom sheet ──────────────────────────────────────────────────────
function RatingSheet({ player, rating, onChange, onClose }: {
  player: Player; rating: number; onChange: (v: number) => void; onClose: () => void;
}) {
  const [imgErr, setImgErr] = useState(false);
  const initials = player.name.split(" ").map(w => w[0]).join("").slice(0, 2).toUpperCase();
  const rc = ratingColor(Math.max(rating, 0.01));

  // Photo size in the sheet — large enough to be clear
  const SHEET_PHOTO = 72;

  return (
    <>
      <div onClick={onClose} style={{
        position: "fixed", inset: 0, zIndex: 400,
        background: "rgba(0,0,0,0.88)", backdropFilter: "blur(12px)",
      }} />
      <div style={{
        position: "fixed", bottom: 0, left: 0, right: 0, zIndex: 401,
        background: "#111", borderRadius: "22px 22px 0 0",
        borderTop: "1px solid rgba(255,255,255,0.07)",
        padding: "14px 24px 44px",
        animation: "sheetUp 0.22s ease",
        fontFamily: "'Inter', sans-serif",
      }}>
        <style>{`
          @keyframes sheetUp { from{transform:translateY(100%)} to{transform:translateY(0)} }
          .rslide { -webkit-appearance:none; appearance:none; width:100%; height:4px; border-radius:2px; background:#2a2a2a; outline:none; cursor:pointer; }
          .rslide::-webkit-slider-thumb { -webkit-appearance:none; width:22px; height:22px; border-radius:50%; background:${rc.bg}; border:3px solid #111; box-shadow:0 0 0 4px ${rc.bg}33; cursor:pointer; transition:transform 0.1s; }
          .rslide::-webkit-slider-thumb:active { transform:scale(1.2); }
          .rslide::-moz-range-thumb { width:22px; height:22px; border-radius:50%; background:${rc.bg}; border:3px solid #111; }
        `}</style>

        {/* Handle */}
        <div style={{ width: 36, height: 4, borderRadius: 2, background: "rgba(255,255,255,0.1)", margin: "0 auto 22px" }} />

        {/* Player info */}
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", maxWidth: 480, margin: "0 auto 20px" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 14 }}>

            {/* Player photo — large, high quality */}
            <div style={{
              width: SHEET_PHOTO, height: SHEET_PHOTO, borderRadius: "50%",
              overflow: "hidden", background: "#222",
              border: `2.5px solid ${rc.bg}`, flexShrink: 0,
            }}>
              {!imgErr ? (
                <picture>
                  <source srcSet={`${player.localImg}.avif`} type="image/avif" />
                  <source srcSet={`${player.localImg}.webp`} type="image/webp" />
                  <img
                    src={`${player.localImg}.webp`}
                    alt={player.name}
                    loading="eager"
                    decoding="async"
                    onError={(e) => {
                      const t = e.target as HTMLImageElement;
                      const espnUrl = getPlayerImg(player);
                      if (t.src !== espnUrl) { t.src = espnUrl; }
                      else { setImgErr(true); }
                    }}
                    style={{ width: "100%", height: "100%", objectFit: "cover", objectPosition: "top center" }}
                  />
                </picture>
              ) : (
                <div style={{
                  width: "100%", height: "100%", display: "flex",
                  alignItems: "center", justifyContent: "center",
                  fontSize: 22, fontWeight: 700, color: "rgba(255,255,255,0.5)",
                }}>{initials}</div>
              )}
            </div>

            <div>
              <div style={{ fontSize: 20, fontWeight: 800, color: "#fff", textTransform: "uppercase", letterSpacing: "0.01em" }}>
                {player.name}
              </div>
              <div style={{ fontSize: 10, fontWeight: 600, color: "rgba(255,255,255,0.28)", letterSpacing: "0.18em", textTransform: "uppercase", marginTop: 3 }}>
                {player.role}
                {player.isCaptain && <span style={{ marginLeft: 6, color: "#FFD700" }}>· C</span>}
              </div>
            </div>
          </div>

          {/* Score box */}
          <div style={{
            background: "#1e1e1e", borderRadius: 12, padding: "10px 18px",
            minWidth: 72, textAlign: "center", border: "1px solid rgba(255,255,255,0.07)",
          }}>
            <div style={{ fontSize: 28, fontWeight: 800, color: "#fff", letterSpacing: "-1.5px", lineHeight: 1 }}>
              {rating.toFixed(1)}
            </div>
          </div>
        </div>

        {/* 4-color track */}
        <div style={{ maxWidth: 480, margin: "0 auto", display: "flex", gap: 3, height: 6, borderRadius: 4, overflow: "hidden", marginBottom: 14 }}>
          <div style={{ flex: 1, background: "#E53935", borderRadius: "3px 0 0 3px" }} />
          <div style={{ flex: 1, background: "#FF9800" }} />
          <div style={{ flex: 1, background: "#43A047" }} />
          <div style={{ flex: 1, background: "#1E88E5", borderRadius: "0 3px 3px 0" }} />
        </div>

        {/* Slider */}
        <div style={{ maxWidth: 480, margin: "0 auto 10px" }}>
          <input type="range" min={0} max={10} step={0.1} value={rating}
            onChange={e => onChange(parseFloat(e.target.value))} className="rslide" />
        </div>

        {/* Labels */}
        <div style={{
          maxWidth: 480, margin: "0 auto 24px",
          display: "flex", justifyContent: "space-between",
          fontSize: 9, fontWeight: 600, color: "rgba(255,255,255,0.2)",
          letterSpacing: "0.12em", textTransform: "uppercase",
        }}>
          <span>Poor</span><span>Average</span><span>Good</span><span>World Class</span>
        </div>

        <div style={{ maxWidth: 480, margin: "0 auto" }}>
          <button onClick={onClose} style={{
            width: "100%", padding: "16px", background: "#fff",
            border: "none", borderRadius: 14, color: "#0a0a0a",
            fontSize: 12, fontWeight: 800, letterSpacing: "0.12em",
            textTransform: "uppercase", cursor: "pointer",
          }}>✓ Confirm Rating</button>
        </div>
      </div>
    </>
  );
}

// ─── Pitch + players ──────────────────────────────────────────────────────────
function PitchField({ rows, ratings, active, onTap }: {
  rows: Player[][];
  ratings: Record<string, number>;
  active: Player | null;
  onTap: (p: Player) => void;
}) {
  const W = Math.min(window.innerWidth, 430);
  const H = W * 1.6;
  // ↑ Increased bubble size for sharper photos
  const BUBBLE = Math.floor(W * 0.22);
  const PITCH_W = Math.floor(W * 0.65);

  return (
    <div style={{
      position: "relative",
      width: W, height: H,
      margin: "0 auto",
      background: "transparent",
      overflow: "hidden",
    }}>
      {/* Pitch strip */}
      <div style={{
        position: "absolute",
        left: "50%", top: 0, bottom: 0,
        transform: "translateX(-50%)",
        width: PITCH_W,
        background: "rgba(255,255,255,0.018)",
        border: "1px solid rgba(255,255,255,0.09)",
        borderRadius: 0,
        zIndex: 0,
      }}>
        <div style={{ position: "absolute", top: "12%", left: -24, right: -24, height: 1, background: "rgba(255,255,255,0.1)" }} />
        <div style={{ position: "absolute", bottom: "12%", left: -24, right: -24, height: 1, background: "rgba(255,255,255,0.1)" }} />
        {[-9, 0, 9].map((o, i) => (
          <div key={i} style={{
            position: "absolute", top: 0,
            left: `calc(50% + ${o}px)`, transform: "translateX(-50%)",
            width: 3, height: "12%", borderRadius: 2, background: "rgba(255,255,255,0.45)",
          }} />
        ))}
        <div style={{ position: "absolute", top: "4%", left: "50%", transform: "translateX(-50%)", width: 28, height: 2, borderRadius: 1, background: "rgba(255,255,255,0.3)" }} />
        {[-9, 0, 9].map((o, i) => (
          <div key={i} style={{
            position: "absolute", bottom: 0,
            left: `calc(50% + ${o}px)`, transform: "translateX(-50%)",
            width: 3, height: "12%", borderRadius: 2, background: "rgba(255,255,255,0.45)",
          }} />
        ))}
        <div style={{ position: "absolute", bottom: "4%", left: "50%", transform: "translateX(-50%)", width: 28, height: 2, borderRadius: 1, background: "rgba(255,255,255,0.3)" }} />
      </div>

      {/* Players */}
      <div style={{
        position: "absolute", inset: 0, zIndex: 1,
        display: "flex", flexDirection: "column",
        justifyContent: "space-evenly",
        padding: `${H * 0.05}px 0`,
      }}>
        {rows.map((row, ri) => {
          const isTwo = row.length === 2;
          return (
            <div key={ri} style={{
              display: "flex", width: W,
              justifyContent: isTwo ? "space-around" : "space-evenly",
              alignItems: "center",
              padding: isTwo ? `0 ${W * 0.06}px` : "0",
            }}>
              {isTwo ? (
                <>
                  <PlayerBubble player={row[0]} rating={ratings[row[0].name] ?? 0}
                    isActive={active?.name === row[0].name} onClick={() => onTap(row[0])} size={BUBBLE} />
                  <div style={{ width: BUBBLE }} />
                  <PlayerBubble player={row[1]} rating={ratings[row[1].name] ?? 0}
                    isActive={active?.name === row[1].name} onClick={() => onTap(row[1])} size={BUBBLE} />
                </>
              ) : (
                row.map(p => (
                  <PlayerBubble key={p.name} player={p} rating={ratings[p.name] ?? 0}
                    isActive={active?.name === p.name} onClick={() => onTap(p)} size={BUBBLE} />
                ))
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ─── Main ─────────────────────────────────────────────────────────────────────
export default function PlayerRate() {
  const { id, teamId } = useParams<{ id: string; teamId: string }>();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const teamName = teamId ? decodeURIComponent(teamId) : searchParams.get("team") || "";
  const squad    = SQUADS[getSquadKey(teamName)] || null;
  const [ratings, setRatings] = useState<Record<string, number>>({});
  const [active, setActive]   = useState<Player | null>(null);

  const t1 = searchParams.get("t1") || "";
  const t2 = searchParams.get("t2") || "";
  const allPlayers: Player[] = squad ? Object.values(squad).flat() : [];
  const ratedCount = Object.keys(ratings).length;

  const rows: Player[][] = [];
  if (allPlayers.length > 0) {
    let i = 0;
    for (const s of [2, 3, 3, 3]) {
      const chunk = allPlayers.slice(i, i + s);
      if (chunk.length > 0) rows.push(chunk);
      i += s;
    }
    while (i < allPlayers.length) { rows.push(allPlayers.slice(i, i + 3)); i += 3; }
  }

  const handleFinalize = async () => {
    if (ratedCount === 0) { alert("Rate at least one player!"); return; }
    const matchLog = {
      id, team: teamName, ratings,
      date: new Date().toISOString(),
      matchName: t1 && t2 ? `${t1} vs ${t2}` : teamName,
    };
    const logs = JSON.parse(localStorage.getItem("loggedMatches") || "[]");
    localStorage.setItem("loggedMatches", JSON.stringify([matchLog, ...logs.filter((m: any) => m.id !== id)]));
    try {
      await fetch("http://localhost:4000/api/save-ratings", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ matchId: id, team: teamName, ratings }),
      });
    } catch {}
    navigate(`/share/${id}?team=${encodeURIComponent(teamName)}&t1=${encodeURIComponent(t1)}&t2=${encodeURIComponent(t2)}`);
  };

  if (!squad) return (
    <div style={{ minHeight: "100vh", background: "#0a0a0a", color: "#fff", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 16, fontFamily: "'Inter', sans-serif" }}>
      <div style={{ fontSize: 36 }}>🏏</div>
      <p style={{ color: "rgba(255,255,255,0.4)", fontSize: 13 }}>No squad for <strong style={{ color: "#E36F47" }}>{teamName}</strong></p>
      <button onClick={() => navigate(-1)} style={{ padding: "9px 22px", background: "#1e1e1e", border: "1px solid rgba(255,255,255,0.08)", borderRadius: 100, color: "rgba(255,255,255,0.5)", fontSize: 11, cursor: "pointer" }}>← Go Back</button>
    </div>
  );

  return (
    <div style={{ minHeight: "100vh", background: "#0a0a0a", color: "#fff", paddingBottom: 100, fontFamily: "'Inter', sans-serif" }}>
      <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&display=swap" />

      {/* Header */}
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "14px 18px 10px", borderBottom: "1px solid rgba(255,255,255,0.04)" }}>
        <button onClick={() => navigate(-1)} style={{ background: "none", border: "none", color: "rgba(255,255,255,0.3)", fontSize: 26, cursor: "pointer", padding: 0 }}>‹</button>
        <div style={{ display: "flex", alignItems: "center", gap: 10, textAlign: "center" }}>
          <TeamBadge teamName={teamName} size={36} />
          <div>
            <div style={{ fontSize: 9, color: "rgba(255,255,255,0.2)", letterSpacing: "0.2em", textTransform: "uppercase" }}>
              {t1 && t2 ? `${t1} vs ${t2}` : "Rate Players"}
            </div>
            <div style={{ fontSize: 15, fontWeight: 800, color: "#fff", letterSpacing: "0.04em" }}>
              {teamName.toUpperCase()}
            </div>
          </div>
        </div>
        <div style={{ fontSize: 11, fontWeight: 700, color: ratedCount > 0 ? "#E36F47" : "rgba(255,255,255,0.15)" }}>
          {ratedCount}/{allPlayers.length}
        </div>
      </div>

      {/* Progress */}
      <div style={{ height: 2, background: "#141414" }}>
        <div style={{ height: "100%", width: `${(ratedCount / allPlayers.length) * 100}%`, background: "#E36F47", transition: "width 0.3s" }} />
      </div>

      {/* Pitch */}
      <div style={{ padding: "18px 16px 90px" }}>
        <div style={{ maxWidth: 440, margin: "0 auto" }}>
          <div style={{
            borderRadius: 28,
            background: "radial-gradient(circle at 50% -20%, rgba(255,255,255,0.06), transparent 60%), #050506",
            border: "1px solid rgba(255,255,255,0.08)",
            boxShadow: "0 22px 50px rgba(0,0,0,0.9)",
            padding: "18px 10px 22px",
          }}>
            <PitchField
              rows={rows}
              ratings={ratings}
              active={active}
              onTap={p => setActive(active?.name === p.name ? null : p)}
            />
          </div>
        </div>
      </div>

      {/* Rating sheet */}
      {active && (
        <RatingSheet
          player={active}
          rating={ratings[active.name] ?? 0}
          onChange={v => setRatings(prev => ({ ...prev, [active.name]: v }))}
          onClose={() => setActive(null)}
        />
      )}

      {/* Finalize */}
      <div style={{ position: "fixed", bottom: 0, left: 0, right: 0, padding: "14px 18px 30px", background: "linear-gradient(to top, #0a0a0a 70%, transparent)", zIndex: 200 }}>
        <div style={{ maxWidth: 420, margin: "0 auto" }}>
          <button onClick={handleFinalize} disabled={ratedCount === 0} style={{
            width: "100%", padding: "16px",
            background: ratedCount > 0 ? "linear-gradient(135deg,#E36F47,#c9562e)" : "#1c1c1c",
            border: "none", borderRadius: 14,
            color: ratedCount > 0 ? "#fff" : "rgba(255,255,255,0.18)",
            fontSize: 12, fontWeight: 800, letterSpacing: "0.1em",
            textTransform: "uppercase",
            cursor: ratedCount > 0 ? "pointer" : "default",
            boxShadow: ratedCount > 0 ? "0 6px 20px rgba(227,111,71,0.4)" : "none",
            transition: "all 0.2s",
          }}>
            {ratedCount === 0 ? "Tap a player to rate" : "Finalize & Share →"}
          </button>
        </div>
      </div>
    </div>
  );
}
