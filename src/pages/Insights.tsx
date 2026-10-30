import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { ratingColor } from "../components/cricket";

const API = import.meta.env.VITE_API_URL ?? "http://localhost:4000";
const PARTNER_EMAIL = "partners@sledgd.example";   // replace before pitching

// Series colours, fixed order (validated for colour-blind separation on light and dark surfaces)
const SERIES = { reviews: "#D9663F", playerRatings: "#4A86E8", votes: "#4E9F3D" } as const;
const SERIES_LABEL = { reviews: "Reviews", playerRatings: "Player ratings", votes: "Fan votes" } as const;

interface Mood { label: string; emoji: string; score: number; comments: number; positive: number; neutral: number; negative: number }
interface PlayerRow { player: string; team: string; avgRating: number; ratings: number }

// ── Shared pieces ─────────────────────────────────────────────
const card: React.CSSProperties = { background: "var(--bg-card)", border: "1px solid var(--border)", borderRadius: "var(--radius-xl, 20px)", padding: "20px" };
const h3: React.CSSProperties = { fontSize: 11, fontWeight: 800, color: "var(--text-muted)", textTransform: "uppercase", letterSpacing: "0.15em", margin: "0 0 14px" };

function Kpi({ label, value, hint }: { label: string; value: string | number; hint?: string }) {
  return (
    <div style={{ ...card, padding: "16px" }}>
      <div style={{ fontSize: 10, fontWeight: 800, color: "var(--text-muted)", textTransform: "uppercase", letterSpacing: "0.12em" }}>{label}</div>
      <div style={{ fontSize: 26, fontWeight: 900, fontFamily: "var(--font-display)", color: "var(--text-primary)", marginTop: 6, letterSpacing: "-0.02em" }}>{value}</div>
      {hint && <div style={{ fontSize: 11, color: "var(--text-muted)", marginTop: 2 }}>{hint}</div>}
    </div>
  );
}

function MoodCard({ mood }: { mood: Mood | null }) {
  if (!mood) return <div style={card}><div style={h3}>Fan mood</div><div style={{ fontSize: 13, color: "var(--text-muted)" }}>No written reviews yet.</div></div>;
  const parts = [["Positive", mood.positive, "var(--rating-good, #43A047)"], ["Neutral", mood.neutral, "rgb(var(--fg) / 0.25)"], ["Negative", mood.negative, "var(--rating-low, #E53935)"]] as const;
  return (
    <div style={card}>
      <div style={h3}>Fan mood · AI sentiment</div>
      <div style={{ fontSize: 24, fontWeight: 900, color: "var(--text-primary)" }}>{mood.emoji} {mood.label}</div>
      <div style={{ fontSize: 12, color: "var(--text-muted)", margin: "2px 0 14px" }}>from {mood.comments} comment{mood.comments !== 1 ? "s" : ""} · score {mood.score > 0 ? "+" : ""}{mood.score.toFixed(2)} (−1 to +1)</div>
      <div style={{ display: "flex", height: 10, borderRadius: 6, overflow: "hidden", gap: 2 }}>
        {parts.map(([l, pct, c]) => pct > 0 && <div key={l} title={`${l} ${pct}%`} style={{ width: `${pct}%`, background: c }} />)}
      </div>
      <div style={{ display: "flex", gap: 14, marginTop: 8 }}>
        {parts.map(([l, pct, c]) => (
          <span key={l} style={{ fontSize: 11, color: "var(--text-muted)", display: "flex", alignItems: "center", gap: 5 }}>
            <span style={{ width: 8, height: 8, borderRadius: 2, background: c }} />{l} {pct}%
          </span>
        ))}
      </div>
    </div>
  );
}

function RatingPill({ value }: { value: number }) {
  const rc = ratingColor(value);
  return <span style={{ background: rc.bg, color: rc.text, fontSize: 12, fontWeight: 900, padding: "3px 8px", borderRadius: 8, minWidth: 40, textAlign: "center", display: "inline-block" }}>{value.toFixed(1)}</span>;
}

