import { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { ratingColor, TeamBadge } from "../components/cricket";

const API = "http://localhost:4000";

function timeAgo(date: string): string {
  const diff = Date.now() - new Date(date).getTime();
  const m = Math.floor(diff / 60000);
  if (m < 1) return "just now";
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  return `${Math.floor(h / 24)}d ago`;
}

export default function PublicProfile() {
  const { username } = useParams();
  const navigate = useNavigate();
  const me = localStorage.getItem("sledgd_username") || "";
  const [profile, setProfile] = useState<any>(null);
  const [reviews, setReviews] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<"reviews"|"stats">("reviews");

  useEffect(() => { fetchProfile(); }, [username]);

  async function fetchProfile() {
    setLoading(true);
    try {
      const res = await fetch(`${API}/api/users/${username}`);
      const data = await res.json();
      if (data.success) {
        setProfile(data.profile);
        setReviews(data.reviews);
      }
    } catch {}
    setLoading(false);
  }

  if (loading) return (
    <div style={{ minHeight: "100vh", background: "#0B0B0C", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontFamily: "Inter, sans-serif" }}>
      <div style={{ textAlign: "center" }}>
        <div style={{ fontSize: 32 }}>👤</div>
        <div style={{ color: "rgba(255,255,255,0.3)", marginTop: 12 }}>Loading profile...</div>
      </div>
    </div>
  );

  if (!profile) return (
    <div style={{ minHeight: "100vh", background: "#0B0B0C", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontFamily: "Inter, sans-serif" }}>
      <div style={{ textAlign: "center" }}>
        <div style={{ fontSize: 32 }}>🤷</div>
        <div style={{ color: "rgba(255,255,255,0.3)", marginTop: 12 }}>User not found</div>
        <button onClick={() => navigate(-1)} style={{ marginTop: 16, padding: "10px 24px", background: "#E36F47", border: "none", borderRadius: 100, color: "#fff", fontSize: 11, fontWeight: 800, cursor: "pointer" }}>Go Back</button>
      </div>
    </div>
  );

  const colors = ["#E36F47","#1E88E5","#43A047","#E53935","#8E24AA","#FF9800"];
  const avatarColor = colors[(username||"a").charCodeAt(0) % colors.length];

  return (
    <div style={{ minHeight: "100vh", background: "#0B0B0C", color: "#fff", fontFamily: "'Inter', sans-serif", paddingBottom: 40 }}>
      <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&display=swap" />

      {/* Nav */}
      <div style={{ position: "sticky", top: 0, zIndex: 50, background: "rgba(11,11,12,0.92)", backdropFilter: "blur(20px)", borderBottom: "1px solid rgba(255,255,255,0.05)", padding: "0 20px", height: 52, display: "flex", alignItems: "center", gap: 12 }}>
        <button onClick={() => navigate(-1)} style={{ background: "none", border: "none", color: "rgba(255,255,255,0.4)", cursor: "pointer", fontSize: 13, fontWeight: 700 }}>← Back</button>
        <span style={{ fontSize: 13, fontWeight: 700, color: "rgba(255,255,255,0.6)" }}>@{username}</span>
      </div>

      <div style={{ maxWidth: 600, margin: "0 auto", padding: "28px 20px 0" }}>

        {/* Profile header */}
        <div style={{ display: "flex", alignItems: "center", gap: 16, marginBottom: 24 }}>
          <div style={{ width: 64, height: 64, borderRadius: "50%", background: avatarColor, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 24, fontWeight: 800, color: "#fff", flexShrink: 0 }}>
            {(username||"?")[0].toUpperCase()}
          </div>
          <div style={{ flex: 1 }}>
            <div style={{ fontSize: 20, fontWeight: 800 }}>@{username}</div>
            <div style={{ fontSize: 10, color: "rgba(255,255,255,0.3)", marginTop: 4 }}>
              {profile.reviewCount} reviews · joined {timeAgo(profile.joinedAt)}
            </div>
          </div>
          {profile.favTeam && <TeamBadge teamName={profile.favTeam} size={40} />}
        </div>

        {/* Stats row */}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", background: "#111", borderRadius: 16, padding: "16px 12px", border: "1px solid rgba(255,255,255,0.06)", marginBottom: 24, gap: 8 }}>
          {[
            { label: "Reviews", value: profile.reviewCount || 0 },
            { label: "Avg Rating", value: profile.avgRating ? profile.avgRating.toFixed(1) : "-" },
            { label: "Matches", value: profile.matchCount || 0 },
          ].map(s => (
            <div key={s.label} style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 3 }}>
              <div style={{ fontSize: 22, fontWeight: 800, color: "#fff", lineHeight: 1 }}>{s.value}</div>
              <div style={{ fontSize: 8, fontWeight: 700, color: "rgba(255,255,255,0.3)", textTransform: "uppercase", letterSpacing: "0.14em" }}>{s.label}</div>
            </div>
          ))}
        </div>

        {/* Tabs */}
        <div style={{ display: "flex", borderBottom: "1px solid rgba(255,255,255,0.06)", marginBottom: 20 }}>
          {([["reviews","Reviews"],["stats","Stats"]] as const).map(([id, label]) => (
            <button key={id} onClick={() => setTab(id)} style={{
              flex: 1, background: "none", border: "none", cursor: "pointer",
              fontSize: 10, fontWeight: 800, letterSpacing: "0.14em", textTransform: "uppercase",
              color: tab === id ? "#E36F47" : "rgba(255,255,255,0.28)",
              padding: "12px 0", borderBottom: tab === id ? "2px solid #E36F47" : "2px solid transparent",
            }}>{label}</button>
          ))}
        </div>

        {tab === "reviews" && (
          reviews.length === 0 ? (
            <div style={{ textAlign: "center", padding: "40px 0", color: "rgba(255,255,255,0.3)" }}>No reviews yet</div>
          ) : (
            <div>
              {reviews.map((r, i) => {
                const rc = ratingColor(r.rating);
                return (
                  <div key={r._id} onClick={() => navigate(`/rate/${r.matchId}`)} style={{ padding: "14px 0", borderBottom: "1px solid rgba(255,255,255,0.04)", cursor: "pointer" }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 6 }}>
                      <div style={{ flex: 1, fontSize: 11, fontWeight: 700, color: "#E36F47" }}>{r.matchName || "Match"}</div>
                      <span style={{ fontSize: 9, color: "rgba(255,255,255,0.2)" }}>{timeAgo(r.createdAt)}</span>
                      <div style={{ padding: "3px 8px", borderRadius: 6, background: rc.bg, color: rc.text, fontSize: 11, fontWeight: 800 }}>{r.rating.toFixed(1)}</div>
                    </div>
                    {r.comment && <p style={{ margin: 0, fontSize: 13, color: "rgba(255,255,255,0.6)", lineHeight: 1.5 }}>{r.comment}</p>}
                  </div>
                );
              })}
            </div>
          )
        )}

        {tab === "stats" && (
          <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            {profile.favTeam && (
              <div style={{ background: "#111", border: "1px solid rgba(255,255,255,0.06)", borderRadius: 14, padding: "14px 16px", display: "flex", alignItems: "center", gap: 12 }}>
                <TeamBadge teamName={profile.favTeam} size={36} />
                <div>
                  <div style={{ fontSize: 11, fontWeight: 800, color: "#fff", textTransform: "uppercase" }}>{profile.favTeam}</div>
                  <div style={{ fontSize: 9, color: "rgba(255,255,255,0.3)", marginTop: 2 }}>Favourite Team</div>
                </div>
              </div>
            )}
            {profile.topPlayer && (
              <div style={{ background: "linear-gradient(135deg,rgba(227,111,71,0.12),rgba(227,111,71,0.04))", border: "1px solid rgba(227,111,71,0.2)", borderRadius: 14, padding: "14px 16px", display: "flex", alignItems: "center", gap: 12 }}>
                <div style={{ fontSize: 24 }}>⭐</div>
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: 13, fontWeight: 800, color: "#fff" }}>{profile.topPlayer.name}</div>
                  <div style={{ fontSize: 9, color: "rgba(255,255,255,0.35)", marginTop: 2 }}>Favourite Player · avg {profile.topPlayer.avg.toFixed(1)}</div>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
