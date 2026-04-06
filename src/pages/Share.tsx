import { useState, useRef } from "react";
import { useParams, useNavigate, useSearchParams } from "react-router-dom";
import { SQUADS, getSquadKey, type Player } from "../data/squads";
import { ratingColor, getTeamLogo, TeamBadge, CardBubble } from "../components/cricket";
import html2canvas from "html2canvas";

// ─── Shareable pitch card ─────────────────────────────────────────────────────
function PitchShareCard({ rows, ratings, teamName, matchTitle, username }: {
  rows: Player[][]; ratings: Record<string, number>;
  teamName: string; matchTitle: string; username: string;
}) {
  const W = 320, H = 540, BUBBLE = 56;

  return (
    <div style={{
      width: W, background: "#0B0B0C",
      borderRadius: 24, overflow: "hidden",
      border: "1px solid rgba(255,255,255,0.08)",
      position: "relative",
      boxShadow: "0 24px 80px rgba(0,0,0,0.8)"
    }}>
      {/* Top bar (Matching Modal) */}
      <div style={{ padding: "18px 20px 12px", borderBottom: "1px solid rgba(255,255,255,0.05)", position: "relative", zIndex: 10 }}>
        <div style={{ fontSize: 8, fontWeight: 800, color: "#E36F47", letterSpacing: "0.15em", textTransform: "uppercase", marginBottom: 4 }}>ICC T20 WC 2026</div>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end" }}>
          <div style={{ fontSize: 16, fontWeight: 900, color: "#fff", maxWidth: "60%" }}>{matchTitle}</div>
          <div style={{ 
            display: "flex", alignItems: "center", gap: 5, fontSize: 9, fontWeight: 900, color: "#fff", 
            background: "rgba(255,255,255,0.05)", padding: "4px 10px", borderRadius: 100, border: "1px solid rgba(255,255,255,0.1)"
          }}>
            <TeamBadge teamName={teamName} size={14} />
            <span>{getTeamLogo(teamName).code}</span>
          </div>
        </div>
      </div>

      {/* Pitch Design Sync */}
      <div style={{ position: "relative", width: W, height: H, overflow: "hidden" }}>
        {/* Background Field */}
        <div style={{ 
          position: "absolute", inset: 0, 
          background: "radial-gradient(circle at 50% 30%, #1A1A1B 0%, #0B0B0C 100%)",
        }} />

        {/* Realistic Field Markings (Sync with Modal) */}
        <div style={{ position: "absolute", inset: 0, opacity: 0.15 }}>
          {/* Pitch Strip */}
          <div style={{ position: "absolute", left: "50%", top: 0, bottom: 0, transform: "translateX(-50%)", width: 3, background: "rgba(255,255,255,0.3)", display: "flex", justifyContent: "center" }}>
            <div style={{ width: 1, height: "100%", background: "rgba(255,255,255,0.3)", margin: "0 2.5px" }} />
            <div style={{ width: 1, height: "100%", background: "rgba(255,255,255,0.3)", margin: "0 2.5px" }} />
          </div>
          {/* Vertical Rect */}
          <div style={{ position: "absolute", left: "50%", top: "10%", bottom: "10%", transform: "translateX(-50%)", width: "70%", border: "1px solid rgba(255,255,255,0.2)" }} />
          {/* Horizontal Creases */}
          <div style={{ position: "absolute", top: "12%", left: 0, right: 0, height: 1, background: "rgba(255,255,255,0.3)" }} />
          <div style={{ position: "absolute", bottom: "12%", left: 0, right: 0, height: 1, background: "rgba(255,255,255,0.3)" }} />
          {/* Center Divider */}
          <div style={{ position: "absolute", top: "50%", left: 0, right: 0, height: 1, background: "rgba(255,255,255,0.1)" }} />
          
          {/* Stumps (Sync with Modal visually) */}
          <div style={{ position: "absolute", top: "12%", left: "50%", transform: "translate(-50%, -50%)", display: "flex", gap: 3 }}>
            {[1, 1, 1].map((_, i) => <div key={i} style={{ width: 1.5, height: 8, background: "rgba(255,255,255,0.4)" }} />)}
          </div>
          <div style={{ position: "absolute", bottom: "12%", left: "50%", transform: "translate(-50%, 50%)", display: "flex", gap: 3 }}>
            {[1, 1, 1].map((_, i) => <div key={i} style={{ width: 1.5, height: 8, background: "rgba(255,255,255,0.4)" }} />)}
          </div>
        </div>

        {/* Players Grid (Sync layout) */}
        <div style={{ 
          position: "absolute", inset: 0, zIndex: 1, display: "flex", flexDirection: "column", 
          justifyContent: "space-evenly", padding: "12% 0 12%" 
        }}>
          {rows.map((row, ri) => (
            <div key={ri} style={{ display: "flex", justifyContent: "space-evenly", width: "100%", padding: "0 10px" }}>
              {row.map(p => (
                <CardBubble key={p.name} player={p} rating={ratings[p.name] ?? 0} size={BUBBLE} />
              ))}
            </div>
          ))}
        </div>
      </div>

      {/* Branding footer */}
      <div style={{ padding: "12px 20px 16px", borderTop: "1px solid rgba(255,255,255,0.05)", display: "flex", alignItems: "center", justifyContent: "space-between", background: "rgba(255,255,255,0.01)" }}>
        <span style={{ fontSize: 13, fontWeight: 700, color: "rgba(255,255,255,0.2)" }}>@{username}</span>
        <span style={{ fontFamily: "'Bebas Neue', sans-serif", fontSize: 16, letterSpacing: "0.1em", color: "#E36F47" }}>SLEDGD</span>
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
  const allPlayers: Player[] = squad 
    ? (Object.values(squad).flat().filter((p): p is Player => typeof p !== "string" && !!p))
    : [];

  const rows: Player[][] = [];
  if (allPlayers.length > 0) {
    let offset = 0;
    for (const count of [2, 3, 3, 3]) {
      const chunk = allPlayers.slice(offset, offset + count);
      if (chunk.length > 0) rows.push(chunk);
      offset += count;
    }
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