function PlayerTable({ rows, showTeam = true }: { rows: PlayerRow[]; showTeam?: boolean }) {
  if (!rows.length) return <div style={{ fontSize: 13, color: "var(--text-muted)" }}>No player ratings yet.</div>;
  return (
    <div style={{ display: "flex", flexDirection: "column" }}>
      {rows.map((r, i) => (
        <div key={r.player + r.team} style={{ display: "flex", alignItems: "center", gap: 12, padding: "10px 0", borderTop: i ? "1px solid var(--border)" : "none" }}>
          <span style={{ width: 20, fontSize: 12, fontWeight: 800, color: "var(--text-muted)" }}>{i + 1}</span>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: 13, fontWeight: 800, color: "var(--text-primary)" }}>{r.player}</div>
            {showTeam && r.team && <div style={{ fontSize: 11, color: "var(--text-muted)" }}>{r.team}</div>}
          </div>
          <span style={{ fontSize: 11, color: "var(--text-muted)" }}>{r.ratings} rating{r.ratings !== 1 ? "s" : ""}</span>
          <RatingPill value={r.avgRating} />
        </div>
      ))}
    </div>
  );
}

function Tooltip({ x, children }: { x: string; children: React.ReactNode }) {
  return (
    <div style={{ position: "absolute", left: x, top: -6, transform: "translate(-50%, -100%)", background: "var(--bg-elevated)", border: "1px solid var(--border-strong)", borderRadius: 8, padding: "6px 10px", fontSize: 11, color: "var(--text-primary)", whiteSpace: "nowrap", pointerEvents: "none", zIndex: 5, boxShadow: "0 8px 20px rgba(0,0,0,0.35)" }}>
      {children}
    </div>
  );
}

// Stacked daily activity bars, with hover breakdown
function ActivityChart({ days }: { days: { day: string; reviews: number; playerRatings: number; votes: number }[] }) {
  const [hover, setHover] = useState<number | null>(null);
  const keys = ["reviews", "playerRatings", "votes"] as const;
  const max = Math.max(1, ...days.map(d => d.reviews + d.playerRatings + d.votes));
  const H = 140;
  return (
    <div>
      <div style={{ display: "flex", gap: 14, marginBottom: 12, flexWrap: "wrap" }}>
        {keys.map(k => (
          <span key={k} style={{ fontSize: 11, color: "var(--text-muted)", display: "flex", alignItems: "center", gap: 6 }}>
            <span style={{ width: 10, height: 10, borderRadius: 3, background: SERIES[k] }} />{SERIES_LABEL[k]}
          </span>
        ))}
      </div>
      <div style={{ position: "relative", height: H, display: "flex", alignItems: "flex-end", gap: 4, borderBottom: "1px solid var(--border)" }}>
        {days.map((d, i) => {
          const total = d.reviews + d.playerRatings + d.votes;
          return (
            <div key={d.day} onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)}
              style={{ flex: 1, height: "100%", display: "flex", flexDirection: "column-reverse", gap: total ? 2 : 0, cursor: "default", opacity: hover === null || hover === i ? 1 : 0.55 }}>
              {keys.map((k, ki) => d[k] > 0 && (
                <div key={k} style={{ height: `${(d[k] / max) * (H - 8)}px`, background: SERIES[k], borderRadius: ki === keys.length - 1 || keys.slice(ki + 1).every(n => !d[n]) ? "4px 4px 0 0" : 0 }} />
              ))}
            </div>
          );
        })}
        {hover !== null && (
          <Tooltip x={`${((hover + 0.5) / days.length) * 100}%`}>
            <b>{new Date(days[hover].day).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}</b>
            {keys.map(k => <div key={k}>{SERIES_LABEL[k]}: {days[hover][k]}</div>)}
          </Tooltip>
        )}
      </div>
      <div style={{ display: "flex", justifyContent: "space-between", fontSize: 10, color: "var(--text-muted)", marginTop: 6 }}>
        <span>{new Date(days[0].day).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}</span>
        <span>Today</span>
      </div>
    </div>
  );
}

