import { useState, useEffect, useMemo, useRef } from "react";
import html2canvas from "html2canvas";
import { useParams, useNavigate, useLocation } from "react-router-dom";
import { getTeamLogo, TeamBadge, ratingColor, CardBubble } from "../components/cricket";
import { SQUADS, getSquadKey, type Player } from "../data/squads";
import { TEAM_MAP } from "../data/teams";
import MatchMomentum from "../components/MatchMomentum";
import MatchReviews from "../components/MatchReviews";
import { authFetch, isLoggedIn } from "../services/auth";
import RemindMe from "../components/RemindMe";

const API = import.meta.env.VITE_API_URL ?? "http://localhost:4000";


// ── Fan Meter Component ──────────────────────────────────────
type FanSide = "team1" | "tourist" | "team2";
interface FanTally { counts: Record<FanSide, number>; total: number }

// Logged-in users vote as themselves; guests get a random id kept in this browser
function getVoterId() {
  const userId = localStorage.getItem("sledgd_userId");
  if (userId) return userId;
  let anon = localStorage.getItem("sledgd_voter_id");
  if (!anon) {
    anon = `anon_${crypto.randomUUID?.() ?? Math.random().toString(36).slice(2)}`;
    localStorage.setItem("sledgd_voter_id", anon);
  }
  return anon;
}

function FanMeter({ team1, team2, matchId }: { team1: string; team2: string; matchId: string }) {
  const [selection, setSelection] = useState<FanSide | null>(null);
  const [tally, setTally] = useState<FanTally>({ counts: { team1: 0, tourist: 0, team2: 0 }, total: 0 });

  const applyTally = (data: any) => {
    if (!data?.success) return;
    setTally({ counts: data.counts, total: data.total });
    if (data.mine) setSelection(data.mine);
  };

  const loadTally = () => {
    if (!matchId) return;
    fetch(`${API}/api/fan-meter/${matchId}?voter=${encodeURIComponent(getVoterId())}`)
      .then(r => r.json()).then(applyTally).catch(() => {});
  };

  useEffect(loadTally, [matchId]);

  const handleSelect = (side: FanSide) => {
    setSelection(side);
    authFetch(`/api/fan-meter/${matchId}`, {
      method: "POST",
      body: JSON.stringify({ voterId: getVoterId(), side }),
    }).then(r => r.json()).then(applyTally).catch(() => {});
  };

  // Real share of votes; an empty meter stays grey until the first vote
  const pct = (n: number) => tally.total ? Math.round((n / tally.total) * 100) : 0;
  const p1 = pct(tally.counts.team1);
  const p2 = pct(tally.counts.tourist);
  const p3 = tally.total ? 100 - p1 - p2 : 0;

  // Grid constants
  const ROWS = 6;
  const COLS = 15;
  const TOTAL = ROWS * COLS;

  const dots1 = Math.round((p1 / 100) * TOTAL);
  const dots2 = Math.round((p2 / 100) * TOTAL);

  const t1Data = getTeamLogo(team1);
  const t2Data = getTeamLogo(team2);
  const c1 = TEAM_MAP[t1Data.code]?.color || "var(--accent)";
  const c2 = TEAM_MAP[t2Data.code]?.color || "var(--accent)";

  return (
    <div style={{
      background: "var(--bg-card-grad)", borderRadius: "var(--radius-xl)", padding: "28px 24px 20px",
      border: "1px solid var(--border)", marginBottom: "20px", position: "relative",
      overflow: "hidden", boxShadow: "var(--shadow-card)"
    }}>
      {/* Selection Overlay */}
      {!selection && (
        <div style={{
          position: "absolute", inset: 0, zIndex: 100, 
          background: "var(--bg-card)", backdropFilter: "blur(12px)",
          display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center",
          animation: "fadeIn 0.3s ease-out"
        }}>
          <div style={{ padding: "0 24px", textAlign: "center", width: "100%", maxWidth: "500px" }}>
            <div style={{ width: "30px", height: "4px", background: "var(--border-strong)", borderRadius: "10px", margin: "0 auto 20px" }} />
            <p style={{ fontSize: "10px", fontWeight: 800, color: "var(--text-muted)", textTransform: "uppercase", letterSpacing: "0.2em", margin: "0 0 12px" }}>Fan Meter</p>
            <h4 style={{ fontSize: "20px", fontWeight: 800, color: "var(--text-primary)", margin: "0 0 24px", letterSpacing: "-0.01em" }}>Who are you rooting for in this one?</h4>
            
            <div style={{ display: "flex", gap: "12px", width: "100%" }}>
              {/* Team 1 */}
              <button 
                onClick={() => handleSelect("team1")}
                style={{
                  flex: 1, background: "rgb(var(--fg) / 0.03)", border: "1px solid var(--border)",
                  padding: "24px 12px", borderRadius: "20px", cursor: "pointer",
                  transition: "all 0.2s", display: "flex", flexDirection: "column", alignItems: "center", gap: "12px"
                }}
                onMouseEnter={e => { e.currentTarget.style.background = "rgb(var(--fg) / 0.06)"; e.currentTarget.style.borderColor = "var(--accent)"; }}
                onMouseLeave={e => { e.currentTarget.style.background = "rgb(var(--fg) / 0.03)"; e.currentTarget.style.borderColor = "var(--border)"; }}
              >
                <img src={t1Data.flag} style={{ width: "36px", height: "36px", objectFit: "contain" }} alt={team1} />
                <span style={{ fontSize: "11px", fontWeight: 800, color: "var(--text-primary)" }}>{t1Data.code}</span>
              </button>

              {/* Tourist */}
              <button 
                onClick={() => handleSelect("tourist")}
                style={{
                  flex: 1, background: "rgb(var(--fg) / 0.03)", border: "1px solid var(--border)",
                  padding: "24px 12px", borderRadius: "20px", cursor: "pointer",
                  transition: "all 0.2s", display: "flex", flexDirection: "column", alignItems: "center", gap: "12px"
                }}
                onMouseEnter={e => { e.currentTarget.style.background = "rgb(var(--fg) / 0.06)"; e.currentTarget.style.borderColor = "#888"; }}
                onMouseLeave={e => { e.currentTarget.style.background = "rgb(var(--fg) / 0.03)"; e.currentTarget.style.borderColor = "var(--border)"; }}
              >
                <span style={{ fontSize: "32px", height: "36px", display: "flex", alignItems: "center" }}>🌍</span>
                <span style={{ fontSize: "11px", fontWeight: 800, color: "var(--text-primary)" }}>Tourist</span>
              </button>

              <button 
                onClick={() => handleSelect("team2")}
                style={{
                  flex: 1, background: "rgb(var(--fg) / 0.03)", border: "1px solid var(--border)",
                  padding: "24px 12px", borderRadius: "20px", cursor: "pointer",
                  transition: "all 0.2s", display: "flex", flexDirection: "column", alignItems: "center", gap: "12px"
                }}
                onMouseEnter={e => { e.currentTarget.style.background = "rgb(var(--fg) / 0.06)"; e.currentTarget.style.borderColor = "var(--accent)"; }}
                onMouseLeave={e => { e.currentTarget.style.background = "rgb(var(--fg) / 0.03)"; e.currentTarget.style.borderColor = "var(--border)"; }}
              >
                <img src={t2Data.flag} style={{ width: "36px", height: "36px", objectFit: "contain" }} alt={team2} />
                <span style={{ fontSize: "11px", fontWeight: 800, color: "var(--text-primary)" }}>{t2Data.code}</span>
              </button>
            </div>
            
            <div style={{ marginTop: "24px", color: "var(--text-muted)", fontSize: "10px", fontWeight: 800, textTransform: "uppercase", letterSpacing: "0.1em", display: "flex", alignItems: "center", justifyContent: "center", gap: "8px", opacity: 0.5 }}>
               <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3"><path d="m7 15 5 5 5-5"/><path d="m7 9 5-5 5 5"/></svg>
               See fan club teams
            </div>
          </div>
        </div>
      )}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: "32px" }}>
        <div>
          <h3 style={{ fontSize: "16px", fontWeight: 800, color: "var(--text-primary)", margin: 0, letterSpacing: "-0.01em" }}>Fan Meter</h3>
          <p style={{ fontSize: "11px", color: "var(--text-muted)", margin: "4px 0 0" }}>Who the fans rooted for in this match</p>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: "14px", color: "var(--text-muted)" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "5px", fontSize: "12px", fontWeight: 700 }}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>
            {tally.total}
          </div>
          <svg onClick={loadTally} width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" style={{ cursor: "pointer", opacity: 0.6 }}><path d="M21 2v6h-6"/><path d="M3 12a9 9 0 0 1 15-6.7L21 8"/><path d="M3 12a9 9 0 0 0 15 6.7L21 16"/><path d="M21 22v-6h-6"/></svg>
        </div>
      </div>

      <div style={{ position: "relative", height: "180px" }}>
        {/* Labels - Positioned ABOVE dots with safe spacing */}
        <div style={{ display: "flex", justifyContent: "space-between", position: "absolute", width: "100%", top: -5, zIndex: 10 }}>
          <div style={{ textAlign: "center", width: "60px" }}>
            <img src={t1Data.flag} style={{ width: "24px", height: "24px", objectFit: "contain", marginBottom: 6 }} />
            <div style={{ fontSize: "16px", fontWeight: 900, color: "var(--text-primary)", fontFamily: "var(--font-display)" }}>{p1}%</div>
          </div>
          <div style={{ textAlign: "center", width: "60px", opacity: 0.8 }}>
            <span style={{ fontSize: "20px", marginBottom: 4, display: "block" }}>🌍</span>
            <div style={{ fontSize: "14px", fontWeight: 900, color: "var(--text-muted)", fontFamily: "var(--font-display)" }}>{p2}%</div>
          </div>
          <div style={{ textAlign: "center", width: "60px" }}>
            <img src={t2Data.flag} style={{ width: "24px", height: "24px", objectFit: "contain", marginBottom: 6 }} />
            <div style={{ fontSize: "16px", fontWeight: 900, color: "var(--text-primary)", fontFamily: "var(--font-display)" }}>{p3}%</div>
          </div>
        </div>

        {/* Dots Grid Curved - Lowered to avoid overlap */}
        <div style={{
          display: "grid", gridTemplateColumns: `repeat(${COLS}, 1fr)`, gap: "8px",
          padding: "0 10px", position: "absolute", width: "100%", top: "70px"
        }}>
          {Array.from({ length: TOTAL }).map((_, i) => {
            let color = "rgb(var(--fg) / 0.1)"; // default
            if (i < dots1) color = c1;
            else if (i < dots1 + dots2) color = "rgb(var(--fg) / 0.2)";
            else if (tally.total) color = c2;

            // Calculate Arch: higher in center
            // col 0..14. mid is 7.
            const col = i % COLS;
            const mid = (COLS - 1) / 2;
            const dist = Math.abs(col - mid);
            // Parabola: y = k * dist^2. We want center higher (smaller y). 
            // So center (dist=0) has y=0, sides (dist=7) have y=40.
            const offset = (dist * dist) * 0.8; 

            return (
              <div key={i} style={{
                width: "9px", height: "9px", borderRadius: "50%",
                background: color,
                transform: `translateY(${offset}px)`,
                transition: "background 0.5s ease",
                boxShadow: tally.total && (i < dots1 || i >= dots1 + dots2) ?`0 0 6px color-mix(in srgb, ${color} 27%, transparent)` : "none"
              }} />
            );
          })}
        </div>
      </div>

      <div style={{ display: "flex", justifyContent: "center", marginTop: "10px" }}>
        <button style={{
          background: "none", border: "none", color: "var(--text-muted)", fontSize: "10px",
          fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.15em",
          display: "flex", alignItems: "center", gap: "8px", cursor: "pointer", opacity: 0.5
        }}>
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3"><path d="m7 15 5 5 5-5"/><path d="m7 9 5-5 5 5"/></svg>
          See fan club teams
        </button>
      </div>
    </div>
  );
}


