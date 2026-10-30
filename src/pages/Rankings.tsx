import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { ratingColor, TeamBadge } from "../components/cricket";
import { BottomNav } from "../components/Navigation";
import { TEAM_MAP } from "../data/teams";


const API = import.meta.env.VITE_API_URL ?? "http://localhost:4000";

export default function Rankings() {
  const navigate = useNavigate();
  const [tab, setTab] = useState<"matches"|"players">("matches");
  const [matchRankings, setMatchRankings] = useState<any[]>([]);
  const [playerRankings, setPlayerRankings] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => { fetchRankings(); }, []);

  async function fetchRankings() {
    setLoading(true);
    try {
      const [mr, pr] = await Promise.all([
        fetch(`${API}/api/rankings/matches`).then(r => r.json()),
        fetch(`${API}/api/rankings/players`).then(r => r.json()),
      ]);
      if (mr.success) setMatchRankings(mr.rankings);
      if (pr.success) setPlayerRankings(pr.rankings);
    } catch {}
    setLoading(false);
  }

  const medals = ["🥇", "🥈", "🥉"];

  return (
    <div style={{ 
      minHeight: "100vh", background: "var(--page-bg)", color: "var(--text-primary)", 
      fontFamily: "var(--font-main)", paddingBottom: 100 
    }}>
      {/* Header */}
      <div style={{ 
        position: "sticky", top: 0, zIndex: 50, 
        background: "var(--nav-bg)", backdropFilter: "blur(20px)", 
        borderBottom: "1px solid rgb(var(--fg) / 0.06)", 
        padding: "0 20px", height: 60, display: "flex", alignItems: "center" 
      }}>
        <div style={{ width: 3, height: 16, background: "var(--accent)", marginRight: 10 }} />
        <span style={{ fontFamily: "var(--font-display)", fontSize: 22, fontWeight: 800, color: "var(--text-primary)", letterSpacing: "-0.03em" }}>Leaderboards</span>
      </div>

      <div style={{ maxWidth: 600, margin: "0 auto", padding: "20px" }}>
        {loading ? (
          <div style={{ textAlign: "center", padding: "60px 0", color: "rgb(var(--fg) / 0.2)" }}>Loading rankings...</div>
        ) : (
          <div>
            <div style={{ fontSize: 9, color: "rgb(var(--fg) / 0.25)", marginBottom: 16, textTransform: "uppercase", letterSpacing: "0.14em" }}>Best rated matches by community</div>
            {matchRankings.length === 0 ? (
              <div style={{ textAlign: "center", padding: "60px 0" }}>
                <div style={{ fontSize: 40, marginBottom: 16 }}>🏆</div>
                <div style={{ fontSize: 13, fontWeight: 700, color: "rgb(var(--fg) / 0.3)" }}>No match rankings yet</div>
                <div style={{ fontSize: 11, color: "rgb(var(--fg) / 0.15)", marginTop: 6 }}>Review matches to build the leaderboard</div>
              </div>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                {matchRankings.map((m, i) => {
                  const rc = ratingColor(m.avgRating);
                  return (
                    <div key={m.matchId} onClick={() => navigate(`/rate/${m.matchId}`)} style={{
                      display: "flex", alignItems: "center", gap: 16, padding: "16px",
                      background: "var(--bg-card-grad)", border: "1px solid var(--border)", 
                      borderRadius: 20, cursor: "pointer", boxShadow: "var(--shadow-card)",
                      transition: "transform 0.2s"
                    }}
                      onMouseEnter={e => e.currentTarget.style.transform = "scale(1.02)"}
                      onMouseLeave={e => e.currentTarget.style.transform = "scale(1)"}
                    >
                      <div style={{ 
                        width: 40, height: 40, borderRadius: 12, 
                        background: "rgb(var(--fg) / 0.03)", display: "flex", 
                        alignItems: "center", justifyContent: "center",
                        fontSize: i < 3 ? 20 : 13, color: i < 3 ? "var(--accent)" : "rgb(var(--fg) / 0.3)", fontWeight: 900
                      }}>
                        {i < 3 ? medals[i] : i + 1}
                      </div>
                      <div style={{ flex: 1 }}>
                        <div style={{ fontSize: 15, fontWeight: 800, color: "var(--text-primary)", letterSpacing: "-0.01em" }}>{m.matchName}</div>
                        <div style={{ fontSize: 10, color: "rgb(var(--fg) / 0.3)", fontWeight: 700, textTransform: "uppercase", marginTop: 4, letterSpacing: "0.05em" }}>{m.reviewCount} EXPERT REVIEWS</div>
                      </div>
                      <div style={{ 
                        padding: "8px 12px", borderRadius: 12, background: rc.bg, 
                        color: "#fff", fontSize: 16, fontWeight: 900, boxShadow: `0 4px 12px ${rc.bg}44`
                      }}>
                        {m.avgRating.toFixed(1)}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>
      <BottomNav active="rankings" />
    </div>
  );
}