// Match rating distribution, 1–10
function Distribution({ data }: { data: { rating: number; count: number }[] }) {
  const [hover, setHover] = useState<number | null>(null);
  const max = Math.max(1, ...data.map(d => d.count));
  const total = data.reduce((s, d) => s + d.count, 0);
  return (
    <div>
      <div style={{ position: "relative", height: 120, display: "flex", alignItems: "flex-end", gap: 4, borderBottom: "1px solid var(--border)" }}>
        {data.map((d, i) => (
          <div key={d.rating} onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)} style={{ flex: 1, height: "100%", display: "flex", alignItems: "flex-end" }}>
            <div style={{ width: "100%", height: d.count ? `${(d.count / max) * 112}px` : 2, background: d.count ? SERIES.reviews : "var(--border)", borderRadius: "4px 4px 0 0", opacity: hover === null || hover === i ? 1 : 0.55 }} />
          </div>
        ))}
        {hover !== null && (
          <Tooltip x={`${((hover + 0.5) / data.length) * 100}%`}>
            Rated {data[hover].rating}/10: <b>{data[hover].count}</b> fan{data[hover].count !== 1 ? "s" : ""}{total ? ` (${Math.round((data[hover].count / total) * 100)}%)` : ""}
          </Tooltip>
        )}
      </div>
      <div style={{ display: "flex", gap: 4, marginTop: 6 }}>
        {data.map(d => <span key={d.rating} style={{ flex: 1, textAlign: "center", fontSize: 10, color: "var(--text-muted)" }}>{d.rating}</span>)}
      </div>
    </div>
  );
}