// ── Sub-components for Match Detail ────────────────────────────
function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <div style={{
      display: "flex", justifyContent: "space-between", alignItems: "center",
      padding: "14px 0", borderBottom: "1px solid var(--border)"
    }}>
      <span style={{ fontSize: "11px", color: "var(--text-muted)", textTransform: "uppercase", letterSpacing: "0.1em", fontWeight: 700 }}>{label}</span>
      <span style={{ fontSize: "13px", fontWeight: 800, color: "var(--text-primary)" }}>{value}</span>
    </div>
  );
}

function ScoreBadge({ name, score, highlight, size = 64 }: { name: string; score?: string; highlight?: boolean; size?: number }) {
  const { code, flag } = getTeamLogo(name);
  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "10px", flex: 1 }}>
      <div style={{
        width: size, height: size, borderRadius: "50%",
        background: "var(--bg-elevated)", border: `2px solid ${highlight ? "var(--accent)" : "var(--border-strong)"}`,
        display: "flex", alignItems: "center", justifyContent: "center",
        overflow: "hidden", position: "relative",
        boxShadow: highlight ? "var(--shadow-accent)" : "none"
      }}>
        <div style={{ width: "100%", height: "100%", background: `url(${flag}) center/cover no-repeat`, opacity: 0.2, filter: "blur(4px)", position: "absolute", zIndex: 0 }} />
        <span style={{ fontSize: size * 0.3, fontWeight: 900, color: "var(--text-primary)", zIndex: 1, fontFamily: "var(--font-display)", letterSpacing: "-0.02em" }}>{code}</span>
      </div>
      <div style={{ textAlign: "center" }}>
        <div style={{ fontSize: "18px", fontWeight: 900, fontFamily: "var(--font-display)", color: "var(--text-primary)" }}>{code}</div>
        {score && (
          <div style={{ fontSize: "16px", fontWeight: 800, color: highlight ? "var(--accent)" : "var(--text-muted)", marginTop: 2 }}>{score}</div>
        )}
        <div style={{ fontSize: "9px", color: "var(--text-muted)", textTransform: "uppercase", letterSpacing: "0.05em", marginTop: 2 }}>{name}</div>
      </div>
    </div>
  );
}

