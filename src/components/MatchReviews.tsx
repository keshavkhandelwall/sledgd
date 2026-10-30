import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ratingColor } from "../components/cricket";
import { authFetch, isLoggedIn } from "../services/auth";

const API = import.meta.env.VITE_API_URL ?? "http://localhost:4000";

function timeAgo(date: string): string {
  const diff = Date.now() - new Date(date).getTime();
  const m = Math.floor(diff / 60000);
  if (m < 1) return "just now";
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  return `${Math.floor(h / 24)}d ago`;
}

function Avatar({ username }: { username: string }) {
  const letter = username[0]?.toUpperCase() || "?";
  const colors = ["var(--accent)","#1E88E5","#43A047","#E53935","#8E24AA","#FF9800"];
  const color  = colors[username.charCodeAt(0) % colors.length];
  return (
    <div style={{
      width: 36, height: 36, borderRadius: "50%", background: color,
      display: "flex", alignItems: "center", justifyContent: "center",
      fontSize: 14, fontWeight: 800, color: "#fff", flexShrink: 0,
    }}>{letter}</div>
  );
}

function RatingPip({ rating }: { rating: number }) {
  const rc = ratingColor(rating);
  return (
    <div style={{
      width: 36, height: 36, borderRadius: 10, background: rc.bg, color: rc.text,
      display: "flex", alignItems: "center", justifyContent: "center",
      fontSize: 14, fontWeight: 800, flexShrink: 0,
    }}>{rating.toFixed(1)}</div>
  );
}

interface Sentiment {
  label: "positive" | "neutral" | "negative";
  compound: number;
}

interface Mood {
  label: string;
  emoji: string;
  score: number;        // average VADER compound, -1 to 1
  comments: number;
  positive: number;     // % of scored comments
  neutral: number;
  negative: number;
}

const SENTIMENT_STYLE: Record<Sentiment["label"], { color: string; text: string }> = {
  positive: { color: "#4ade80", text: "Positive" },
  neutral:  { color: "rgb(var(--fg) / 0.45)", text: "Neutral" },
  negative: { color: "#f87171", text: "Negative" },
};

// ── Community mood: AI sentiment of this match's comments ──
function MoodCard({ mood }: { mood: Mood }) {
  const bars: [keyof typeof SENTIMENT_STYLE, number][] = [
    ["positive", mood.positive], ["neutral", mood.neutral], ["negative", mood.negative],
  ];
  return (
    <div style={{ background: "var(--bg-card)", border: "1px solid rgb(var(--fg) / 0.06)", borderRadius: 16, padding: "14px 16px", marginBottom: 16 }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 10 }}>
        <div>
          <div style={{ fontSize: 9, fontWeight: 800, color: "rgb(var(--fg) / 0.35)", letterSpacing: "0.14em", textTransform: "uppercase" }}>
            Community mood · AI
          </div>
          <div style={{ fontSize: 18, fontWeight: 800, color: "var(--text-primary)", marginTop: 2 }}>{mood.emoji} {mood.label}</div>
        </div>
        <div style={{ fontSize: 10, color: "rgb(var(--fg) / 0.35)", fontWeight: 600, textAlign: "right" }}>
          from {mood.comments} comment{mood.comments !== 1 ? "s" : ""}<br />
          score {mood.score > 0 ? "+" : ""}{mood.score.toFixed(2)}
        </div>
      </div>
      <div style={{ display: "flex", height: 8, borderRadius: 4, overflow: "hidden", background: "rgb(var(--fg) / 0.05)" }}>
        {bars.map(([k, pct]) => pct > 0 && (
          <div key={k} title={`${SENTIMENT_STYLE[k].text} ${pct}%`} style={{ width: `${pct}%`, background: SENTIMENT_STYLE[k].color }} />
        ))}
      </div>
      <div style={{ display: "flex", gap: 12, marginTop: 8 }}>
        {bars.map(([k, pct]) => (
          <span key={k} style={{ fontSize: 10, fontWeight: 700, color: SENTIMENT_STYLE[k].color }}>{SENTIMENT_STYLE[k].text} {pct}%</span>
        ))}
      </div>
      <div style={{ fontSize: 9, color: "rgb(var(--fg) / 0.2)", marginTop: 8 }}>
        Comments are classified by a sentiment model tuned for cricket talk, including Hinglish.
      </div>
    </div>
  );
}