// How the crowd's mood moved, one point per hour of reviews
function MoodLine({ points }: { points: { at: string; score: number; comments: number }[] }) {
  const [hover, setHover] = useState<number | null>(null);
  if (points.length < 2) return <div style={{ fontSize: 13, color: "var(--text-muted)" }}>Needs reviews from at least two different hours to draw a trend.</div>;
  const W = 600, H = 140, P = 10;
  const x = (i: number) => P + (i / (points.length - 1)) * (W - 2 * P);
  const y = (s: number) => H / 2 - s * (H / 2 - P);
  const path = points.map((p, i) => `${i ? "L" : "M"} ${x(i)} ${y(p.score)}`).join(" ");
  return (
    <div style={{ position: "relative" }}>
      <svg viewBox={`0 0 ${W} ${H}`} style={{ width: "100%", height: 140, display: "block" }} onMouseLeave={() => setHover(null)}>
        <line x1={P} x2={W - P} y1={H / 2} y2={H / 2} stroke="rgb(var(--fg) / 0.15)" strokeDasharray="3 4" />
        <text x={P} y={14} fontSize="10" fill="rgb(var(--fg) / 0.4)">Positive</text>
        <text x={P} y={H - 4} fontSize="10" fill="rgb(var(--fg) / 0.4)">Negative</text>
        <path d={path} fill="none" stroke={SERIES.playerRatings} strokeWidth="2" strokeLinejoin="round" />
        {hover !== null && <line x1={x(hover)} x2={x(hover)} y1={P} y2={H - P} stroke="rgb(var(--fg) / 0.25)" />}
        {points.map((p, i) => (
          <g key={p.at}>
            <circle cx={x(i)} cy={y(p.score)} r={hover === i ? 5 : 4} fill={SERIES.playerRatings} stroke="var(--bg-card)" strokeWidth="2" />
            <rect x={x(i) - (W / points.length) / 2} y={0} width={W / points.length} height={H} fill="transparent" onMouseEnter={() => setHover(i)} />
          </g>
        ))}
      </svg>
      {hover !== null && (
        <Tooltip x={`${(x(hover) / W) * 100}%`}>
          <b>{new Date(points[hover].at).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric" })}</b>
          <div>Mood {points[hover].score > 0 ? "+" : ""}{points[hover].score.toFixed(2)} · {points[hover].comments} comment{points[hover].comments !== 1 ? "s" : ""}</div>
        </Tooltip>
      )}
    </div>
  );
}

function FanMeterSplit({ meter, team1, team2 }: { meter: { team1: number; tourist: number; team2: number; total: number }; team1: string; team2: string }) {
  if (!meter.total) return <div style={{ fontSize: 13, color: "var(--text-muted)" }}>No Fan Meter votes yet.</div>;
  const pct = (n: number) => Math.round((n / meter.total) * 100);
  const parts = [[team1, meter.team1, SERIES.reviews], ["Neutral", meter.tourist, "rgb(var(--fg) / 0.25)"], [team2, meter.team2, SERIES.playerRatings]] as const;
  return (
    <div>
      <div style={{ display: "flex", height: 14, borderRadius: 7, overflow: "hidden", gap: 2 }}>
        {parts.map(([l, n, c]) => n > 0 && <div key={l} title={`${l}: ${n} (${pct(n)}%)`} style={{ width: `${pct(n)}%`, background: c }} />)}
      </div>
      <div style={{ display: "flex", justifyContent: "space-between", marginTop: 10, gap: 8 }}>
        {parts.map(([l, n, c]) => (
          <div key={l} style={{ fontSize: 12, color: "var(--text-muted)" }}>
            <span style={{ display: "inline-block", width: 8, height: 8, borderRadius: 2, background: c, marginRight: 6 }} />
            {l} <b style={{ color: "var(--text-primary)" }}>{pct(n)}%</b>
          </div>
        ))}
      </div>
      <div style={{ fontSize: 11, color: "var(--text-muted)", marginTop: 6 }}>{meter.total} vote{meter.total !== 1 ? "s" : ""}</div>
    </div>
  );
}

function PartnerCta() {
  return (
    <div style={{ ...card, background: "color-mix(in srgb, var(--accent) 10%, var(--bg-card))", border: "1px solid color-mix(in srgb, var(--accent) 35%, transparent)" }}>
      <div style={{ fontSize: 16, fontWeight: 900, color: "var(--text-primary)", marginBottom: 4 }}>For teams, broadcasters and media</div>
      <div style={{ fontSize: 13, color: "var(--text-muted)", lineHeight: 1.55, marginBottom: 12 }}>
        Get this data by API or as a weekly CSV report: per-match fan ratings, AI sentiment (including Hinglish), player ratings and team support.
      </div>
      <a href={`mailto:${PARTNER_EMAIL}?subject=Fan%20Pulse%20API%20access`} style={{ display: "inline-block", padding: "10px 18px", borderRadius: 100, background: "var(--accent)", color: "var(--on-accent)", fontSize: 12, fontWeight: 800, textDecoration: "none" }}>Request API access →</a>
    </div>
  );
}

// ── Page ──────────────────────────────────────────────────────
export default function Insights() {
  const { matchId } = useParams();
  const navigate = useNavigate();
  const [data, setData] = useState<any>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    setData(null); setError(false);
    fetch(`${API}/api/insights/${matchId ? `match/${matchId}` : "overview"}`)
      .then(r => r.json()).then(d => d.success ? setData(d) : setError(true)).catch(() => setError(true));
  }, [matchId]);

  return (
    <div style={{ minHeight: "100vh", background: "var(--page-bg)", color: "var(--text-primary)", fontFamily: "var(--font-main)", padding: "20px 16px 64px" }}>
      <div style={{ maxWidth: 960, margin: "0 auto" }}>
        <button onClick={() => matchId ? navigate("/insights") : navigate(-1)} style={{ background: "none", border: "none", color: "var(--text-muted)", fontSize: 14, fontWeight: 700, cursor: "pointer", padding: 0, marginBottom: 18 }}>
          ← {matchId ? "All of Fan Pulse" : "Back"}
        </button>
        <div style={{ fontSize: 11, fontWeight: 800, color: "var(--accent)", letterSpacing: "0.2em", textTransform: "uppercase" }}>Sledgd · Fan Pulse</div>

        {error && <div style={{ ...card, marginTop: 20, color: "var(--text-muted)" }}>Couldn't load Fan Pulse. Check your connection and try again.</div>}
        {!data && !error && <div style={{ marginTop: 40, textAlign: "center", color: "var(--text-muted)", fontSize: 13 }}>Loading fan data…</div>}
        {data && (matchId ? <MatchPulse d={data} /> : <OverviewPulse d={data} />)}

        <p style={{ fontSize: 11, color: "var(--text-muted)", marginTop: 28, lineHeight: 1.6 }}>
          All figures are aggregated and anonymous. Built from reviews, player ratings and Fan Meter votes on Sledgd. Updated live.
        </p>
      </div>
    </div>
  );
}