// ── Match Share Modal ───────────────────────────────────────
function MatchShareModal({ match, stars, review, onClose }: { match: any; stars: number; review?: string; onClose: () => void }) {
  const cardRef = useRef<HTMLDivElement>(null);
  const t1 = getTeamLogo(match.team1_full || match.team1);
  const t2 = getTeamLogo(match.team2_full || match.team2);
  const username = localStorage.getItem("sledgd_username") || "Guest";
  
  const getStatus = (s: number) => {
    if (s === 5) return "PEAK CINEMA";
    if (s === 4) return "VERY GOOD";
    if (s === 3) return "AVERAGE";
    if (s === 2) return "POOR";
    return "ABSOLUTE BORING";
  };
  const statusText = getStatus(stars);
  const color = stars >= 4 ? "#4ade80" : stars >= 3 ? "var(--accent)" : "#facc15";

  const handleDownload = async () => {
    if (!cardRef.current) return;
    try {
      const canvas = await html2canvas(cardRef.current, {
        backgroundColor: "#1C1C1E",
        scale: 2, // High resolution
        useCORS: true,
        logging: false
      });
      const link = document.createElement("a");
      link.download = `sledgd_${match.team1}_vs_${match.team2}_rating.png`;
      link.href = canvas.toDataURL("image/png");
      link.click();
    } catch (err) {
      console.error("Failed to download card:", err);
    }
  };

  return (
    <>
      <div onClick={onClose} style={{ position: "fixed", inset: 0, zIndex: 2000, background: "rgba(0,0,0,0.85)", backdropFilter: "blur(8px)", animation: "fadeIn 0.3s ease-out" }} />
      <div data-theme="dark" style={{
        position: "fixed", top: "50%", left: "50%", transform: "translate(-50%, -50%)", zIndex: 2001,
        width: "90%", maxWidth: "420px", background: "#1C1C1E", borderRadius: "32px",
        overflow: "hidden", animation: "popIn 0.3s cubic-bezier(0.34, 1.56, 0.64, 1)",
        boxShadow: "0 24px 80px rgba(0,0,0,0.8)"
      }}>
        <style>{`
          @keyframes fadeIn { from { opacity: 0; } to { opacity: 1; } }
          @keyframes popIn { from { transform: translate(-50%, -40%) scale(0.9); opacity: 0; } to { transform: translate(-50%, -50%) scale(1); opacity: 1; } }
        `}</style>

        {/* Modal Header */}
        <div style={{ padding: "24px 24px 0", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <h2 style={{ fontSize: "20px", fontWeight: 800, color: "var(--text-primary)", margin: 0 }}>Share</h2>
          <button onClick={onClose} style={{ background: "rgb(var(--fg) / 0.05)", border: "none", width: 32, height: 32, borderRadius: "50%", color: "var(--text-primary)", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer" }}>✕</button>
        </div>

        <div style={{ padding: "24px" }}>
          {/* Main Card */}
          <div ref={cardRef} style={{ 
            background: "linear-gradient(180deg, #2C2C2E 0%, #1C1C1E 100%)", 
            borderRadius: "24px", padding: "32px 24px", border: "1px solid rgb(var(--fg) / 0.06)",
            position: "relative", textAlign: "center"
          }}>
            {/* Download Button Overlay */}
            <button onClick={handleDownload} style={{ position: "absolute", top: 16, right: 16, background: "rgba(0,0,0,0.3)", border: "none", width: 36, height: 36, borderRadius: "10px", color: "var(--text-primary)", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", zIndex: 10 }}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
            </button>

            {/* Teams & Score Row */}
            <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", marginBottom: 28, padding: "0 10px" }}>
              <div style={{ flex: 1, textAlign: "center" }}>
                <img src={t1.flag} style={{ width: 44, height: 44, objectFit: "contain", marginBottom: 8 }} alt={t1.code} />
                <div style={{ fontSize: 13, fontWeight: 900, color: "var(--text-primary)", textTransform: "uppercase", marginBottom: 4 }}>{t1.code}</div>
                <div style={{ fontSize: 16, fontWeight: 900, color: "var(--accent)", fontFamily: "var(--font-display)" }}>{match.team1_score || "---"}</div>
              </div>
              
              <div style={{ marginTop: 20, fontSize: 14, fontWeight: 800, color: "rgb(var(--fg) / 0.1)", letterSpacing: "2px" }}>VS</div>
              
              <div style={{ flex: 1, textAlign: "center" }}>
                <img src={t2.flag} style={{ width: 44, height: 44, objectFit: "contain", marginBottom: 8 }} alt={t2.code} />
                <div style={{ fontSize: 13, fontWeight: 900, color: "var(--text-primary)", textTransform: "uppercase", marginBottom: 4 }}>{t2.code}</div>
                <div style={{ fontSize: 16, fontWeight: 900, color: "var(--accent)", fontFamily: "var(--font-display)" }}>{match.team2_score || "---"}</div>
              </div>
            </div>

            {/* Match Result */}
            <div style={{ 
              background: "rgb(var(--fg) / 0.03)", borderRadius: "12px", padding: "8px 16px",
              fontSize: "11px", fontWeight: 800, color: "rgb(var(--fg) / 0.5)", textTransform: "uppercase",
              letterSpacing: "0.05em", display: "inline-block", marginBottom: 32
            }}>
              {match.status || "Match Finished"}
            </div>

            {/* User Info & Comment */}
            <div style={{ marginBottom: 32 }}>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 10, marginBottom: 12 }}>
                <div style={{ width: 32, height: 32, borderRadius: "50%", background: "#444", border: "1.5px solid #fff", display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 900, color: "#fff", fontSize: 12 }}>
                  {username[0].toUpperCase()}
                </div>
                <div style={{ fontSize: 13, fontWeight: 800, color: "rgb(var(--fg) / 0.8)" }}>@{username.toLowerCase()}</div>
              </div>
              
              {review && (
                <div style={{ padding: "0 24px" }}>
                  <p style={{ fontSize: "14px", color: "var(--text-primary)", fontStyle: "italic", margin: 0, lineHeight: 1.5 }}>
                    "{review}"
                  </p>
                </div>
              )}
            </div>

            {/* Stars Rating */}
            <div style={{ textAlign: "center" }}>
              <div style={{ display: "flex", justifyContent: "center", gap: 8, marginBottom: 12 }}>
                {[1,2,3,4,5].map(i => (
                   <svg key={i} width="32" height="32" viewBox="0 0 24 24" fill={i <= stars ? color : "rgb(var(--fg) / 0.05)"} style={{ filter: i <= stars ? `drop-shadow(0 0 10px ${color}44)` : "none" }}>
                     <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/>
                   </svg>
                ))}
              </div>
              <div style={{ fontSize: 11, fontWeight: 900, color, letterSpacing: "0.2em", textTransform: "uppercase" }}>{statusText}</div>
              <div style={{ width: 24, height: 2, background: color, margin: "16px auto 0", opacity: 0.5 }} />
            </div>
          </div>

          {/* Share Grid */}
          <div style={{ marginTop: 32 }}>
            <p style={{ fontSize: 12, fontWeight: 800, color: "rgb(var(--fg) / 0.4)", marginBottom: 16 }}>Share on</p>
            <div style={{ display: "flex", gap: 16 }}>
              <div style={{ flex: 1, background: "rgb(var(--fg) / 0.03)", border: "1px solid rgb(var(--fg) / 0.06)", borderRadius: "20px", padding: "16px", display: "flex", flexDirection: "column", alignItems: "center", gap: 10, cursor: "pointer" }}>
                <div style={{ width: 48, height: 48, borderRadius: "50%", background: "#25D366", display: "flex", alignItems: "center", justifyContent: "center", color: "#fff" }}>
                  <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.445 0 .081 5.363.079 11.969c0 2.112.551 4.17 1.597 6.011L0 24l6.193-1.624a11.845 11.845 0 005.854 1.521h.005c6.602 0 11.968-5.363 11.97-11.97 0-3.201-1.245-6.212-3.504-8.471z"/></svg>
                </div>
                <span style={{ fontSize: "11px", fontWeight: 800, color: "var(--text-primary)" }}>WhatsApp</span>
              </div>
              <div style={{ flex: 1, background: "rgb(var(--fg) / 0.03)", border: "1px solid rgb(var(--fg) / 0.06)", borderRadius: "20px", padding: "16px", display: "flex", flexDirection: "column", alignItems: "center", gap: 10, cursor: "pointer" }}>
                <div style={{ width: 48, height: 48, borderRadius: "50%", background: "#000", border: "1px solid rgb(var(--fg) / 0.2)", display: "flex", alignItems: "center", justifyContent: "center", color: "#fff" }}>
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/></svg>
                </div>
                <span style={{ fontSize: "11px", fontWeight: 800, color: "var(--text-primary)" }}>X</span>
              </div>
            </div>
          </div>

          {/* Copy Link */}
          <button style={{
            marginTop: 24, width: "100%", padding: "20px", borderRadius: "18px",
            background: "rgb(var(--fg) / 0.05)", border: "1px solid rgb(var(--fg) / 0.1)",
            display: "flex", alignItems: "center", justifyContent: "center", gap: 10,
            color: "var(--text-primary)", fontSize: 14, fontWeight: 800, cursor: "pointer", transition: "0.2s"
          }} onMouseEnter={e => e.currentTarget.style.background = "rgb(var(--fg) / 0.1)"} onMouseLeave={e => e.currentTarget.style.background = "rgb(var(--fg) / 0.05)"}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><rect x="9" y="9" width="13" height="13" rx="2" ry="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>
            Copy Link
          </button>
        </div>
      </div>
    </>
  );
}

// ── Match Rating Component ───────────────────────────────────
function MatchRating({ matchId, review, setReview }: {
  matchId: string;
  review: string;
  setReview: (t: string) => void;
}) {
  const location = useLocation();
  const match = location.state?.match;
  const [hovered, setHovered] = useState(0);
  const [selected, setSelected] = useState(0);
  const [submitted, setSubmitted] = useState(false);
  const [showShareModal, setShowShareModal] = useState(false);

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
    localStorage.setItem(`match_rating_${matchId}`, JSON.stringify({ stars: selected, review: review.trim() }));
    setSubmitted(true);
  };

  const handleStarClick = (i: number) => {
    setSelected(i);
    if (i === 1 && !review.trim()) {
      setReview("most boring match of all time");
    }
  };

  const starColor = (idx: number) => (idx <= (hovered || selected) ? "var(--accent)" : "rgb(var(--fg) / 0.08)");
  return (
    <div style={{ background: "var(--bg-card-grad)", borderRadius: "var(--radius-xl)", padding: "24px", border: "1px solid var(--border)", marginBottom: "16px", boxShadow: "var(--shadow-card)" }}>
      <p style={{ fontSize: "10px", fontWeight: 800, letterSpacing: "0.2em", textTransform: "uppercase", color: "var(--text-muted)", margin: "0 0 16px" }}>
        Rate This Match
      </p>

      {submitted ? (
        <div>
          <div style={{ display: "flex", gap: "6px", marginBottom: "10px" }}>
            {[1,2,3,4,5].map(i => (
              <svg key={i} width="20" height="20" viewBox="0 0 24 24" fill={i <= selected ? "var(--accent)" : "rgb(var(--fg) / 0.05)"}>
                <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/>
              </svg>
            ))}
          </div>
          {review && <p style={{ fontSize: "13px", color: "rgb(var(--fg) / 0.45)", margin: "0 0 12px", lineHeight: 1.5 }}>"{review}"</p>}
          <div style={{ display: "flex", gap: 8 }}>
            <button onClick={() => setSubmitted(false)} style={{ background: "none", border: "1px solid var(--border)", borderRadius: "100px", padding: "5px 14px", color: "var(--text-muted)", fontSize: "10px", fontWeight: 800, textTransform: "uppercase", cursor: "pointer" }}>Edit</button>
            <button onClick={() => setShowShareModal(true)} style={{ background: "none", border: "1px solid var(--accent-border)", borderRadius: "100px", padding: "5px 14px", color: "var(--accent)", fontSize: "10px", fontWeight: 800, textTransform: "uppercase", cursor: "pointer" }}>Share card</button>
          </div>
          {showShareModal && match && <MatchShareModal match={match} stars={selected} review={review} onClose={() => setShowShareModal(false)} />}
        </div>
      ) : (
        <div>
          <div style={{ display: "flex", gap: "8px", marginBottom: "20px" }}>
            {[1,2,3,4,5].map(i => (
              <button key={i} onMouseEnter={() => setHovered(i)} onMouseLeave={() => setHovered(0)} onClick={() => handleStarClick(i)} style={{ background: "none", border: "none", padding: 0, cursor: "pointer" }}>
                <svg width="32" height="32" viewBox="0 0 24 24" fill={starColor(i)} style={{ transition: "all 0.15s" }}>
                  <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/>
                </svg>
              </button>
            ))}
          </div>

          <textarea
            value={review}
            onChange={(e) => setReview(e.target.value)}
            placeholder="What did you think of the match?"
            style={{
              width: "100%", background: "rgb(var(--fg) / 0.03)", border: "1px solid var(--border)",
              borderRadius: "14px", padding: "14px", color: "var(--text-primary)", fontSize: "14px",
              fontFamily: "var(--font-main)", minHeight: "80px", outline: "none", resize: "none", marginBottom: "16px",
              transition: "all 0.2s"
            }}
            onFocus={(e) => e.currentTarget.style.borderColor = "var(--accent)"}
            onBlur={(e) => e.currentTarget.style.borderColor = "var(--border)"}
          />

          <button onClick={handleSubmit} disabled={!selected} style={{ width: "100%", padding: "14px", background: selected ? "var(--text-primary)" : "var(--bg-surface)", color: selected ? "var(--bg-base)" : "var(--text-muted)", borderRadius: "14px", border: "none", fontSize: "11px", fontWeight: 800, textTransform: "uppercase", cursor: selected ? "pointer" : "default" }}>Save Rating</button>
        </div>
      )}
    </div>
  );
}


// ── Player Rating Modal Components ──────────────────────────
function RatingBadge({ value }: { value: number }) {
  const colorObj = ratingColor(value);
  const color = typeof colorObj === "string" ? colorObj : colorObj.bg;
  return (
    <span style={{
      fontFamily: "var(--font-display)", fontSize: 18, letterSpacing: "-0.02em",
      color: value === 0 ? "rgb(var(--fg) / 0.1)" : color,
      minWidth: 40, textAlign: "right",
    }}>
      {value === 0 ? "0.0" : value.toFixed(1)}
    </span>
  );
}

function PlayerAvatar({ player, size = 40 }: { player: Player; size?: number }) {
  const [err, setErr] = useState(false);
  const initials = player.name.split(" ").map(w => w[0]).join("").slice(0, 2).toUpperCase();
  
  if (err) {
    return (
      <div style={{
        width: size, height: size, borderRadius: "50%",
        display: "flex", alignItems: "center", justifyContent: "center",
        fontSize: size * 0.3, fontWeight: 700, color: "var(--text-muted)",
        background: "var(--bg-surface)", border: "1.5px solid var(--border)",
      }}>{initials}</div>
    );
  }

  return (
    <div style={{
      width: size, height: size, borderRadius: "50%",
      overflow: "hidden", flexShrink: 0,
      background: "var(--bg-surface)", border: "1.5px solid var(--border)",
    }}>
      <img
        src={`${player.localImg}.avif`}
        alt={player.name}
        onError={(e) => {
          const t = e.target as HTMLImageElement;
          const espnUrl = `https://a.espncdn.com/i/headshots/cricket/players/full/${player.espnId}.png`;
          
          if (t.src.includes(".avif")) {
            t.src = `${player.localImg}.webp`;
          } else if (t.src.includes(".webp")) {
            // Try ESPN as a final high-quality fallback
            if (player.espnId) {
               t.src = espnUrl;
            } else {
               setErr(true);
            }
          } else {
            setErr(true);
          }
        }}
        style={{ width: "100%", height: "100%", objectFit: "cover", objectPosition: "top" }}
      />
    </div>
  );
}

function RatingSheet({ player, rating, onChange, onClose }: {
  player: Player; rating: number; onChange: (v: number) => void; onClose: () => void;
}) {
  const rc = ratingColor(rating);

  return (
    <>
      <div onClick={onClose} style={{ position: "fixed", inset: 0, zIndex: 1100, background: "rgba(0,0,0,0.85)", backdropFilter: "blur(12px)", animation: "radFadeIn 0.3s ease-out" }} />
      <div style={{
        position: "fixed", top: "50%", left: "50%", transform: "translate(-50%, -50%)", zIndex: 1101,
        width: "85%", maxWidth: "320px", background: "var(--bg-elevated)", borderRadius: "32px",
        border: "1px solid var(--border-strong)",
        padding: "32px 24px",
        boxShadow: "0 32px 80px rgba(0,0,0,0.8)",
        animation: "radScaleIn 0.3s cubic-bezier(0.34, 1.56, 0.64, 1)",
        display: "flex", flexDirection: "column", alignItems: "center", textAlign: "center"
      }}>
        <style>{`
          @keyframes radFadeIn { from { opacity: 0; } to { opacity: 1; } }
          @keyframes radScaleIn { from { transform: translate(-50%, -45%) scale(0.9); opacity: 0; } to { transform: translate(-50%, -50%) scale(1); opacity: 1; } }
          
          .rslide {
            -webkit-appearance: none;
            width: 100%;
            height: 6px;
            border-radius: 10px;
            background: linear-gradient(to right, #E53935 0%, #E53935 40%, #FF9800 40%, #FF9800 70%, #43A047 70%, #43A047 90%, #1E88E5 90%, #1E88E5 100%);
            outline: none;
            cursor: pointer;
          }
          .rslide::-webkit-slider-thumb {
            -webkit-appearance: none;
            width: 24px;
            height: 24px;
            border-radius: 50%;
            background: #fff;
            border: 3px solid ${rc.bg};
            box-shadow: 0 0 15px ${rc.bg}88;
            transition: transform 0.1s;
          }
          .rslide:active::-webkit-slider-thumb { transform: scale(1.1); }
        `}</style>
        
        {/* Close Button Pin */}
        <button onClick={onClose} style={{ position: "absolute", top: 16, right: 16, background: "rgb(var(--fg) / 0.05)", border: "none", width: 28, height: 28, borderRadius: "50%", color: "rgb(var(--fg) / 0.3)", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", fontSize: 10, zIndex: 10 }}>✕</button>

        <div style={{ marginBottom: 16, marginTop: 8 }}>
          <div style={{ padding: 4, borderRadius: "50%", border: `3px solid ${rc.bg}`, transition: "border-color 0.2s", boxShadow: `0 0 20px ${rc.bg}33` }}>
            <PlayerAvatar player={player} size={110} />
          </div>
        </div>

        <div style={{ marginBottom: 20 }}>
          <div style={{ fontSize: 20, fontWeight: 900, color: "var(--text-primary)", letterSpacing: "-0.01em", marginBottom: 2 }}>{player.name}</div>
          <div style={{ fontSize: 12, fontWeight: 700, color: "var(--text-muted)", textTransform: "uppercase", letterSpacing: "0.15em" }}>{player.role}</div>
        </div>

        <div style={{ width: "100%", background: "rgb(var(--fg) / 0.02)", borderRadius: "20px", padding: "20px 16px", marginBottom: 24, border: "1px solid var(--border)" }}>
          <div style={{ fontSize: 42, fontWeight: 900, color: rc.bg, fontFamily: "var(--font-display)", letterSpacing: "-0.02em", marginBottom: 12 }}>
            {rating === 0 ? "0.0" : rating.toFixed(1)}
          </div>
          
          <input type="range" min={0} max={10} step={0.1} value={rating}
            onChange={e => onChange(parseFloat(e.target.value))} className="rslide" />
          
          <div style={{ display: "flex", justifyContent: "space-between", marginTop: 12 }}>
             <span style={{ fontSize: 9, fontWeight: 800, color: "rgb(var(--fg) / 0.2)", textTransform: "uppercase" }}>Poor</span>
             <span style={{ fontSize: 9, fontWeight: 800, color: rc.bg, textTransform: "uppercase" }}>Rating</span>
             <span style={{ fontSize: 9, fontWeight: 800, color: "rgb(var(--fg) / 0.2)", textTransform: "uppercase" }}>Elite</span>
          </div>
        </div>

        <button 
          onClick={onClose}
          style={{ 
            width: "100%", padding: "16px", borderRadius: "16px", background: rc.bg, color: "#fff",
            border: "none", fontSize: 12, fontWeight: 900, textTransform: "uppercase", letterSpacing: "0.15em",
            cursor: "pointer", boxShadow: `0 8px 24px ${rc.bg}44`
          }}
        >
          Done
        </button>
      </div>
    </>
  );
}

// Our squads are senior men's sides only; "India Women" or "India U19" share the
// IND code but must not borrow the men's XI
const SQUAD_EXCLUDED = /\b(women|u-?19|under-?19|a team|emerging|xi)\b|\bA$/i;

function PitchRatingModal({ matchId, t1, t2, t1Full, t2Full, series, onClose }: {
  matchId: string; t1: string; t2: string; t1Full: string; t2Full: string; series?: string; onClose: () => void
}) {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState<"t1" | "t2">("t1");
  const [ratings, setRatings] = useState<Record<string, number>>({});
  const [activePlayer, setActivePlayer] = useState<Player | null>(null);

  const t1Key = getSquadKey(t1);
  const t2Key = getSquadKey(t2);
  const currentKey = activeTab === "t1" ? t1Key : t2Key;
  const currentLabel = activeTab === "t1" ? t1Full : t2Full;
  const squad = SQUAD_EXCLUDED.test(currentLabel) ? null : SQUADS[currentKey] || null;

  // 2-3-3-3 pattern extraction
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
  const ratedCount = allPlayers.filter(p => (ratings[p.name] || 0) > 0).length;

  const handleFinalize = () => {
    const matchLog = {
      id: matchId, team: currentLabel, ratings,
      date: new Date().toISOString(),
      matchName: `${t1Full} vs ${t2Full}`,
    };
    const logs = JSON.parse(localStorage.getItem("loggedMatches") || "[]");
    localStorage.setItem("loggedMatches", JSON.stringify([matchLog, ...logs.filter((m: any) => m.id !== matchId)]));
    // Logged-in ratings also go to the server, where they feed Fan Pulse
    if (isLoggedIn()) {
      authFetch("/api/save-ratings", { method: "POST", body: JSON.stringify({ matchId, team: currentLabel, ratings }) }).catch(() => {});
    }
    navigate(`/share/${matchId}?team=${encodeURIComponent(currentLabel)}&t1=${encodeURIComponent(t1Full)}&t2=${encodeURIComponent(t2Full)}`);
  };

  const BUBBLE = 56;

  return (
    <div style={{ position: "fixed", inset: 0, zIndex: 900, background: "rgba(0,0,0,0.92)", backdropFilter: "blur(12px)", display: "flex", alignItems: "center", justifyContent: "center", padding: "10px" }}>
      <style>{`
        .pitch-players::-webkit-scrollbar { display: none; }
        .pitch-player { transition: transform 0.15s ease; }
        .pitch-player:hover { transform: translateY(-3px); }
      `}</style>
      <div style={{
        width: "100%", maxWidth: 420, background: "var(--bg-base)", borderRadius: 32, border: "1px solid var(--border-strong)",
        display: "flex", flexDirection: "column", position: "relative", overflow: "hidden",
        boxShadow: "0 40px 100px rgba(0,0,0,1)", height: "92vh", maxHeight: 860
      }}>

        {/* Header */}
        <div style={{ padding: "22px 20px 14px", zIndex: 10 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 12 }}>
            <div style={{ minWidth: 0 }}>
              <p style={{ fontSize: 10, fontWeight: 800, color: "var(--accent)", letterSpacing: "0.15em", textTransform: "uppercase", margin: "0 0 6px", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>Rate the XI{series ? ` · ${series}` : ""}</p>
              <h2 style={{ fontSize: 19, fontWeight: 900, color: "var(--text-primary)", margin: 0, letterSpacing: "-0.01em", lineHeight: 1.2 }}>{t1Full} <span style={{ color: "var(--text-muted)", fontWeight: 700 }}>vs</span> {t2Full}</h2>
            </div>
            
            {/* Team Toggle Pill */}
            <div style={{ 
              background: "rgb(var(--fg) / 0.03)", padding: 4, borderRadius: 100, border: "1.5px solid rgb(var(--fg) / 0.06)",
              display: "flex", gap: 2
            }}>
              <button onClick={() => setActiveTab("t1")} style={{
                padding: "6px 14px", borderRadius: 100, border: "none", fontSize: 10, fontWeight: 900,
                background: activeTab === "t1" ? "rgb(var(--fg) / 0.08)" : "transparent",
                color: activeTab === "t1" ? "var(--text-primary)" : "rgb(var(--fg) / 0.3)",
                display: "flex", alignItems: "center", gap: 6, cursor: "pointer", transition: "all 0.2s"
              }}>
                <TeamBadge teamName={t1} size={14} /> {getTeamLogo(t1).code}
              </button>
              <button onClick={() => setActiveTab("t2")} style={{
                padding: "6px 14px", borderRadius: 100, border: "none", fontSize: 10, fontWeight: 900,
                background: activeTab === "t2" ? "rgb(var(--fg) / 0.08)" : "transparent",
                color: activeTab === "t2" ? "var(--text-primary)" : "rgb(var(--fg) / 0.3)",
                display: "flex", alignItems: "center", gap: 6, cursor: "pointer", transition: "all 0.2s"
              }}>
                <TeamBadge teamName={t2} size={14} /> {getTeamLogo(t2).code}
              </button>
            </div>
          </div>

          {/* Concept disclaimer: squads are a fixed team list, not the XI that played this match */}
          {allPlayers.length > 0 && (
            <div style={{ marginTop: 12, display: "flex", alignItems: "flex-start", gap: 8, padding: "8px 10px", borderRadius: 10, background: "color-mix(in srgb, var(--accent) 8%, transparent)", border: "1px solid color-mix(in srgb, var(--accent) 30%, transparent)" }}>
              <span style={{ fontSize: 8, fontWeight: 900, letterSpacing: "0.15em", textTransform: "uppercase", color: "var(--accent)", border: "1px solid var(--accent)", borderRadius: 100, padding: "2px 7px", flexShrink: 0, marginTop: 1 }}>Concept</span>
              <span style={{ fontSize: 11, color: "var(--text-muted)", lineHeight: 1.45 }}>Sample squad. It may not be the actual XI for this match.</span>
            </div>
          )}

          {/* Progress */}
          {allPlayers.length > 0 && (
            <div style={{ marginTop: 14 }}>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: 10, fontWeight: 800, letterSpacing: "0.12em", textTransform: "uppercase", marginBottom: 6 }}>
                <span style={{ color: "var(--text-muted)" }}>Tap a player to rate</span>
                <span style={{ color: ratedCount === allPlayers.length ? "var(--live)" : "var(--text-primary)" }}>{ratedCount}/{allPlayers.length} rated</span>
              </div>
              <div style={{ height: 4, borderRadius: 4, background: "rgb(var(--fg) / 0.08)", overflow: "hidden" }}>
                <div style={{ height: "100%", width: `${(ratedCount / allPlayers.length) * 100}%`, background: "linear-gradient(90deg, var(--accent), var(--live))", borderRadius: 4, transition: "width 0.3s ease" }} />
              </div>
            </div>
          )}
        </div>

        {/* Field: a top-down cricket ground with mowing stripes, inner circle and pitch strip */}
        <div data-theme="dark" style={{ flex: 1, position: "relative", margin: "0 12px", overflow: "hidden", borderRadius: 24, border: "1px solid rgba(255,255,255,0.06)" }}>
          <div style={{
            position: "absolute", inset: 0,
            background: `
              radial-gradient(ellipse 120% 90% at 50% 50%, rgba(0,0,0,0) 55%, rgba(0,0,0,0.55) 100%),
              repeating-linear-gradient(180deg, #14532d 0px, #14532d 38px, #166534 38px, #166534 76px)`,
          }} />
          {/* 30-yard circle */}
          <div style={{ position: "absolute", left: "50%", top: "50%", width: "78%", height: "82%", transform: "translate(-50%,-50%)", borderRadius: "50%", border: "1.5px dashed rgba(255,255,255,0.22)" }} />
          {/* Pitch strip with creases */}
          <div style={{ position: "absolute", left: "50%", top: "50%", width: "14%", height: "34%", transform: "translate(-50%,-50%)", background: "linear-gradient(180deg, #c8b37a, #b39c62)", borderRadius: 3, opacity: 0.3, boxShadow: "0 0 30px rgba(0,0,0,0.35)" }}>
            <div style={{ position: "absolute", top: "12%", left: -6, right: -6, height: 1.5, background: "rgba(255,255,255,0.8)" }} />
            <div style={{ position: "absolute", bottom: "12%", left: -6, right: -6, height: 1.5, background: "rgba(255,255,255,0.8)" }} />
          </div>

          {/* Players */}
          <div className="pitch-players" style={{
            position: "absolute", inset: 0, zIndex: 1, overflowY: "auto", scrollbarWidth: "none",
            display: "flex", flexDirection: "column", justifyContent: rows.length ? "space-evenly" : "center",
            gap: 8, padding: "12px 0",
          }}>
            {rows.map((row, ri) => (
              <div key={ri} style={{ display: "flex", justifyContent: "space-evenly", width: "100%", padding: "0 8px" }}>
                {row.map(p => (
                  <div key={p.name} className="pitch-player" onClick={() => setActivePlayer(p)} style={{ cursor: "pointer" }}>
                    <CardBubble player={p} rating={ratings[p.name] || 0} size={BUBBLE} />
                  </div>
                ))}
              </div>
            ))}
            {!rows.length && (
              <div style={{ margin: "0 28px", padding: "22px 18px", borderRadius: 18, background: "rgba(0,0,0,0.55)", backdropFilter: "blur(6px)", textAlign: "center", color: "#fff" }}>
                <div style={{ fontSize: 28, marginBottom: 8 }}>🏏</div>
                <div style={{ fontSize: 14, fontWeight: 800, marginBottom: 4 }}>No squad for {currentLabel} yet</div>
                <div style={{ fontSize: 12, color: "rgba(255,255,255,0.6)", lineHeight: 1.5 }}>Player ratings are available for IPL teams and senior men's national sides.</div>
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div style={{ padding: "14px 20px 22px", position: "relative", zIndex: 10 }}>

           <div style={{ display: "flex", gap: 12 }}>
            <button onClick={onClose} style={{
              flex: 1, padding: "15px", borderRadius: 16, border: "1px solid rgb(var(--fg) / 0.08)",
              background: "rgb(var(--fg) / 0.03)", color: "rgb(var(--fg) / 0.5)", fontSize: 11, fontWeight: 900,
              textTransform: "uppercase", letterSpacing: "0.1em", cursor: "pointer", transition: "all 0.2s"
            }}>Cancel</button>
            <button onClick={handleFinalize} disabled={ratedCount === 0} style={{
              flex: 1.4, padding: "15px", borderRadius: 16, border: "none",
              background: ratedCount ? "var(--accent)" : "rgb(var(--fg) / 0.08)",
              color: ratedCount ? "var(--on-accent, #fff)" : "rgb(var(--fg) / 0.3)", fontSize: 11, fontWeight: 900,
              textTransform: "uppercase", letterSpacing: "0.1em", cursor: ratedCount ? "pointer" : "not-allowed",
              boxShadow: ratedCount ? "0 12px 32px color-mix(in srgb, var(--accent) 35%, transparent)" : "none", transition: "all 0.2s"
            }}>{ratedCount ? "Submit & Share →" : "Submit"}</button>
           </div>
        </div>

        {/* Overlay Slider */}
        {activePlayer && (
          <RatingSheet 
            player={activePlayer} 
            rating={ratings[activePlayer.name] || 0}
            onChange={v => setRatings((prev: Record<string, number>) => ({ ...prev, [activePlayer.name!]: v }))}
            onClose={() => setActivePlayer(null)}
          />
        )}
      </div>
    </div>
  );
}

// ── SLEDGD AI Prediction Component ───────────────────────────
function SledgdAIPrediction({ matchId, t1, t2 }: { matchId: string, t1: string, t2: string }) {
  const [prediction, setPrediction] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch(`${API}/api/predict/${matchId}`)
      .then(res => res.json())
      .then(data => { if (data.success) setPrediction(data.prediction); setLoading(false); })
      .catch(() => setLoading(false));
  }, [matchId]);

  if (loading) return (
    <div style={{ background: "var(--bg-card-grad)", borderRadius: "var(--radius-xl)", padding: "24px", border: "1px solid var(--border)", marginBottom: "16px", display: "flex", alignItems: "center", gap: 12 }}>
      <div style={{ width: 14, height: 14, border: "2px solid rgb(var(--fg) / 0.1)", borderTopColor: "var(--accent)", borderRadius: "50%", animation: "spin 1s linear infinite" }} />
      <span style={{ fontSize: "11px", color: "var(--text-muted)", fontWeight: 800, textTransform: "uppercase", letterSpacing: "0.1em" }}>Consulting SLEDGD AI...</span>
    </div>
  );

  if (!prediction) return null;

  const isModel = prediction.source === "ml_model";
  const model = prediction.model;

  return (
    <div style={{ 
      background: "var(--bg-card-grad)", borderRadius: "var(--radius-xl)", padding: "24px", border: "2px solid var(--accent-border)", 
      marginBottom: "16px", position: "relative", overflow: "hidden", boxShadow: "var(--shadow-card)"
    }}>
      {/* Background Glow */}
      <div style={{ position: "absolute", top: "-50px", right: "-50px", width: "150px", height: "150px", background: "var(--accent)", filter: "blur(80px)", opacity: 0.1, zIndex: 0 }} />

      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "20px", position: "relative", zIndex: 1 }}>
        <p style={{ fontSize: "10px", fontWeight: 800, letterSpacing: "0.2em", textTransform: "uppercase", color: "var(--accent)", margin: 0 }}>
          SLEDGD AI PREDICTION
        </p>
        <div style={{ background: "var(--accent-dim)", color: "var(--accent)", padding: "4px 10px", borderRadius: "100px", fontSize: "9px", fontWeight: 900, textTransform: "uppercase" }}>{isModel ? "ML Model" : "α Alpha"}</div>
      </div>

      <div style={{ position: "relative", zIndex: 1 }}>
        <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "10px", fontSize: "20px", fontWeight: 900, fontFamily: "var(--font-display)" }}>
          <span>{prediction.t1Prob}%</span>
          <span>{prediction.t2Prob}%</span>
        </div>
        
        <div style={{ height: "10px", background: "rgb(var(--fg) / 0.05)", borderRadius: "100px", overflow: "hidden", display: "flex", marginBottom: "12px" }}>
          <div style={{ width: `${prediction.t1Prob}%`, background: "var(--accent)", transition: "width 1s cubic-bezier(0.34, 1.56, 0.64, 1)" }} />
          <div style={{ width: `${prediction.t2Prob}%`, background: "rgb(var(--fg) / 0.1)", transition: "width 1s cubic-bezier(0.34, 1.56, 0.64, 1)" }} />
        </div>

        <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "24px", fontSize: "10px", fontWeight: 800, color: "var(--text-muted)", textTransform: "uppercase", letterSpacing: "0.05em" }}>
          <span style={{ color: prediction.t1Prob > prediction.t2Prob ? "var(--text-primary)" : "var(--text-muted)" }}>{t1}</span>
          <span style={{ color: prediction.t2Prob > prediction.t1Prob ? "var(--text-primary)" : "var(--text-muted)" }}>{t2}</span>
        </div>

        {isModel && prediction.drivers?.length > 0 && (
          <div style={{ marginBottom: "16px" }}>
            <p style={{ fontSize: "9px", fontWeight: 800, letterSpacing: "0.15em", textTransform: "uppercase", color: "var(--text-muted)", margin: "0 0 10px" }}>
              Why the model thinks so · {prediction.venueContext}
            </p>
            <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
              {prediction.drivers.map((d: any, idx: number) => (
                <div key={idx}>
                  <div style={{ display: "flex", justifyContent: "space-between", gap: 10, fontSize: "11px", fontWeight: 700, marginBottom: 4 }}>
                    <span style={{ color: "rgb(var(--fg) / 0.7)" }}>{d.label}</span>
                    <span style={{ color: "var(--accent)", flexShrink: 0 }}>→ {d.favours}</span>
                  </div>
                  <div style={{ height: "4px", background: "rgb(var(--fg) / 0.05)", borderRadius: "100px", overflow: "hidden" }}>
                    <div style={{ width: `${Math.max(d.weight * 100, 6)}%`, height: "100%", background: "var(--accent)", opacity: 0.4 + d.weight * 0.6, borderRadius: "100px" }} />
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {!isModel && <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
          {prediction.insights.map((insight: string, idx: number) => (
            <div key={idx} style={{ display: "flex", gap: "10px", alignItems: "start", background: "rgb(var(--fg) / 0.02)", padding: "12px 14px", borderRadius: "14px", border: "1px solid var(--border)" }}>
              <div style={{ width: 6, height: 6, borderRadius: "50%", background: "var(--accent)", marginTop: 4, flexShrink: 0 }} />
              <span style={{ fontSize: "12px", color: "rgb(var(--fg) / 0.6)", fontWeight: 600, lineHeight: 1.4 }}>{insight}</span>
            </div>
          ))}
        </div>}

        {isModel && model && (
          <div style={{ display: "flex", flexWrap: "wrap", gap: "6px 14px", marginTop: "16px", paddingTop: "14px", borderTop: "1px solid var(--border)", fontSize: "10px", fontWeight: 700, color: "var(--text-muted)" }}>
            <span>{model.name}</span>
            <span>Trained on IPL {model.trainingSeasons} ({model.trainingMatches} matches)</span>
            {model.testAccuracy != null && <span>Test accuracy <b style={{ color: "var(--text-primary)" }}>{(model.testAccuracy * 100).toFixed(1)}%</b></span>}
            {model.testRocAuc != null && <span>AUC <b style={{ color: "var(--text-primary)" }}>{model.testRocAuc.toFixed(2)}</b></span>}
            <span>Explained with {model.explainer}</span>
          </div>
        )}
      </div>
    </div>
  );
}

// ── MAIN PAGE ─────────────────────────────────────────────────
export default function MatchDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const [match, setMatch] = useState<any>(location.state?.match || null);
  const [loading, setLoading] = useState(!location.state?.match);
  const [showRatingModal, setShowRatingModal] = useState(false);
  const [activeComment, setActiveComment] = useState("");

  useEffect(() => {
    if (location.state?.match) return;
    fetch(`${API}/api/match/${id}`)
      .then(res => res.json())
      .then(data => { if (data.success) setMatch(data.match); setLoading(false); })
      .catch(() => setLoading(false));
  }, [id]);


  if (loading) return (
    <div style={{ minHeight: "100vh", background: "var(--page-bg)", color: "var(--text-primary)", display: "flex", alignItems: "center", justifyContent: "center", fontFamily: "var(--font-main)" }}>
      <div style={{ fontSize: "13px", color: "var(--text-muted)" }}>Loading match…</div>
    </div>
  );

  if (!match) return (
    <div style={{ minHeight: "100vh", background: "var(--page-bg)", color: "var(--text-primary)", display: "flex", alignItems: "center", justifyContent: "center", flexDirection: "column", gap: 16 }}>
      <p style={{ color: "var(--text-muted)" }}>Match not found</p>
      <button onClick={() => navigate("/home")} style={{ padding: "10px 24px", background: "var(--accent)", border: "none", borderRadius: "100px", color: "var(--on-accent)", fontWeight: 800 }}>Back to Home</button>
    </div>
  );

  const t1 = match.team1_full || match.team1;
  const t2 = match.team2_full || match.team2;

  return (
    <div style={{ minHeight: "100vh", background: "var(--page-bg)", color: "var(--text-primary)", fontFamily: "var(--font-main)", paddingBottom: 100 }}>
      {/* Mini Nav */}
      <nav style={{
        position: "sticky", top: 0, zIndex: 100, height: "56px",
        background: "var(--nav-bg)", backdropFilter: "blur(20px)",
        borderBottom: "1px solid var(--border)", display: "flex", alignItems: "center", padding: "0 20px"
      }}>
        <button onClick={() => navigate("/home")} style={{ background: "none", border: "none", color: "var(--text-muted)", fontSize: "14px", fontWeight: 700, cursor: "pointer" }}>← Back</button>
        <div style={{ width: "1px", height: "16px", background: "var(--border)", margin: "0 14px" }} />
        <span style={{ fontSize: "10px", fontWeight: 800, textTransform: "uppercase", color: "var(--text-muted)", letterSpacing: "0.1em" }}>Match Detail</span>
        {match.is_live && (
          <div style={{ marginLeft: "auto", display: "flex", alignItems: "center", gap: 6, fontSize: "9px", fontWeight: 900, color: "var(--live)", textTransform: "uppercase", letterSpacing: "0.15em" }}>
            <span style={{ width: 6, height: 6, borderRadius: "50%", background: "var(--live)", boxShadow: "0 0 8px var(--live)" }} />
            Live
          </div>
        )}
      </nav>

      <div style={{ maxWidth: "600px", margin: "0 auto", padding: "32px 20px" }}>
        {/* Header Section */}
        <div style={{ textAlign: "center", marginBottom: "40px" }}>
          <div style={{ fontSize: "10px", fontWeight: 800, color: "var(--accent)", letterSpacing: "0.2em", textTransform: "uppercase", marginBottom: 12 }}>
            {match.matchType || "T20"} · {match.series || "Cricket match"}
          </div>
          <h1 style={{ fontFamily: "var(--font-display)", fontSize: "clamp(24px, 6.6vw, 34px)", fontWeight: 800, margin: "0 0 6px", lineHeight: 1.15, letterSpacing: "-0.03em" }}>
            {t1} VS {t2}
          </h1>
          <p style={{ fontSize: "12px", color: "var(--text-muted)" }}>TBA · {match.date}</p>
        </div>

        {/* Score Card */}
        <div style={{ background: "var(--bg-card-grad)", borderRadius: "28px", border: "1px solid var(--border)", padding: "32px 24px", marginBottom: "16px", boxShadow: "var(--shadow-card)" }}>
          <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between" }}>
            <ScoreBadge name={t1} score={match.team1_score !== "---" ? match.team1_score : undefined} highlight />
            <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 8, marginTop: 14 }}>
              <div style={{ fontSize: "14px", fontWeight: 800, color: "rgb(var(--fg) / 0.1)", letterSpacing: "0.1em" }}>VS</div>
              {match.is_live && <div style={{ fontSize: "8px", fontWeight: 900, color: "var(--live)", textTransform: "uppercase", letterSpacing: "0.1em" }}>● LIVE</div>}
            </div>
            <ScoreBadge name={t2} score={match.team2_score !== "---" ? match.team2_score : undefined} />
          </div>

          <div style={{ marginTop: "32px", display: "flex", justifyContent: "center" }}>
            <div style={{
              background: "var(--accent-dim)", border: "1px solid var(--accent-border)",
              borderRadius: "100px", padding: "8px 20px",
              fontSize: "11px", fontWeight: 800, color: "var(--accent)",
              textTransform: "uppercase", letterSpacing: "0.05em"
            }}>
              {match.status || "Upcoming"}
            </div>
          </div>
          {!match.is_live && /starts|upcoming|scheduled/i.test(match.status || "Upcoming") && (
            <div style={{ marginTop: 14, display: "flex", justifyContent: "center" }}>
              <RemindMe matchId={id || ""} />
            </div>
          )}
        </div>

        {/* Fan Pulse link */}
        <a href={`/insights/${id}`} style={{
          display: "flex", alignItems: "center", justifyContent: "space-between", textDecoration: "none",
          background: "var(--bg-card)", border: "1px solid var(--border)", borderRadius: "var(--radius-xl)",
          padding: "14px 20px", marginBottom: "20px", color: "var(--text-primary)",
        }}>
          <span style={{ fontSize: 13, fontWeight: 800 }}>📊 Fan Pulse for this match</span>
          <span style={{ fontSize: 11, fontWeight: 800, color: "var(--accent)" }}>View →</span>
        </a>

        {/* Match Information */}
        <div style={{ background: "var(--bg-card-grad)", borderRadius: "24px", border: "1px solid var(--border)", padding: "10px 24px", marginBottom: "20px", boxShadow: "var(--shadow-card)" }}>
          <p style={{ fontSize: "10px", fontWeight: 800, color: "var(--text-muted)", textTransform: "uppercase", letterSpacing: "0.15em", margin: "14px 0 4px" }}>Match Information</p>
          <InfoRow label="Venue" value={match.venue || "TBA"} />
          <InfoRow label="Date" value={String(match.date)} />
          <InfoRow label="Format" value={match.matchType || "T20"} />
          <InfoRow label="Series" value={match.series || "Cricket match"} />
        </div>

        {/* Fan Meter */}
        <FanMeter team1={match.team1} team2={match.team2} matchId={id || ""} />

        {/* Momentum Chart */}
        <MatchMomentum 
          team1={match.team1} 
          team2={match.team2} 
          color1={TEAM_MAP[getTeamLogo(match.team1).code]?.color || "var(--accent)"} 
          color2={TEAM_MAP[getTeamLogo(match.team2).code]?.color || "var(--accent)"} 
          isUpcoming={match.status === "Upcoming" || (!match.is_live && match.team1_score === "---" && match.team2_score === "---")}
          currentOver={(() => {
            const s1 = match.team1_score || "";
            const s2 = match.team2_score || "";
            const isLive = match.is_live;

            // Extract over from scores (e.g. "160/5 (20.0 ov)")
            const getOv = (s: string) => {
              const m = s.match(/\((\d+)\.?/);
              return m ? parseInt(m[1]) : 0;
            };

            const ov1 = getOv(s1);
            const ov2 = getOv(s2);

            if (!isLive) return 40; // Finished match shows everything

            // If 2nd innings has started (ov2 > 0)
            if (ov2 > 0) return 20 + ov2;
            
            // If only 1st innings is in progress
            return ov1 || 5; 
          })()}
        />

        {/* AI Winner Prediction */}
        <SledgdAIPrediction matchId={id || ""} t1={match.team1_full || match.team1} t2={match.team2_full || match.team2} />

        {/* Match Rating */}
        <MatchRating
          matchId={id || ""}
          review={activeComment}
          setReview={setActiveComment}
        />

        {/* Community Discussion: shared reviews with the AI community mood */}
        <div style={{ background: "var(--bg-card-grad)", borderRadius: "var(--radius-xl)", padding: "0 24px 8px", border: "1px solid var(--border)", marginBottom: "20px", boxShadow: "var(--shadow-card)", overflow: "hidden" }}>
          <MatchReviews matchId={id || ""} />
        </div>

        {/* Rate Players Button */}
        <button
          onClick={() => setShowRatingModal(true)}
          style={{
            width: "100%", padding: "20px", background: "var(--accent)",
            border: "none", borderRadius: "20px", color: "var(--on-accent)", fontSize: "14px", fontWeight: 900,
            textTransform: "uppercase", letterSpacing: "0.15em", cursor: "pointer",
            boxShadow: "var(--shadow-accent)", transition: "transform 0.2s"
          }}
          onMouseEnter={e => e.currentTarget.style.transform = "scale(1.01)"}
          onMouseLeave={e => e.currentTarget.style.transform = "scale(1)"}
        >
          Rate Players →
        </button>

        {showRatingModal && (
          <PitchRatingModal 
            matchId={id || ""}
            t1={match.team1}
            t2={match.team2}
            t1Full={t1}
            t2Full={t2}
            series={match.series}
            onClose={() => setShowRatingModal(false)}
          />
        )}
      </div>
    </div>
  );
}
