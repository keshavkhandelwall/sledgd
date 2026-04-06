import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { ratingColor } from "../components/cricket";
import { BottomNav } from "../components/Navigation";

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

function Avatar({ username, size = 44 }: { username: string; size?: number }) {
  const currentUsername = localStorage.getItem("sledgd_username") || "";
  const pfp = localStorage.getItem("sledgd_pfp");
  
  // If it's the current user, show their uploaded PFP
  if (username === currentUsername && pfp) {
    return (
      <div style={{ 
        width: size, height: size, borderRadius: "50%", 
        background: `url(${pfp}) center/cover no-repeat`, 
        flexShrink: 0, border: "1px solid rgba(255,255,255,0.1)" 
      }} />
    );
  }

  const colors = ["#E36F47","#1E88E5","#43A047","#E53935","#8E24AA","#FF9800"];
  const color = colors[username.charCodeAt(0) % colors.length];
  return (
    <div style={{ width: size, height: size, borderRadius: "50%", background: color, display: "flex", alignItems: "center", justifyContent: "center", fontSize: size * 0.4, fontWeight: 900, color: "#fff", flexShrink: 0, boxShadow: "0 4px 12px rgba(0,0,0,0.2)" }}>
      {username[0]?.toUpperCase()}
    </div>
  );
}