function OverviewPulse({ d }: { d: any }) {
  const t = d.totals;
  return (
    <>
      <h1 style={{ fontFamily: "var(--font-display)", fontSize: "clamp(30px, 6vw, 44px)", letterSpacing: "-0.02em", margin: "6px 0 4px" }}>What cricket fans really think</h1>
      <p style={{ fontSize: 14, color: "var(--text-muted)", margin: "0 0 22px" }}>Live fan ratings, sentiment and support from the Sledgd community.</p>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(130px, 1fr))", gap: 10, marginBottom: 12 }}>
        <Kpi label="Registered fans" value={t.registeredFans} />
        <Kpi label="Active fans" value={t.activeFans} hint={`${t.returningRate}% came back on another day`} />
        <Kpi label="Reviews" value={t.reviews} hint={`${t.reviewsInWindow} in the last ${d.windowDays} days`} />
        <Kpi label="Player ratings" value={t.playerRatings} />
        <Kpi label="Fan votes" value={t.fanVotes} />
        <Kpi label="Matches covered" value={t.matchesCovered} />
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(300px, 100%), 1fr))", gap: 12, marginBottom: 12 }}>
        <div style={card}><div style={h3}>Fan activity · last {d.windowDays} days</div><ActivityChart days={d.activity} /></div>
        <MoodCard mood={d.mood} />
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(300px, 100%), 1fr))", gap: 12, marginBottom: 12 }}>
        <div style={card}><div style={h3}>Top rated players by fans</div><PlayerTable rows={d.topPlayers} /></div>
        <div style={card}>
          <div style={h3}>Most discussed matches</div>
          {!d.topMatches.length && <div style={{ fontSize: 13, color: "var(--text-muted)" }}>No reviews yet.</div>}
          {d.topMatches.map((m: any, i: number) => (
            <a key={m.matchId} href={`/insights/${m.matchId}`} style={{ display: "flex", alignItems: "center", gap: 12, padding: "10px 0", borderTop: i ? "1px solid var(--border)" : "none", textDecoration: "none", color: "inherit" }}>
              <span style={{ fontSize: 20 }}>{m.mood?.emoji || "🏏"}</span>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: 13, fontWeight: 800, color: "var(--text-primary)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{m.name}</div>
                <div style={{ fontSize: 11, color: "var(--text-muted)" }}>{m.reviews} review{m.reviews !== 1 ? "s" : ""}{m.mood ? ` · ${m.mood.label}` : ""}</div>
              </div>
              <RatingPill value={m.avgRating} />
            </a>
          ))}
        </div>
      </div>

      <PartnerCta />
    </>
  );
}

