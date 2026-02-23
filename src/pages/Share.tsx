import { useState, useRef } from "react";
import { useParams, useNavigate, useSearchParams } from "react-router-dom";
import html2canvas from "html2canvas";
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

// ─── Team badge ───────────────────────────────────────────────────────────────
function TeamBadge({ teamName, size = 24 }: { teamName: string; size?: number }) {
  const [imgErr, setImgErr] = useState(false);
  const { code, logo } = getTeamLogo(teamName);
  return (
    <div style={{
      display: "flex", alignItems: "center", justifyContent: "center",
      width: size, height: size, borderRadius: "50%",
      background: "#1a1a1b", border: "1.5px solid rgba(255,255,255,0.12)",
      overflow: "hidden", flexShrink: 0,
    }}>
      {logo && !imgErr ? (
        <img src={logo} alt={code} onError={() => setImgErr(true)}
          style={{ width: size * 0.7, height: size * 0.7, objectFit: "contain" }} />
      ) : (
        <span style={{ fontSize: size * 0.28, fontWeight: 800, color: "rgba(255,255,255,0.7)" }}>
          {code.substring(0, 3)}
        </span>
      )}
    </div>
  );
}

function ratingColor(score: number) {
  if (score === 0)  return { bg: "#2a2a2a", text: "rgba(255,255,255,0.3)" };
  if (score <= 3.0) return { bg: "#E53935", text: "#fff" };
  if (score <= 5.5) return { bg: "#FF9800", text: "#fff" };
  if (score <= 7.5) return { bg: "#43A047", text: "#fff" };
  return                   { bg: "#1E88E5", text: "#fff" };
}

// ─── Card player bubble ───────────────────────────────────────────────────────
function CardBubble({ player, rating, size }: { player: Player; rating: number; size: number }) {
  const [imgErr, setImgErr] = useState(false);
  const initials = player.name.split(" ").map(w => w[0]).join("").slice(0, 2).toUpperCase();
  const rc = ratingColor(rating);

  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 5 }}>
      <div style={{ position: "relative", width: size, height: size }}>
        <div style={{
          width: size, height: size, borderRadius: "50%",
          overflow: "hidden", background: "#1e1e1e",
          border: "2px solid rgba(255,255,255,0.09)",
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
                crossOrigin="anonymous"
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
              width: "100%", height: "100%", display: "flex", alignItems: "center",
              justifyContent: "center", fontSize: size * 0.28, fontWeight: 700,
              color: "rgba(255,255,255,0.5)", background: "#222",
            }}>{initials}</div>
          )}
        </div>

        {/* Rating badge */}
        <div style={{
          position: "absolute", top: -4, left: -6, zIndex: 3,
          minWidth: 30, padding: "2px 6px", borderRadius: 6,
          background: rc.bg, color: rc.text,
          fontSize: 11, fontWeight: 800, textAlign: "center",
          boxShadow: "0 2px 6px rgba(0,0,0,0.8)", letterSpacing: "-0.2px", lineHeight: 1.4,
        }}>
          {rating > 0 ? rating.toFixed(1) : "—"}
        </div>

        {/* Captain */}
        {player.isCaptain && (
          <div style={{
            position: "absolute", top: -4, right: -5, zIndex: 3,
            width: 17, height: 17, borderRadius: "50%",
            background: "#FFD700", color: "#000",
            fontSize: 8, fontWeight: 900,
            display: "flex", alignItems: "center", justifyContent: "center",
            boxShadow: "0 2px 6px rgba(0,0,0,0.6)",
          }}>C</div>
        )}

        {/* WK */}
        {player.role === "WK" && (
          <div style={{
            position: "absolute", bottom: -3, right: -4, zIndex: 3,
            width: 17, height: 17, borderRadius: "50%",
            background: "#7B1FA2", color: "#fff",
            fontSize: 8, display: "flex", alignItems: "center", justifyContent: "center",
            boxShadow: "0 2px 6px rgba(0,0,0,0.6)",
          }}>🧤</div>
        )}
      </div>
      <span style={{
        fontSize: 8.5, fontWeight: 600, textTransform: "uppercase",
        letterSpacing: "0.06em", textAlign: "center",
        color: "rgba(255,255,255,0.45)", maxWidth: size + 12,
      }}>{player.shortName}</span>
    </div>
  );
}