export default function Feed() {
  const navigate = useNavigate();
  const [reviews, setReviews] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [sort, setSort] = useState<"recent"|"likes">("recent");
  const username = localStorage.getItem("sledgd_username") || "";

  useEffect(() => {
    fetchFeed();
  }, [sort]);

  async function fetchFeed() {
    setLoading(true);
    try {
      // Fetch reviews across all matches — we'll aggregate from a global endpoint
      const res = await fetch(`${API}/api/feed?sort=${sort}`);
      const data = await res.json();
      if (data.success) setReviews(data.reviews);
    } catch {}
    setLoading(false);
  }

  async function toggleLike(review: any) {
    if (!username) return navigate("/onboarding");
    try {
      const res = await fetch(`${API}/api/reviews/${review.matchId}/${review._id}/like`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username }),
      });
      const data = await res.json();
      if (data.success) {
        setReviews(prev => prev.map(r => r._id === review._id
          ? { ...r, likesCount: data.likes, dislikesCount: data.dislikes, likes: data.liked ? [...(r.likes||[]), username] : (r.likes||[]).filter((u:string) => u !== username) }
          : r
        ));
      }
    } catch {}
  }

  return (
    <div style={{ 
      minHeight: "100vh", background: "var(--bg-base)", color: "#fff", 
      fontFamily: "var(--font-main)", paddingBottom: 100 
    }}>
      <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Bebas+Neue&family=DM+Sans:wght@400;700;800&display=swap" />

      {/* Header */}
      <div style={{ 
        position: "sticky", top: 0, zIndex: 50, 
        background: "rgba(18,18,20,0.85)", backdropFilter: "blur(20px)", 
        borderBottom: "1px solid rgba(255,255,255,0.06)", 
        padding: "0 20px", height: 60, display: "flex", alignItems: "center", justifyContent: "space-between" 
      }}>
        <div style={{ display: "flex", alignItems: "center" }}>
           <div style={{ width: 3, height: 16, background: "var(--accent)", marginRight: 10 }} />
           <span style={{ fontFamily: "'Bebas Neue', sans-serif", fontSize: 26, color: "#fff", letterSpacing: "0.12em", textTransform: "uppercase" }}>SLEDGD FEED</span>
        </div>
        <div style={{ display: "flex", border: "1px solid rgba(255,255,255,0.08)", borderRadius: 12, padding: "2px", background: "rgba(0,0,0,0.2)" }}>
          {(["recent","likes"] as const).map(s => (
            <button key={s} onClick={() => setSort(s)} style={{
              padding: "6px 14px", borderRadius: 10, border: "none", cursor: "pointer",
              fontSize: 9, fontWeight: 900, textTransform: "uppercase", letterSpacing: "0.1em",
              background: sort === s ? "var(--accent)" : "transparent",
              color: sort === s ? "#fff" : "rgba(255,255,255,0.4)",
              transition: "all 0.2s"
            }}>{s === "recent" ? "Newest" : "Popular"}</button>
          ))}
        </div>
      </div>

      <div style={{ maxWidth: 600, margin: "0 auto", padding: "16px 20px" }}>
        {loading ? (
          <div style={{ textAlign: "center", padding: "60px 0", color: "rgba(255,255,255,0.2)" }}>Loading feed...</div>
        ) : reviews.length === 0 ? (
          <div style={{ textAlign: "center", padding: "60px 0" }}>
            <div style={{ fontSize: 40, marginBottom: 16 }}>💬</div>
            <div style={{ fontSize: 14, fontWeight: 700, color: "rgba(255,255,255,0.3)" }}>No reviews yet</div>
            <div style={{ fontSize: 11, color: "rgba(255,255,255,0.15)", marginTop: 6 }}>Be the first to review a match</div>
            <button onClick={() => navigate("/home")} style={{ marginTop: 20, padding: "10px 24px", background: "#E36F47", border: "none", borderRadius: 100, color: "#fff", fontSize: 11, fontWeight: 800, cursor: "pointer" }}>Browse Matches</button>
          </div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: 1 }}>
            {reviews.map((review, i) => {
              const rc = ratingColor(review.rating);
              const liked = review.likes?.includes(username);
              return (
                <div key={review._id} style={{ 
                  background: "var(--bg-card-grad)", border: "1px solid var(--border)", 
                  borderRadius: 24, padding: "20px", marginBottom: "16px",
                  boxShadow: "var(--shadow-card)", animation: "fadeIn 0.4s ease-out"
                }}>
                  <div style={{ display: "flex", gap: 14 }}>
                    <Avatar username={review.username} />
                    <div style={{ flex: 1 }}>
                      <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 2 }}>
                        <span onClick={() => navigate(`/u/${review.username}`)} style={{ fontSize: 14, fontWeight: 800, color: "#fff", cursor: "pointer" }}>@{review.username}</span>
                        <span style={{ fontSize: 10, color: "rgba(255,255,255,0.2)", fontWeight: 700, marginLeft: "auto" }}>{timeAgo(review.createdAt).toUpperCase()}</span>
                      </div>
                      
                      {/* Match name tag */}
                      <div onClick={() => navigate(`/match/${review.matchId}`)} style={{ display: "inline-block", background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.06)", borderRadius: 8, padding: "4px 10px", fontSize: 10, color: "var(--accent)", fontWeight: 800, textTransform: "uppercase", marginBottom: 12, cursor: "pointer" }}>
                        {review.matchName || "Match Analysis"}
                      </div>
                      
                      {review.comment && (
                        <p style={{ margin: "0 0 16px", fontSize: 14, color: "rgba(255,255,255,0.8)", lineHeight: 1.6, fontWeight: 500 }}>{review.comment}</p>
                      )}
                      
                      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                         <button onClick={() => toggleLike(review)} style={{
                            display: "flex", alignItems: "center", gap: 6,
                            background: liked ? "rgba(255,255,255,0.08)" : "transparent",
                            border: "1px solid rgba(255,255,255,0.08)",
                            borderRadius: 12, padding: "6px 14px", cursor: "pointer",
                            color: liked ? "var(--accent)" : "rgba(255,255,255,0.4)", fontSize: 12, fontWeight: 900,
                            transition: "all 0.2s"
                         }}>
                            <svg width="14" height="14" viewBox="0 0 24 24" fill={liked?"currentColor":"none"} stroke="currentColor" strokeWidth="2.5"><path d="M14 9V5a3 3 0 0 0-3-3l-4 9v11h11.28a2 2 0 0 0 2-1.7l1.38-9a2 2 0 0 0-2-2.3H14z"/><path d="M7 22H4a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2h3"/></svg>
                            {review.likesCount || 0}
                         </button>
                         
                         <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                            <span style={{ fontSize: 9, fontWeight: 800, color: "rgba(255,255,255,0.2)", textTransform: "uppercase" }}>Analysis Score</span>
                            <div style={{ padding: "6px 12px", borderRadius: 10, background: rc.bg, color: "#fff", fontSize: 14, fontWeight: 900, boxShadow: `0 4px 10px ${rc.bg}33` }}>
                               {review.rating.toFixed(1)}
                            </div>
                         </div>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
      <BottomNav active="feed" />
    </div>
  );
}