function MatchPulse({ d }: { d: any }) {
  const m = d.match;
  const empty = !d.reviews.count && !d.fanMeter.total && !d.playerRatings.length;
  const teams = [...new Set<string>(d.playerRatings.map((p: PlayerRow) => p.team))];
  return (
    <>
      <h1 style={{ fontFamily: "var(--font-display)", fontSize: "clamp(26px, 5vw, 38px)", letterSpacing: "-0.02em", margin: "6px 0 4px" }}>{m.team1 && m.team2 ? `${m.team1} vs ${m.team2}` : m.name || "Match"}</h1>
      <p style={{ fontSize: 13, color: "var(--text-muted)", margin: "0 0 20px" }}>{[m.series, m.date, m.status].filter(Boolean).join(" · ")}</p>

      {empty ? (
        <div style={{ ...card, textAlign: "center", padding: "36px 20px" }}>
          <div style={{ fontSize: 30, marginBottom: 8 }}>📊</div>
          <div style={{ fontSize: 15, fontWeight: 800, marginBottom: 6 }}>No fan data for this match yet</div>
          <div style={{ fontSize: 13, color: "var(--text-muted)", marginBottom: 16 }}>Ratings, reviews and Fan Meter votes will show up here as fans add them.</div>
          <a href={`/rate/${m.matchId}`} style={{ display: "inline-block", padding: "10px 18px", borderRadius: 100, background: "var(--accent)", color: "var(--on-accent)", fontSize: 12, fontWeight: 800, textDecoration: "none" }}>Be the first to rate it →</a>
        </div>
      ) : (
        <>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(130px, 1fr))", gap: 10, marginBottom: 12 }}>
            <Kpi label="Fan match rating" value={d.reviews.avgRating ?? "–"} hint={d.reviews.avgRating ? "out of 10" : "no ratings yet"} />
            <Kpi label="Reviews" value={d.reviews.count} />
            <Kpi label="Fan votes" value={d.fanMeter.total} />
            <Kpi label="Players rated" value={d.playerRatings.length} />
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(300px, 100%), 1fr))", gap: 12, marginBottom: 12 }}>
            <div style={card}><div style={h3}>How fans rated the match</div><Distribution data={d.reviews.distribution} /></div>
            <MoodCard mood={d.mood} />
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(300px, 100%), 1fr))", gap: 12, marginBottom: 12 }}>
            <div style={card}><div style={h3}>Who fans backed</div><FanMeterSplit meter={d.fanMeter} team1={m.team1Code || m.team1 || "Team 1"} team2={m.team2Code || m.team2 || "Team 2"} /></div>
            <div style={card}><div style={h3}>Mood over time</div><MoodLine points={d.moodTimeline} /></div>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(300px, 100%), 1fr))", gap: 12, marginBottom: 12 }}>
            {(teams.length ? teams : [""]).map(team => (
              <div key={team} style={card}>
                <div style={h3}>Player ratings{team ? ` · ${team}` : ""}</div>
                <PlayerTable rows={d.playerRatings.filter((p: PlayerRow) => p.team === team)} showTeam={false} />
              </div>
            ))}
          </div>

          {d.topReviews.length > 0 && (
            <div style={{ ...card, marginBottom: 12 }}>
              <div style={h3}>Most liked fan reviews</div>
              {d.topReviews.map((r: any, i: number) => (
                <div key={i} style={{ padding: "10px 0", borderTop: i ? "1px solid var(--border)" : "none" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 4 }}>
                    <span style={{ fontSize: 12, fontWeight: 800 }}>@{r.username}</span>
                    <RatingPill value={r.rating} />
                    <span style={{ fontSize: 11, color: "var(--text-muted)", marginLeft: "auto" }}>👍 {r.likes}</span>
                  </div>
                  <div style={{ fontSize: 13, color: "rgb(var(--fg) / 0.8)", lineHeight: 1.5 }}>{r.comment}</div>
                </div>
              ))}
            </div>
          )}
        </>
      )}
      <div style={{ marginTop: 12 }}><PartnerCta /></div>
    </>
  );
}