// ─── Shareable pitch card ─────────────────────────────────────────────────────
function PitchShareCard({ rows, ratings, teamName, matchTitle, username }: {
  rows: Player[][]; ratings: Record<string, number>;
  teamName: string; matchTitle: string; username: string;
}) {
  const W = 320, H = 520, BUBBLE = 56;
  const PITCH_W = Math.floor(W * 0.65);

  return (
    <div style={{
      width: W, background: "#0a0a0a",
      borderRadius: 20, overflow: "hidden",
      border: "1px solid rgba(255,255,255,0.08)",
      fontFamily: "'Inter', sans-serif",
    }}>
      {/* Top bar */}
      <div style={{ padding: "12px 16px 10px", borderBottom: "1px solid rgba(255,255,255,0.05)", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <div>
          <div style={{ fontSize: 7, fontWeight: 700, color: "#E36F47", letterSpacing: "0.22em", textTransform: "uppercase", marginBottom: 2 }}>ICC T20 WC 2026</div>
          <div style={{ fontSize: 12, fontWeight: 800, color: "#fff" }}>{matchTitle}</div>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 8, fontWeight: 800, color: "rgba(255,255,255,0.22)", textTransform: "uppercase", letterSpacing: "0.1em", border: "1px solid rgba(255,255,255,0.1)", padding: "3px 8px", borderRadius: 100 }}>
          <TeamBadge teamName={teamName} size={18} />
          <span>{teamName}</span>
        </div>
      </div>

      {/* Stumps */}
      <div style={{ display: "flex", gap: 4, alignItems: "center", justifyContent: "center", padding: "8px 0 2px" }}>
        {[10, 15, 10].map((h, i) => (
          <div key={i} style={{ width: 2.5, height: h, borderRadius: 2, background: "rgba(255,255,255,0.2)" }} />
        ))}
      </div>

      {/* Pitch + players */}
      <div style={{ position: "relative", width: W, height: H }}>
        <div style={{
          position: "absolute", left: "50%", top: 0, bottom: 0,
          transform: "translateX(-50%)", width: PITCH_W,
          background: "rgba(255,255,255,0.018)", border: "1px solid rgba(255,255,255,0.09)",
        }}>
          <div style={{ position: "absolute", top: "11%", left: -20, right: -20, height: 1, background: "rgba(255,255,255,0.09)" }} />
          <div style={{ position: "absolute", bottom: "11%", left: -20, right: -20, height: 1, background: "rgba(255,255,255,0.09)" }} />
          {[-7, 0, 7].map((o, i) => (
            <div key={i} style={{ position: "absolute", top: 0, left: `calc(50% + ${o}px)`, transform: "translateX(-50%)", width: 2, height: "11%", borderRadius: 2, background: "rgba(255,255,255,0.4)" }} />
          ))}
          {[-7, 0, 7].map((o, i) => (
            <div key={i} style={{ position: "absolute", bottom: 0, left: `calc(50% + ${o}px)`, transform: "translateX(-50%)", width: 2, height: "11%", borderRadius: 2, background: "rgba(255,255,255,0.4)" }} />
          ))}
        </div>

        <div style={{ position: "absolute", inset: 0, zIndex: 1, display: "flex", flexDirection: "column", justifyContent: "space-evenly", padding: "10px 0" }}>
          {rows.map((row, ri) => {
            const isTwo = row.length === 2;
            return (
              <div key={ri} style={{ display: "flex", width: W, justifyContent: isTwo ? "space-around" : "space-evenly", padding: isTwo ? `0 ${W * 0.06}px` : "0" }}>
                {isTwo ? (
                  <>
                    <CardBubble player={row[0]} rating={ratings[row[0].name] ?? 0} size={BUBBLE} />
                    <div style={{ width: BUBBLE }} />
                    <CardBubble player={row[1]} rating={ratings[row[1].name] ?? 0} size={BUBBLE} />
                  </>
                ) : (
                  row.map(p => <CardBubble key={p.name} player={p} rating={ratings[p.name] ?? 0} size={BUBBLE} />)
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Branding footer */}
      <div style={{ padding: "10px 16px 14px", borderTop: "1px solid rgba(255,255,255,0.05)", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <span style={{ fontSize: 11, fontWeight: 600, color: "rgba(255,255,255,0.28)" }}>@{username}</span>
        <span style={{ fontFamily: "'Bebas Neue', sans-serif", fontSize: 18, letterSpacing: "0.1em", color: "#E36F47", textShadow: "0 0 16px rgba(227,111,71,0.35)" }}>SLEDGD</span>
      </div>
    </div>
  );
}

// ─── Main ─────────────────────────────────────────────────────────────────────
export default function Share() {
  const { id } = useParams<{ id: string }>();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const cardRef = useRef<HTMLDivElement>(null);
  const [capturing, setCapturing] = useState(false);

  const teamName   = searchParams.get("team") || "";
  const t1         = searchParams.get("t1") || "";
  const t2         = searchParams.get("t2") || "";
  const matchTitle = t1 && t2 ? `${t1} vs ${t2}` : "Match";
  const username   = localStorage.getItem("sledgd_username") || "you";

  const logs: any[] = JSON.parse(localStorage.getItem("loggedMatches") || "[]");
  const log = logs.find((m: any) => m.id === id);
  const ratings: Record<string, number> = log?.ratings
    ? Object.fromEntries(Object.entries(log.ratings).map(([k, v]) => [k, Number(v)]))
    : {};

  const squad = SQUADS[getSquadKey(teamName)];
  const allPlayers: Player[] = squad ? Object.values(squad).flat() : [];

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

  const ratedPlayers = allPlayers.filter(p => (ratings[p.name] ?? 0) > 0);
  const mvp = [...ratedPlayers].sort((a, b) => (ratings[b.name] ?? 0) - (ratings[a.name] ?? 0))[0];
  const mvpRc = mvp ? ratingColor(ratings[mvp.name]) : null;

  // ─── Capture card to image blob ────────────────────────────────────────────
  const captureCard = async (): Promise<Blob | null> => {
    if (!cardRef.current) return null;
    setCapturing(true);
    try {
      const canvas = await html2canvas(cardRef.current, {
        backgroundColor: "#0a0a0a",
        scale: 3,
        useCORS: true,
        allowTaint: false,
        logging: false,
      });
      return await new Promise(resolve => canvas.toBlob(resolve, "image/png"));
    } catch (err) {
      console.error("Capture failed", err);
      return null;
    } finally {
      setCapturing(false);
    }
  };

  // ─── Instagram — native share sheet (mobile) or download (desktop) ─────────
  const handleInstagram = async () => {
    const blob = await captureCard();
    if (!blob) return;
    const file = new File([blob], "sledgd-ratings.png", { type: "image/png" });

    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      // Mobile: opens native share sheet → user picks Instagram Stories
      await navigator.share({
        files: [file],
        title: `My ${teamName} ratings — SLEDGD`,
      });
    } else {
      // Desktop: download image, user posts manually
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "sledgd-ratings.png";
      a.click();
      URL.revokeObjectURL(url);
    }
  };

  // ─── Twitter — download image + open tweet with pre-filled text ────────────
  const handleTwitter = async () => {
    const blob = await captureCard();
    if (!blob) return;

    // Download the image first
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "sledgd-ratings.png";
    a.click();
    URL.revokeObjectURL(url);

    // Then open tweet composer with pre-filled text
    // (Twitter doesn't allow direct image upload via URL, user attaches downloaded image)
    const text = `My ${teamName} ratings for ${matchTitle} 🏏\n\nRated on @sledgd`;
    setTimeout(() => {
      window.open(
        `https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}`,
        "_blank"
      );
    }, 500); // slight delay so download triggers first
  };

  const handleCopy = () => {
    const text = `My ${teamName} ratings for ${matchTitle} 🏏 — @sledgd\n${window.location.href}`;
    navigator.clipboard.writeText(text).then(() => alert("Copied!"));
  };

  return (
    <div style={{ minHeight: "100vh", background: "#0a0a0a", color: "#fff", fontFamily: "'Inter', sans-serif", paddingBottom: 60 }}>
      <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&family=Bebas+Neue&display=swap" />

      {/* Header */}
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "18px 20px 14px", borderBottom: "1px solid rgba(255,255,255,0.05)" }}>
        <button onClick={() => navigate(-1)} style={{ background: "none", border: "none", color: "rgba(255,255,255,0.3)", fontSize: 26, cursor: "pointer", padding: 0 }}>‹</button>
        <span style={{ fontSize: 10, fontWeight: 700, letterSpacing: "0.22em", textTransform: "uppercase", color: "rgba(255,255,255,0.22)" }}>Share Ratings</span>
        <div style={{ width: 26 }} />
      </div>

      <div style={{ maxWidth: 400, margin: "0 auto", padding: "20px 18px" }}>

        {/* MVP */}
        {mvp && mvpRc && (
          <div style={{
            display: "flex", alignItems: "center", gap: 12,
            background: "rgba(227,111,71,0.08)", border: "1px solid rgba(227,111,71,0.15)",
            borderRadius: 14, padding: "12px 16px", marginBottom: 20,
          }}>
            <span style={{ fontSize: 20 }}>🏆</span>
            <div style={{ flex: 1 }}>
              <div style={{ fontSize: 8, fontWeight: 700, color: "#E36F47", letterSpacing: "0.2em", textTransform: "uppercase", marginBottom: 2 }}>Your MVP</div>
              <div style={{ fontSize: 14, fontWeight: 800 }}>{mvp.name}</div>
            </div>
            <div style={{ padding: "6px 14px", borderRadius: 10, background: mvpRc.bg, color: mvpRc.text, fontSize: 18, fontWeight: 800, letterSpacing: "-0.5px" }}>
              {ratings[mvp.name].toFixed(1)}
            </div>
          </div>
        )}

        {/* Pitch card — ref attached here for html2canvas */}
        <div style={{ padding: "4px 0 22px" }}>
          <div style={{ display: "flex", justifyContent: "center" }}>
            <div style={{
              borderRadius: 28,
              background: "radial-gradient(circle at 50% -20%, rgba(255,255,255,0.06), transparent 60%), #050506",
              border: "1px solid rgba(255,255,255,0.08)",
              boxShadow: "0 22px 50px rgba(0,0,0,0.9)",
              padding: "14px 8px 18px",
            }}>
              {/* ← ref goes on the inner card, not the outer glow wrapper */}
              <div ref={cardRef}>
                <PitchShareCard
                  rows={rows}
                  ratings={ratings}
                  teamName={teamName}
                  matchTitle={matchTitle}
                  username={username}
                />
              </div>
            </div>
          </div>
        </div>

        {/* Share on label */}
        <div style={{ fontSize: 8, fontWeight: 700, color: "rgba(255,255,255,0.18)", letterSpacing: "0.22em", textTransform: "uppercase", marginBottom: 10, textAlign: "center" }}>
          Share on
        </div>

        <div style={{ display: "flex", gap: 10, marginBottom: 10 }}>
          {/* Twitter */}
          <button
            onClick={handleTwitter}
            disabled={capturing}
            style={{
              flex: 1, padding: "14px 0",
              background: "#000", border: "1px solid rgba(255,255,255,0.12)",
              borderRadius: 13, color: capturing ? "rgba(255,255,255,0.3)" : "#fff",
              fontSize: 13, fontWeight: 700, cursor: capturing ? "wait" : "pointer",
              display: "flex", alignItems: "center", justifyContent: "center", gap: 8,
            }}>
            <span style={{ fontSize: 15, fontWeight: 900, fontFamily: "serif" }}>𝕏</span>
            {capturing ? "..." : "Twitter"}
          </button>

          {/* Instagram */}
          <button
            onClick={handleInstagram}
            disabled={capturing}
            style={{
              flex: 1, padding: "14px 0",
              background: "linear-gradient(135deg,rgba(131,58,180,0.15),rgba(253,29,29,0.12),rgba(252,176,69,0.12))",
              border: "1px solid rgba(200,50,50,0.2)",
              borderRadius: 13, color: capturing ? "rgba(255,255,255,0.3)" : "#fff",
              fontSize: 13, fontWeight: 700, cursor: capturing ? "wait" : "pointer",
              display: "flex", alignItems: "center", justifyContent: "center", gap: 8,
            }}>
            <span style={{ fontSize: 15 }}>📸</span>
            {capturing ? "..." : "Instagram"}
          </button>
        </div>

        <button onClick={handleCopy} style={{
          width: "100%", padding: "13px", marginBottom: 10,
          background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.07)",
          borderRadius: 12, color: "rgba(255,255,255,0.35)", fontSize: 10, fontWeight: 700,
          letterSpacing: "0.1em", textTransform: "uppercase", cursor: "pointer",
          display: "flex", alignItems: "center", justifyContent: "center", gap: 8,
        }}>🔗 Copy Link</button>

        <button onClick={() => navigate("/home")} style={{
          width: "100%", padding: "13px",
          background: "transparent", border: "1px solid rgba(255,255,255,0.06)",
          borderRadius: 12, color: "rgba(255,255,255,0.2)", fontSize: 10,
          fontWeight: 700, letterSpacing: "0.12em", textTransform: "uppercase", cursor: "pointer",
        }}>← Back to Matches</button>
      </div>
    </div>
  );
}