interface Review {
  _id: string;
  sentiment?: Sentiment;
  username: string;
  rating: number;
  comment: string;
  team: string;
  likes: string[];
  dislikes: string[];
  likesCount: number;
  dislikesCount: number;
  createdAt: string;
}

export default function MatchReviews({ matchId }: { matchId: string }) {
  const [reviews, setReviews]       = useState<Review[]>([]);
  const [mood, setMood]             = useState<Mood | null>(null);
  const [sort, setSort]             = useState<"likes"|"recent">("likes");
  const [loading, setLoading]       = useState(true);
  const [submitting, setSubmitting] = useState(false);

  // Form state
  const [comment, setComment]     = useState("");
  const [myRating, setMyRating]   = useState(0);
  const [hoverRating, setHoverRating] = useState(0);
  const [showForm, setShowForm]   = useState(false);

  // Posting, liking and reporting need a logged-in account
  const navigate = useNavigate();
  const loggedIn = isLoggedIn();
  const username = loggedIn ? localStorage.getItem("sledgd_username") || "" : "";
  const [notice, setNotice] = useState("");

  const myReview = reviews.find(r => r.username === username);

  useEffect(() => {
    fetchReviews();
  }, [matchId, sort]);

  async function fetchReviews() {
    setLoading(true);
    try {
      const res = await fetch(`${API}/api/reviews/${matchId}?sort=${sort}`);
      const data = await res.json();
      if (data.success) {
        setReviews(data.reviews);
        setMood(data.mood ?? null);
      }
    } catch {}
    setLoading(false);
  }

  async function submitReview() {
    if (!myRating || !loggedIn) return;
    setSubmitting(true);
    setNotice("");
    try {
      const res = await authFetch(`/api/reviews/${matchId}`, {
        method: "POST",
        body: JSON.stringify({ rating: myRating, comment, team: "" }),
      });
      const data = await res.json();
      if (data.success) {
        setComment("");
        setMyRating(0);
        setShowForm(false);
        if (data.held) setNotice(data.message);
        await fetchReviews();
      } else setNotice(data.error || "Couldn't post your review");
    } catch { setNotice("Couldn't reach Sledgd. Try again."); }
    setSubmitting(false);
  }

  async function react(review: Review, kind: "like" | "dislike") {
    if (!loggedIn) return navigate("/");
    try {
      const res = await authFetch(`/api/reviews/${matchId}/${review._id}/${kind}`, { method: "POST" });
      const data = await res.json();
      if (!data.success) return setNotice(data.error || "");
      const on = kind === "like" ? data.liked : data.disliked;
      setReviews(prev => prev.map(r => {
        if (r._id !== review._id) return r;
        const likes = r.likes.filter(u => u !== username);
        const dislikes = r.dislikes.filter(u => u !== username);
        if (on) (kind === "like" ? likes : dislikes).push(username);
        return { ...r, likes, dislikes, likesCount: data.likes, dislikesCount: data.dislikes };
      }));
    } catch {}
  }
  const toggleLike = (review: Review) => react(review, "like");
  const toggleDislike = (review: Review) => react(review, "dislike");

  async function reportReview(review: Review) {
    if (!loggedIn) return navigate("/");
    if (!confirm(`Report @${review.username}'s review as abusive or spam?`)) return;
    try {
      const res = await authFetch(`/api/reviews/${matchId}/${review._id}/report`, { method: "POST" });
      const data = await res.json();
      setNotice(data.success ? "Thanks, we'll take a look." : data.error || "");
      if (data.hidden) await fetchReviews();
    } catch {}
  }

  async function deleteReview(review: Review) {
    if (!confirm("Delete your review?")) return;
    try {
      await authFetch(`/api/reviews/${matchId}/${review._id}`, { method: "DELETE" });
      await fetchReviews();
    } catch {}
  }

  const displayRating = hoverRating || myRating;

  return (
    <div style={{ fontFamily: "var(--font-main)", marginTop: 32 }}>
      {/* Header row */}
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 16 }}>
        <div style={{ display: "flex", alignItems: "baseline", gap: 8 }}>
          <span style={{ fontSize: 15, fontWeight: 800, color: "var(--text-primary)" }}>Reviews</span>
          <span style={{ fontSize: 11, color: "rgb(var(--fg) / 0.3)", fontWeight: 600 }}>{reviews.length} of {reviews.length}</span>
        </div>

        {/* Sort tabs */}
        <div style={{ display: "flex", gap: 2, background: "var(--bg-card)", borderRadius: 10, padding: 3, border: "1px solid rgb(var(--fg) / 0.06)" }}>
          {(["likes","recent"] as const).map(s => (
            <button key={s} onClick={() => setSort(s)} style={{
              padding: "5px 12px", borderRadius: 8, border: "none", cursor: "pointer",
              fontSize: 9, fontWeight: 800, textTransform: "uppercase", letterSpacing: "0.1em",
              background: sort === s ? "var(--accent)" : "transparent",
              color: sort === s ? "var(--on-accent)" : "rgb(var(--fg) / 0.35)",
              transition: "all 0.15s",
            }}>
              {s === "likes" ? "Most Liked" : "Recent"}
            </button>
          ))}
        </div>
      </div>

      {mood && <MoodCard mood={mood} />}

      {notice && (
        <div style={{ background: "var(--bg-card)", border: "1px solid var(--accent-border)", borderRadius: 12, padding: "10px 14px", marginBottom: 12, fontSize: 12, color: "var(--text-primary)" }}>{notice}</div>
      )}

      {/* Login prompt */}
      {!loggedIn && (
        <div style={{ background: "var(--bg-card)", border: "1px solid var(--accent-border)", borderRadius: 16, padding: "14px 18px", marginBottom: 16, display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
          <div style={{ fontSize: 12, fontWeight: 700, color: "var(--text-primary)" }}>Log in to write reviews and react to others</div>
          <button onClick={() => navigate("/")} style={{ padding: "9px 18px", background: "var(--accent)", border: "none", borderRadius: 10, color: "var(--on-accent)", fontSize: 11, fontWeight: 800, cursor: "pointer", flexShrink: 0 }}>Log in</button>
        </div>
      )}

      {/* Post review button / form */}
      {loggedIn && !showForm && !myReview && (
        <button onClick={() => setShowForm(true)} style={{
          width: "100%", padding: "12px", background: "var(--bg-card)",
          border: "1px dashed rgb(var(--fg) / 0.1)", borderRadius: 14,
          color: "rgb(var(--fg) / 0.35)", fontSize: 11, fontWeight: 700,
          cursor: "pointer", marginBottom: 16, textAlign: "center",
          letterSpacing: "0.06em", textTransform: "uppercase",
        }}>+ Write a Review</button>
      )}

      {loggedIn && showForm && (
        <div style={{ background: "var(--bg-card)", border: "1px solid rgb(var(--fg) / 0.08)", borderRadius: 16, padding: "16px 18px", marginBottom: 16 }}>
          <div style={{ fontSize: 10, fontWeight: 700, color: "rgb(var(--fg) / 0.3)", textTransform: "uppercase", letterSpacing: "0.14em", marginBottom: 12 }}>
            Reviewing as @{username}
          </div>

          {/* Star rating picker */}
          <div style={{ marginBottom: 12 }}>
            <div style={{ fontSize: 10, color: "rgb(var(--fg) / 0.4)", marginBottom: 6, fontWeight: 600 }}>Match Rating (1–10)</div>
            <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
              {[1,2,3,4,5,6,7,8,9,10].map(n => {
                const rc = ratingColor(n);
                const active = displayRating === n;
                return (
                  <button key={n}
                    onClick={() => setMyRating(n)}
                    onMouseEnter={() => setHoverRating(n)}
                    onMouseLeave={() => setHoverRating(0)}
                    style={{
                      width: 36, height: 36, borderRadius: 9, border: "none", cursor: "pointer",
                      background: active || (displayRating >= n && displayRating > 0) ? rc.bg : "var(--bg-input)",
                      color: active || (displayRating >= n && displayRating > 0) ? rc.text : "rgb(var(--fg) / 0.3)",
                      fontSize: 12, fontWeight: 800,
                      transition: "all 0.1s",
                      outline: myRating === n ? `2px solid ${rc.bg}` : "none",
                      outlineOffset: 2,
                    }}
                  >{n}</button>
                );
              })}
            </div>
          </div>

          {/* Comment input */}
          <textarea
            value={comment}
            onChange={e => setComment(e.target.value)}
            placeholder="Share your thoughts on the match... (optional)"
            rows={3}
            maxLength={500}
            style={{
              width: "100%", background: "var(--bg-input)", border: "1px solid rgb(var(--fg) / 0.08)",
              borderRadius: 10, padding: "10px 14px", color: "var(--text-primary)", fontSize: 12,
              outline: "none", resize: "none", fontFamily: "inherit",
              boxSizing: "border-box",
            }}
          />
          <div style={{ fontSize: 9, color: "rgb(var(--fg) / 0.2)", textAlign: "right", marginTop: 4 }}>{comment.length}/500</div>

          <div style={{ display: "flex", gap: 8, marginTop: 12 }}>
            <button onClick={() => setShowForm(false)} style={{ flex: 1, padding: "10px", background: "var(--bg-input)", border: "1px solid rgb(var(--fg) / 0.08)", borderRadius: 10, color: "rgb(var(--fg) / 0.4)", fontSize: 11, fontWeight: 700, cursor: "pointer" }}>Cancel</button>
            <button
              onClick={submitReview}
              disabled={!myRating || submitting}
              style={{
                flex: 2, padding: "10px", background: myRating ? "var(--accent)" : "#2a2a2a",
                border: "none", borderRadius: 10, color: myRating ? "var(--on-accent)" : "rgb(var(--fg) / 0.2)",
                fontSize: 11, fontWeight: 800, cursor: myRating ? "pointer" : "default",
                transition: "background 0.15s",
              }}
            >{submitting ? "Posting..." : "Post Review"}</button>
          </div>
        </div>
      )}

      {/* Review list */}
      {loading ? (
        <div style={{ textAlign: "center", padding: "32px 0", color: "rgb(var(--fg) / 0.2)", fontSize: 12 }}>Loading reviews...</div>
      ) : reviews.length === 0 ? (
        <div style={{ textAlign: "center", padding: "40px 0" }}>
          <div style={{ fontSize: 28, marginBottom: 10 }}>💬</div>
          <div style={{ fontSize: 12, color: "rgb(var(--fg) / 0.3)", fontWeight: 600 }}>No reviews yet</div>
          <div style={{ fontSize: 10, color: "rgb(var(--fg) / 0.15)", marginTop: 4 }}>Be the first to review this match</div>
        </div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 1 }}>
          {reviews.map((review, i) => {
            const isMe = review.username === username;
            const liked    = review.likes?.includes(username);
            const disliked = review.dislikes?.includes(username);
            return (
              <div key={review._id} style={{
                padding: "16px 0",
                borderBottom: i < reviews.length - 1 ? "1px solid rgb(var(--fg) / 0.05)" : "none",
              }}>
                <div style={{ display: "flex", gap: 12, alignItems: "flex-start" }}>
                  <Avatar username={review.username} />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    {/* Top row */}
                    <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 6 }}>
                      <span style={{ fontSize: 12, fontWeight: 700, color: isMe ? "var(--accent)" : "var(--text-primary)" }}>
                        @{review.username}
                      </span>
                      {isMe && <span style={{ fontSize: 8, fontWeight: 800, color: "var(--accent)", letterSpacing: "0.1em", border: "1px solid var(--accent-border)", padding: "1px 6px", borderRadius: 4 }}>YOU</span>}
                      {review.comment && review.sentiment && (
                        <span title={`AI sentiment score ${review.sentiment.compound.toFixed(2)}`} style={{
                          fontSize: 8, fontWeight: 800, letterSpacing: "0.08em", textTransform: "uppercase",
                          color: SENTIMENT_STYLE[review.sentiment.label].color,
                          border: `1px solid ${SENTIMENT_STYLE[review.sentiment.label].color}55`,
                          padding: "1px 6px", borderRadius: 4,
                        }}>{SENTIMENT_STYLE[review.sentiment.label].text}</span>
                      )}
                      <span style={{ fontSize: 9, color: "rgb(var(--fg) / 0.2)", marginLeft: "auto" }}>{timeAgo(review.createdAt)}</span>
                      <RatingPip rating={review.rating} />
                    </div>

                    {/* Comment */}
                    {review.comment && (
                      <p style={{ margin: "0 0 10px 0", fontSize: 13, color: "rgb(var(--fg) / 0.75)", lineHeight: 1.5, wordBreak: "break-word" }}>
                        {review.comment}
                      </p>
                    )}

                    {/* Actions row */}
                    <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
                      {/* Like */}
                      <button onClick={() => toggleLike(review)} style={{
                        display: "flex", alignItems: "center", gap: 5,
                        background: liked ? "var(--accent-dim)" : "transparent",
                        border: liked ? "1px solid var(--accent-border)" : "1px solid rgb(var(--fg) / 0.08)",
                        borderRadius: 8, padding: "5px 10px", cursor: "pointer",
                        color: liked ? "var(--accent)" : "rgb(var(--fg) / 0.3)",
                        fontSize: 11, fontWeight: 700, transition: "all 0.15s",
                      }}>
                        <svg width="12" height="12" viewBox="0 0 24 24" fill={liked ? "currentColor" : "none"} stroke="currentColor" strokeWidth="2"><path d="M14 9V5a3 3 0 0 0-3-3l-4 9v11h11.28a2 2 0 0 0 2-1.7l1.38-9a2 2 0 0 0-2-2.3H14z"/><path d="M7 22H4a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2h3"/></svg>
                        {review.likesCount || 0}
                      </button>

                      {/* Dislike */}
                      <button onClick={() => toggleDislike(review)} style={{
                        display: "flex", alignItems: "center", gap: 5,
                        background: disliked ? "rgba(229,57,53,0.12)" : "transparent",
                        border: disliked ? "1px solid rgba(229,57,53,0.3)" : "1px solid rgb(var(--fg) / 0.08)",
                        borderRadius: 8, padding: "5px 10px", cursor: "pointer",
                        color: disliked ? "#E53935" : "rgb(var(--fg) / 0.3)",
                        fontSize: 11, fontWeight: 700, transition: "all 0.15s",
                      }}>
                        <svg width="12" height="12" viewBox="0 0 24 24" fill={disliked ? "currentColor" : "none"} stroke="currentColor" strokeWidth="2"><path d="M10 15v4a3 3 0 0 0 3 3l4-9V2H5.72a2 2 0 0 0-2 1.7l-1.38 9a2 2 0 0 0 2 2.3H10z"/><path d="M17 2h2.67A2.31 2.31 0 0 1 22 4v7a2.31 2.31 0 0 1-2.33 2H17"/></svg>
                        {review.dislikesCount || 0}
                      </button>

                      {/* Report (others' reviews) */}
                      {!isMe && (
                        <button onClick={() => reportReview(review)} title="Report abuse or spam" style={{
                          marginLeft: "auto", background: "transparent", border: "1px solid rgb(var(--fg) / 0.06)",
                          borderRadius: 8, padding: "5px 10px", cursor: "pointer",
                          color: "rgb(var(--fg) / 0.2)", fontSize: 9, fontWeight: 700,
                          textTransform: "uppercase", letterSpacing: "0.08em",
                        }}>Report</button>
                      )}

                      {/* Delete (own review only) */}
                      {isMe && (
                        <button onClick={() => deleteReview(review)} style={{
                          marginLeft: "auto", background: "transparent", border: "1px solid rgb(var(--fg) / 0.06)",
                          borderRadius: 8, padding: "5px 10px", cursor: "pointer",
                          color: "rgb(var(--fg) / 0.2)", fontSize: 9, fontWeight: 700,
                          textTransform: "uppercase", letterSpacing: "0.08em",
                        }}>Delete</button>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
