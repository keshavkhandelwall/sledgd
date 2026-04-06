import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { BottomNav } from "../components/Navigation";
import { TeamBadge } from "../components/cricket";

interface Match {
  id: string;
  team1: string;
  team2: string;
  team1_full?: string;
  team2_full?: string;
  venue: string;
  date: string;
  is_live?: boolean;
  team1_score?: string;
  team2_score?: string;
  status?: string;
  series?: string;
  matchType?: string;
}

// ── Fallbacks ────────────────────────────────────────────────
const UPCOMING_FALLBACK: Match[] = [
  { id: "up1", team1: "IND", team2: "PAK", team1_full: "India", team2_full: "Pakistan", venue: "Nassau County", date: "Jun 15, 2026", status: "Jun 15 · 7:30 PM IST", series: "ICC T20 World Cup 2026" },
  { id: "up2", team1: "AUS", team2: "ENG", team1_full: "Australia", team2_full: "England", venue: "Kensington Oval", date: "Jun 18, 2026", status: "Jun 18 · 7:30 PM IST", series: "ICC T20 World Cup 2026" },
  { id: "up3", team1: "SA", team2: "NZ", team1_full: "South Africa", team2_full: "New Zealand", venue: "Wankhede", date: "Jun 19, 2026", status: "Jun 19 · 11:30 PM IST", series: "ICC T20 World Cup 2026" },
];

const PAST_FALLBACK: Match[] = [
  { id: "p1", team1: "IND", team2: "PAK", team1_full: "India", team2_full: "Pakistan", venue: "Nassau County", date: "Sun Feb 16 2026", team1_score: "175/7 (20 ov)", team2_score: "114/10 (18 ov)", status: "India won by 61 runs", series: "ICC T20 World Cup 2026" },
  { id: "p2", team1: "AFG", team2: "UGA", team1_full: "Afghanistan", team2_full: "Uganda", venue: "Arun Jaitley", date: "Mon Feb 17 2026", team1_score: "160/9 (20 ov)", team2_score: "162/5 (20 ov)", status: "Afghanistan won by 5 wkts", series: "ICC T20 World Cup 2026" },
  { id: "p3", team1: "ENG", team2: "SCO", team1_full: "England", team2_full: "Scotland", venue: "Kensington Oval", date: "Mon Feb 17 2026", team1_score: "202/7 (20 ov)", team2_score: "178/10 (20 ov)", status: "England won by 24 runs", series: "ICC T20 World Cup 2026" },
  { id: "p4", team1: "AUS", team2: "SL", team1_full: "Australia", team2_full: "Sri Lanka", venue: "Daren Sammy", date: "Tue Feb 18 2026", team1_score: "181/10 (20 ov)", team2_score: "184/2 (18 ov)", status: "Sri Lanka won by 8 wkts", series: "ICC T20 World Cup 2026" },
  { id: "p5", team1: "SA", team2: "NZ", team1_full: "South Africa", team2_full: "New Zealand", venue: "Wankhede", date: "Tue Feb 18 2026", team1_score: "178/5 (20 ov)", team2_score: "161/8 (20 ov)", status: "South Africa won by 17 runs", series: "ICC T20 World Cup 2026" },
  { id: "p6", team1: "WI", team2: "AFG", team1_full: "West Indies", team2_full: "Afghanistan", venue: "Brian Lara", date: "Wed Feb 19 2026", team1_score: "165/7 (20 ov)", team2_score: "158/10 (19.4 ov)", status: "West Indies won by 7 runs", series: "ICC T20 World Cup 2026" },
];

// Ratings per match
const MATCH_RATINGS: Record<string, { rating: number; count: number }> = {
  p1: { rating: 8.4, count: 2100 }, p2: { rating: 5.2, count: 371 },
  p3: { rating: 6.8, count: 892 }, p4: { rating: 7.1, count: 543 },
  p5: { rating: 6.2, count: 373 }, p6: { rating: 5.9, count: 214 },
  up1: { rating: 0, count: 0 }, up2: { rating: 0, count: 0 }, up3: { rating: 0, count: 0 },
};

const HIGHLIGHTS = [
  { name: "V. Kohli", team: "IND", role: "Batsman", stat: "82 runs", detail: "off 54 balls · SR 151.8" },
  { name: "J. Bumrah", team: "IND", role: "Bowler", stat: "4/18", detail: "4 overs · Econ 4.5" },
  { name: "S. Broad", team: "ENG", role: "Bowler", stat: "3/22", detail: "4 overs · Econ 5.5" },
];

const IPL_STANDINGS = [
  { rank: 1, team: "RCB", p: 2, w: 2, l: 0, nr: 0, nrr: "2.501", last5: ["W", "W"], pts: 4 },
  { rank: 2, team: "RR", p: 2, w: 2, l: 0, nr: 0, nrr: "2.233", last5: ["W", "W"], pts: 4 },
  { rank: 3, team: "DC", p: 2, w: 2, l: 0, nr: 0, nrr: "1.170", last5: ["W", "W"], pts: 4 },
  { rank: 4, team: "PBKS", p: 2, w: 2, l: 0, nr: 0, nrr: "0.637", last5: ["W", "W"], pts: 4 },
  { rank: 5, team: "SRH", p: 3, w: 1, l: 2, nr: 0, nrr: "0.275", last5: ["L", "W", "L"], pts: 2 },
  { rank: 6, team: "MI", p: 2, w: 1, l: 1, nr: 0, nrr: "-0.206", last5: ["W", "L"], pts: 2 },
  { rank: 7, team: "LSG", p: 2, w: 1, l: 1, nr: 0, nrr: "-0.542", last5: ["L", "W"], pts: 2 },
  { rank: 8, team: "GT", p: 2, w: 0, l: 2, nr: 0, nrr: "-0.424", last5: ["L", "L"], pts: 0 },
  { rank: 9, team: "KKR", p: 2, w: 0, l: 2, nr: 0, nrr: "-1.964", last5: ["L", "L"], pts: 0 },
  { rank: 10, team: "CSK", p: 3, w: 0, l: 3, nr: 0, nrr: "-2.517", last5: ["L", "L", "L"], pts: 0 },
];

// ── Helpers ──────────────────────────────────────────────────
function sortByDateDesc(matches: Match[]): Match[] {
  return [...matches].sort((a, b) => {
    const da = new Date(a.date).getTime();
    const db = new Date(b.date).getTime();
    if (isNaN(da) && isNaN(db)) return 0;
    if (isNaN(da)) return 1;
    if (isNaN(db)) return -1;
    return db - da;
  });
}

function classifyMatches(data: Match[]) {
  const liveKw = ["batting", "bowling", "innings", "chasing", "in progress", "requires", "need"];
  const pastKw = ["won by", "win by", "tied", "no result", "draw", "abandoned", "washed out", "match tied", "innings win"];
  const upcomingKw = ["upcoming", "scheduled", "yet to begin", "match starts", "starts at"];
  const status = (m: Match) => (m.status || "").toLowerCase();
  const isLive = (m: Match) => m.is_live === true || liveKw.some(k => status(m).includes(k));
  const isPast = (m: Match) =>
    !isLive(m) && (
      pastKw.some(k => status(m).includes(k)) ||
      (!!m.team1_score && m.team1_score !== "---" && m.team1_score !== "Yet to bat" &&
        !!m.team2_score && m.team2_score !== "---" && m.team2_score !== "Yet to bat") ||
      (!!m.date && new Date(m.date).getTime() < Date.now() && !upcomingKw.some(k => status(m).includes(k)))
    );
  const isUpcoming = (m: Match) =>
    !isLive(m) && !isPast(m) &&
    (upcomingKw.some(k => status(m).includes(k)) ||
      (!!m.date && new Date(m.date).getTime() > Date.now() && !pastKw.some(k => status(m).includes(k))));
  return {
    live: data.filter(isLive),
    upcoming: data.filter(isUpcoming),
    past: sortByDateDesc(data.filter(isPast)),
  };
}

function groupByDate(matches: Match[]): Record<string, Match[]> {
  const groups: Record<string, Match[]> = {};
  for (const m of matches) {
    const d = new Date(m.date);
    const key = isNaN(d.getTime()) ? m.date : d.toDateString();
    if (!groups[key]) groups[key] = [];
    groups[key].push(m);
  }
  return groups;
}

// Sorted oldest → newest so ‹ = earlier, › = later
function getSortedDates(groups: Record<string, Match[]>): string[] {
  return Object.keys(groups).sort((a, b) => {
    const da = new Date(a).getTime();
    const db = new Date(b).getTime();
    if (isNaN(da) && isNaN(db)) return 0;
    if (isNaN(da)) return 1;
    if (isNaN(db)) return -1;
    return da - db;
  });
}

// Find the key in dates[] closest to today
function findTodayKey(dates: string[]): string {
  const todayStr = new Date().toDateString();
  if (dates.includes(todayStr)) return todayStr;
  const now = Date.now();
  let best = dates[0];
  let bestDiff = Infinity;
  for (const d of dates) {
    const t = new Date(d).getTime();
    if (isNaN(t)) continue;
    const diff = Math.abs(now - t);
    if (diff < bestDiff) { bestDiff = diff; best = d; }
  }
  return best;
}

// Yesterday's key = the date just before todayKey in sorted list
function getYesterdayKey(sortedDates: string[], todayKey: string): string | null {
  const idx = sortedDates.indexOf(todayKey);
  return idx > 0 ? sortedDates[idx - 1] : null;
}

function formatDateLabel(raw: string): string {
  const d = new Date(raw);
  if (isNaN(d.getTime())) return raw;
  return d.toLocaleDateString("en-US", { weekday: "short", day: "numeric", month: "short", year: "numeric" });
}

function extractWinner(status: string): string {
  if (!status) return "";
  const lower = status.toLowerCase();
  if (lower.includes("won by") || lower.includes("win by")) return status;
  if (lower.includes("tied")) return "Match Tied";
  if (lower.includes("no result")) return "No Result";
  return status;
}

// ── NavBar ────────────────────────────────────────────────────
function NavBar() {
  const navigate = useNavigate();
  const iconBtn: React.CSSProperties = {
    width: "34px", height: "34px", borderRadius: "10px",
    background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.06)",
    color: "rgba(255,255,255,0.4)", display: "flex", alignItems: "center",
    justifyContent: "center", cursor: "pointer", flexShrink: 0,
  };
  return (
    <nav style={{
      position: "sticky", top: 0, zIndex: 100,
      display: "flex", alignItems: "center", justifyContent: "space-between",
      padding: "0 24px", height: "56px",
      background: "rgba(14,14,26,0.95)", backdropFilter: "blur(20px)",
      borderBottom: "1px solid rgba(255,255,255,0.05)"
    }}>
      <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
        <span onClick={() => navigate("/")} style={{
          fontFamily: "var(--font-display)", fontSize: "22px",
          color: "var(--accent)", letterSpacing: "0.08em", cursor: "pointer",
          textShadow: "0 0 24px var(--accent-glow)"
        }}>SLEDGD</span>
        <span style={{
          fontSize: "8px", fontWeight: 800, letterSpacing: "0.2em", color: "var(--accent)",
          background: "var(--accent-dim)", border: "1px solid var(--accent-border)",
          padding: "2px 7px", borderRadius: "100px"
        }}>BETA</span>
      </div>
      <span style={{ fontSize: "9px", fontWeight: 800, letterSpacing: "0.25em", color: "rgba(255,255,255,0.15)", textTransform: "uppercase" }}>
        T20 WC 2026
      </span>
      <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
        <button style={iconBtn}>
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><circle cx="11" cy="11" r="7" /><path d="M21 21l-4.35-4.35" /></svg>
        </button>
        <button style={iconBtn}>
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" /><path d="M13.73 21a2 2 0 0 1-3.46 0" /></svg>
        </button>
        <button onClick={() => navigate("/profile")} style={{
          width: "34px", height: "34px", borderRadius: "50%",
          background: "var(--accent)",
          border: "none", color: "#fff", fontWeight: 800, fontSize: "13px",
          cursor: "pointer", boxShadow: "var(--shadow-accent)"
        }}>U</button>
      </div>
    </nav>
  );
}

// ── Date Navigator ────────────────────────────────────────────
function DateNav({ dates, selected, onChange }: {
  dates: string[]; selected: string; onChange: (d: string) => void;
}) {
  const idx = dates.indexOf(selected);
  const canPrev = idx > 0;
  const canNext = idx < dates.length - 1;
  const navBtn = (enabled: boolean): React.CSSProperties => ({
    width: "38px", height: "38px", borderRadius: "12px",
    background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.07)",
    color: enabled ? "rgba(255,255,255,0.6)" : "rgba(255,255,255,0.15)",
    display: "flex", alignItems: "center", justifyContent: "center",
    cursor: enabled ? "pointer" : "default", flexShrink: 0, transition: "all 0.15s",
  });
  return (
    <div style={{ display: "flex", alignItems: "center", gap: "10px", margin: "20px 24px 0" }}>
      <button style={navBtn(canPrev)} onClick={() => canPrev && onChange(dates[idx - 1])}>
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><path d="M15 18l-6-6 6-6" /></svg>
      </button>
      <div style={{
        flex: 1,
        background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.08)",
        borderRadius: "14px", padding: "11px 18px",
        display: "flex", alignItems: "center", justifyContent: "center", gap: "9px",
      }}>
        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="rgba(255,255,255,0.35)" strokeWidth="2" strokeLinecap="round">
          <rect x="3" y="4" width="18" height="18" rx="2" /><line x1="16" y1="2" x2="16" y2="6" /><line x1="8" y1="2" x2="8" y2="6" /><line x1="3" y1="10" x2="21" y2="10" />
        </svg>
        <span style={{ fontSize: "13px", fontWeight: 800, color: "#fff", letterSpacing: "0.03em" }}>
          {formatDateLabel(selected)}
        </span>
      </div>
      <button style={navBtn(canNext)} onClick={() => canNext && onChange(dates[idx + 1])}>
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><path d="M9 18l6-6-6-6" /></svg>
      </button>
    </div>
  );
}

// ── Rating Badge ──────────────────────────────────────────────
function RatingBadge({ rating, count }: { rating: number; count: number }) {
  const color = rating >= 8 ? "#4ade80" : rating >= 6 ? "var(--accent)" : rating >= 4 ? "#facc15" : "rgba(255,255,255,0.3)";
  if (rating === 0) return (
    <div style={{ textAlign: "center", minWidth: "52px" }}>
      <div style={{ fontSize: "9px", color: "rgba(255,255,255,0.18)", fontWeight: 700 }}>—</div>
    </div>
  );
  return (
    <div style={{ textAlign: "center", minWidth: "52px" }}>
      <div style={{ fontSize: "26px", fontWeight: 900, color, lineHeight: 1, fontFamily: "var(--font-display)", letterSpacing: "0.02em" }}>
        {rating.toFixed(1)}
      </div>
      <div style={{ fontSize: "8px", color: "rgba(255,255,255,0.22)", fontWeight: 700, marginTop: "2px" }}>
        {count >= 1000 ? `${(count / 1000).toFixed(1)}k` : count} ratings
      </div>
    </div>
  );
}

// ── Match Card ────────────────────────────────────────────────
function MatchCard({ match, onClick }: { match: Match; onClick: () => void }) {
  const [hov, setHov] = useState(false);
  const isLiveMatch = match.is_live;
  const isPast = !!match.team1_score && !!match.team2_score;
  const ratingData = MATCH_RATINGS[match.id] || { rating: 0, count: 0 };
  const numComments = Math.floor(ratingData.count / 3.5) || 0; // Relative comment volume display
  const winner = isPast ? extractWinner(match.status || "") : "";

  const statusLower = (match.status || "").toLowerCase();
  const t1name = (match.team1_full || match.team1).toLowerCase();
  const t2name = (match.team2_full || match.team2).toLowerCase();
  const team1Won = statusLower.includes(t1name) && statusLower.includes("won");
  const team2Won = statusLower.includes(t2name) && statusLower.includes("won");

  const color = ratingData.rating >= 8 ? "#4ade80" : ratingData.rating >= 6 ? "var(--accent)" : ratingData.rating >= 4 ? "#facc15" : "rgba(255,255,255,0.3)";

  return (
    <div
      onClick={onClick}
      onMouseEnter={() => setHov(true)}
      onMouseLeave={() => setHov(false)}
      style={{
        background: "var(--bg-card-grad)",
        border: `1px solid ${hov ? "rgba(255,255,255,0.15)" : "var(--border)"}`,
        borderRadius: "var(--radius-lg)",
        padding: "16px",
        cursor: "pointer",
        transition: "all 0.2s ease-in-out",
        boxShadow: hov ? "0 8px 24px rgba(0,0,0,0.5)" : "0 4px 12px rgba(0,0,0,0.3)",
        minWidth: "260px",
        width: "260px",
        flexShrink: 0,
        display: "flex",
        flexDirection: "column",
        position: "relative",
      }}
    >
      {/* Live Badge Overlay */}
      {isLiveMatch && (
        <div style={{ position: "absolute", top: 12, right: 12, display: "flex", alignItems: "center", gap: "4px", background: "rgba(233,69,96,0.15)", padding: "2px 6px", borderRadius: "4px" }}>
          <span style={{ width: "4px", height: "4px", borderRadius: "50%", background: "var(--live)", boxShadow: "0 0 6px var(--live)", display: "inline-block" }} />
          <span style={{ fontSize: "8px", fontWeight: 800, letterSpacing: "0.2em", color: "var(--live)" }}>LIVE</span>
        </div>
      )}

      {/* Top Details Center Aligned */}
      <div style={{ textAlign: "center", marginBottom: "18px" }}>
        <div style={{ fontSize: "10px", color: "rgba(255,255,255,0.8)", fontWeight: 500, marginBottom: "3px", letterSpacing: "0.02em" }}>
          {match.series || "Cricket Match"}
        </div>
        <div style={{ fontSize: "8px", color: "rgba(255,255,255,0.4)", textTransform: "uppercase", letterSpacing: "0.06em" }}>
          {match.venue || match.date}
        </div>
      </div>

      {/* Center Logos */}
      <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: "28px", marginBottom: "22px" }}>
        <TeamBadge teamName={match.team1_full || match.team1} size={44} />
        <span style={{ fontSize: "11px", color: "rgba(255,255,255,0.5)", fontWeight: 700, letterSpacing: "0.05em" }}>VS</span>
        <TeamBadge teamName={match.team2_full || match.team2} size={44} />
      </div>

      {/* Team Names and Scores Column view */}
      <div style={{ display: "flex", flexDirection: "column", gap: "6px", marginBottom: "16px" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <span style={{ fontSize: "12px", color: team1Won ? "#fff" : "rgba(255,255,255,0.7)", fontWeight: 600 }}>{match.team1_full || match.team1}</span>
          <span style={{ fontSize: "13px", color: "#fff", fontWeight: 700, fontVariantNumeric: "tabular-nums" }}>{match.team1_score?.split(' ')[0] || "—"}</span>
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <span style={{ fontSize: "12px", color: team2Won ? "#fff" : "rgba(255,255,255,0.7)", fontWeight: 600 }}>{match.team2_full || match.team2}</span>
          <span style={{ fontSize: "13px", color: "#fff", fontWeight: 700, fontVariantNumeric: "tabular-nums" }}>{match.team2_score?.split(' ')[0] || "—"}</span>
        </div>

        {/* Match Status / Winner */}
        {match.status && (
          <div style={{ textAlign: "center", marginTop: "10px", fontSize: "9px", color: "var(--accent)", fontWeight: 800, textTransform: "uppercase", letterSpacing: "0.06em", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
            {isPast ? winner : match.status}
          </div>
        )}
      </div>

      {/* Footer Footer Footer */}
      <div style={{
        display: "flex", alignItems: "center", justifyContent: "space-between",
        borderTop: "1px solid rgba(255,255,255,0.06)", paddingTop: "14px", height: "46px"
      }}>
        {/* Users icon + count */}
        <div style={{ display: "flex", alignItems: "center", gap: "5px", color: "rgba(255,255,255,0.6)", fontSize: "10px", fontWeight: 600, width: "33%" }}>
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M23 21v-2a4 4 0 0 0-3-3.87" /><path d="M16 3.13a4 4 0 0 1 0 7.75" /></svg>
          {ratingData.count}
        </div>

        {/* Action Rating */}
        <div style={{
          fontFamily: "var(--font-display)", fontSize: "38px", color, lineHeight: 1, letterSpacing: "1px", alignSelf: "center", flexShrink: 0
        }}>
          {ratingData.rating > 0 ? ratingData.rating.toFixed(1) : "—"}
        </div>

        {/* Comment icon + count */}
        <div style={{ display: "flex", alignItems: "center", justifyContent: "flex-end", gap: "5px", color: "rgba(255,255,255,0.6)", fontSize: "10px", fontWeight: 600, width: "33%" }}>
          <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" /></svg>
          {numComments}
        </div>
      </div>
    </div>
  );
}

// ── Live Strip ────────────────────────────────────────────────
function LiveStrip({ matches, onCardClick }: { matches: Match[]; onCardClick: (m: Match) => void }) {
  if (matches.length === 0) return null;
  return (
    <div style={{ margin: "16px 24px 0" }}>
      <div style={{ display: "flex", alignItems: "center", gap: "7px", marginBottom: "10px" }}>
        <span style={{ width: "7px", height: "7px", borderRadius: "50%", background: "var(--live)", boxShadow: "0 0 8px var(--live)", display: "inline-block" }} />
        <span style={{ fontSize: "10px", fontWeight: 800, letterSpacing: "0.15em", color: "var(--live)", textTransform: "uppercase" }}>Live Now</span>
        <span style={{ fontSize: "9px", color: "var(--text-muted)", fontWeight: 700 }}>{matches.length} match{matches.length !== 1 ? "es" : ""}</span>
      </div>
      <div style={{ display: "flex", gap: "12px", overflowX: "auto", paddingBottom: "4px" }}>
        {matches.map(m => <MatchCard key={m.id} match={m} onClick={() => onCardClick(m)} />)}
      </div>
    </div>
  );
}

// ── Leagues & Teams Section ───────────────────────────────────
function LeaguesSection({ allMatches, onCardClick }: { allMatches: Match[]; onCardClick: (m: Match) => void }) {
  const navigate = useNavigate();
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState<{ players: any[]; matches: any[] }>({ players: [], matches: [] });
  const [isSearching, setIsSearching] = useState(false);

  useEffect(() => {
    const q = search.trim();
    if (q.length < 2) {
      setResults({ players: [], matches: [] });
      setIsSearching(false);
      return;
    }

    const timer = setTimeout(() => {
      setLoading(true);
      setIsSearching(true);
      fetch(`http://localhost:4000/api/search/global?q=${encodeURIComponent(q)}`)
        .then(r => r.json())
        .then(data => {
          if (data.success) {
            setResults({ players: data.players || [], matches: data.matches || [] });
          }
        })
        .finally(() => setLoading(false));
    }, 400);

    return () => clearTimeout(timer);
  }, [search]);

  const liveMatches = allMatches.filter(m => m.is_live);
  const finishedMatches = allMatches.filter(m => !!m.team1_score && !!m.team2_score && !m.is_live);
  const upcomingMatches = allMatches.filter(m => !m.team1_score && !m.team2_score && !m.is_live);

  return (
    <div style={{ margin: "32px 24px 0", display: "flex", flexDirection: "column", gap: "16px", position: "relative" }}>
      {/* Metrics Row (Static for the whole series) */}
      <div style={{ display: "flex", background: "rgba(255,255,255,0.03)", borderRadius: "14px", border: "1px solid rgba(255,255,255,0.06)", overflow: "hidden" }}>
        <div style={{ flex: 1, padding: "12px", textAlign: "center", background: "rgba(255,255,255,0.05)", borderRight: "1px solid rgba(255,255,255,0.04)" }}>
          <div style={{ fontSize: "14px", fontWeight: 800, color: "#fff" }}>{allMatches.length}</div>
          <div style={{ fontSize: "10px", fontWeight: 600, color: "rgba(255,255,255,0.5)" }}>Matches</div>
        </div>
        <div style={{ flex: 1, padding: "12px", textAlign: "center", borderRight: "1px solid rgba(255,255,255,0.04)" }}>
           <span style={{ fontSize: "14px", fontWeight: 800, color: liveMatches.length > 0 ? "var(--live)" : "rgba(255,255,255,0.4)" }}>{liveMatches.length}</span>
           <div style={{ fontSize: "10px", fontWeight: 600, color: "var(--text-muted)" }}>Live</div>
        </div>
        <div style={{ flex: 1, padding: "12px", textAlign: "center", borderRight: "1px solid rgba(255,255,255,0.04)" }}>
          <div style={{ fontSize: "14px", fontWeight: 800, color: "rgba(255,255,255,0.8)" }}>{finishedMatches.length}</div>
          <div style={{ fontSize: "10px", fontWeight: 600, color: "var(--text-muted)" }}>Finished</div>
        </div>
        <div style={{ flex: 1, padding: "12px", textAlign: "center" }}>
          <div style={{ fontSize: "14px", fontWeight: 800, color: "rgba(255,255,255,0.8)" }}>{upcomingMatches.length}</div>
          <div style={{ fontSize: "10px", fontWeight: 600, color: "var(--text-muted)" }}>Upcoming</div>
        </div>
      </div>

      {/* Search Input Area */}
      <div style={{ position: "relative", zIndex: 50 }}>
        <div style={{ position: "absolute", left: "14px", top: "14px", color: search ? "var(--accent)" : "rgba(255,255,255,0.3)" }}>
          {loading ? (
            <div style={{ width: 16, height: 16, borderRadius: "50%", border: "2px solid rgba(255,255,255,0.1)", borderTopColor: "var(--accent)", animation: "spin 0.6s linear infinite" }} />
          ) : (
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><circle cx="11" cy="11" r="8" /><path d="m21 21-4.3-4.3" /></svg>
          )}
        </div>
        <input
          type="text"
          placeholder="Search matches or player history..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          style={{ 
            width: "100%", background: "rgba(255,255,255,0.03)", 
            border: `1px solid ${search ? "var(--accent-dim)" : "rgba(255,255,255,0.08)"}`, 
            borderRadius: "12px", padding: "14px 14px 14px 40px", fontSize: "13px", color: "#fff", 
            outline: "none", transition: "all 0.2s" 
          }}
        />
        
        {/* Results Backdrop & Overlay */}
        {isSearching && (
          <div style={{ 
            position: "absolute", top: "100%", left: 0, right: 0, marginTop: "8px",
            background: "#161625", borderRadius: "16px", border: "1px solid rgba(255,255,255,0.08)",
            boxShadow: "0 20px 40px rgba(0,0,0,0.5)", overflow: "hidden", zIndex: 100
          }}>
            <div style={{ padding: "12px 16px", background: "rgba(255,255,255,0.02)", borderBottom: "1px solid rgba(255,255,255,0.04)", display: "flex", justifyContent: "space-between" }}>
              <span style={{ fontSize: "10px", fontWeight: 800, color: "rgba(255,255,255,0.3)", textTransform: "uppercase", letterSpacing: "0.1em" }}>Search Results</span>
              <button onClick={() => setSearch("")} style={{ background: "none", border: "none", fontSize: "10px", color: "var(--accent)", fontWeight: 800, cursor: "pointer" }}>CLEAR</button>
            </div>

            <div style={{ maxHeight: "400px", overflowY: "auto" }}>
              {/* Players Section */}
              {results.players.length > 0 && (
                <div style={{ padding: "8px 0" }}>
                  <div style={{ padding: "4px 16px", fontSize: "9px", fontWeight: 800, color: "var(--accent)", textTransform: "uppercase" }}>Players</div>
                  {results.players.map(p => (
                    <div key={p.name} onClick={() => { setSearch(""); navigate(`/player/${encodeURIComponent(p.name)}`); }} 
                      style={{ padding: "12px 16px", display: "flex", alignItems: "center", gap: "12px", cursor: "pointer", transition: "0.2s" }}
                      onMouseEnter={e => e.currentTarget.style.background = "rgba(253,101,133,0.05)"} onMouseLeave={e => e.currentTarget.style.background = "transparent"}>
                      <div style={{ width: 32, height: 32, borderRadius: "50%", background: "rgba(255,255,255,0.05)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "12px" }}>👤</div>
                      <div>
                        <div style={{ fontSize: "13px", fontWeight: 700, color: "#fff" }}>{p.name}</div>
                        <div style={{ fontSize: "10px", color: "rgba(255,255,255,0.4)" }}>{p.teams?.join(", ")}</div>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Matches Section */}
              {results.matches.length > 0 && (
                <div style={{ padding: "8px 0", borderTop: results.players.length ? "1px solid rgba(255,255,255,0.04)" : "none" }}>
                  <div style={{ padding: "4px 16px", fontSize: "9px", fontWeight: 800, color: "var(--accent)", textTransform: "uppercase" }}>Matches</div>
                  {results.matches.map(m => (
                    <div key={m.id} onClick={() => { 
                      setSearch(""); 
                      if (m.type === "live") {
                        navigate(`/rate/${m.id}`);
                      } else {
                        // For historical matches, we'll navigate to Player Profile or just inform the user
                        // Since there's no scorecard page yet, we lead to the MatchDetail but we'll need to update it
                        navigate(`/rate/${m.id}`);
                      }
                    }}
                      style={{ padding: "12px 16px", display: "flex", alignItems: "center", gap: "12px", cursor: "pointer", transition: "0.2s" }}
                      onMouseEnter={e => e.currentTarget.style.background = "rgba(253,101,133,0.05)"} onMouseLeave={e => e.currentTarget.style.background = "transparent"}>
                      <div style={{ width: 32, height: 32, borderRadius: "8px", background: "rgba(255,255,255,0.05)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "12px" }}>
                        {m.type === "live" ? "🔴" : "🏏"}
                      </div>
                      <div>
                        <div style={{ fontSize: "13px", fontWeight: 700, color: "#fff" }}>{m.name || `${m.team1} vs ${m.team2}`}</div>
                        <div style={{ fontSize: "10px", color: m.type === "live" ? "var(--accent)" : "rgba(255,255,255,0.4)" }}>
                          {m.type === "live" ? (m.series || "Live Match") : `IPL ${m.season || ""} Match`}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {results.players.length === 0 && results.matches.length === 0 && !loading && (
                <div style={{ padding: "32px", textAlign: "center", color: "rgba(255,255,255,0.3)", fontSize: "12px" }}>
                  No results found for "{search}"
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      <style>{`
        @keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
      `}</style>

      {/* Grid of All Matches (Initial state) */}
      <div style={{ display: "flex", flexWrap: "wrap", gap: "16px", marginTop: "12px", paddingBottom: "24px" }}>
        {allMatches.slice(0, 8).map(m => (
          <MatchCard key={m.id} match={m} onClick={() => onCardClick(m)} />
        ))}
      </div>
    </div>
  );
}

// ── MAIN PAGE ─────────────────────────────────────────────────
export default function Home() {
  const navigate = useNavigate();
  const [live, setLive] = useState<Match[]>([]);
  const [allMatches, setAllMatches] = useState<Match[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedDate, setSelectedDate] = useState<string>("");

  useEffect(() => {
    if (!localStorage.getItem("sledgd_onboarded")) {
      navigate("/onboarding");
      return;
    }
    fetch("http://localhost:4000/api/world-cup-matches")
      .then(r => r.json())
      .then(data => {
        if (!Array.isArray(data) || data.length === 0) {
          setAllMatches([...PAST_FALLBACK, ...UPCOMING_FALLBACK]);
          return;
        }
        const { live: l, upcoming, past } = classifyMatches(data);
        setLive(l);
        setAllMatches([
          ...past,
          ...(upcoming.length ? upcoming : UPCOMING_FALLBACK),
        ]);
      })
      .catch(() => {
        setAllMatches([...PAST_FALLBACK, ...UPCOMING_FALLBACK]);
      })
      .finally(() => setLoading(false));
  }, []);

  const grouped = groupByDate(allMatches);
  // Ascending sort: oldest → newest so ‹ goes back, › goes forward
  const dates = getSortedDates(grouped);

  // Default to today (or closest date) on first load
  useEffect(() => {
    if (dates.length > 0 && !selectedDate) {
      setSelectedDate(findTodayKey(dates));
    }
  }, [dates.length]);

  const matchesForDate = selectedDate ? (grouped[selectedDate] || []) : [];

  // Yesterday's matches for the highlights section
  const yesterdayKey = selectedDate ? getYesterdayKey(dates, selectedDate) : null;
  const yesterdayMatches = yesterdayKey ? (grouped[yesterdayKey] || []) : [];

  if (loading) {
    return (
      <div style={{ minHeight: "100vh", background: "var(--bg-base)", color: "#fff", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: "12px", fontFamily: "'DM Sans', sans-serif" }}>
        <div style={{ fontSize: "40px" }}>🏏</div>
        <p style={{ color: "rgba(255,255,255,0.4)", fontSize: "13px", margin: 0 }}>Loading matches…</p>
      </div>
    );
  }

  return (
    <div style={{ minHeight: "100vh", background: "var(--bg-base)", color: "#fff", fontFamily: "'DM Sans', sans-serif", paddingBottom: "88px" }}>
      <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Bebas+Neue&family=DM+Sans:wght@400;700;800&display=swap" />
      <NavBar />

      {/* Live strip */}
      <LiveStrip matches={live} onCardClick={m => navigate(`/rate/${m.id}`, { state: { match: m } })} />

      {/* Date navigator */}
      {dates.length > 0 && (
        <DateNav dates={dates} selected={selectedDate} onChange={setSelectedDate} />
      )}

      {/* Horizontal match cards */}
      <div style={{ margin: "14px 24px 0" }}>
        {matchesForDate.length > 0 ? (
          <div style={{ display: "flex", gap: "12px", overflowX: "auto", paddingBottom: "6px" }}>
            {matchesForDate.map(m => (
              <MatchCard
                key={m.id}
                match={m}
                onClick={() => navigate(`/rate/${m.id}`, { state: { match: m } })}
              />
            ))}
          </div>
        ) : (
          <div style={{
            background: "rgba(255,255,255,0.02)", border: "1px solid rgba(255,255,255,0.05)",
            borderRadius: "18px", padding: "32px", textAlign: "center",
            color: "rgba(255,255,255,0.2)", fontSize: "12px", fontWeight: 700,
          }}>
            🏏 No matches on this date
          </div>
        )}
      </div>

      {/* IPL Standings Section */}
      <div style={{ margin: "24px 24px 0", background: "#0F1014", borderRadius: "20px", padding: "20px", border: "1px solid rgba(255,255,255,0.05)" }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "20px" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
            <div style={{ width: 32, height: 32, borderRadius: "50%", background: "linear-gradient(45deg,#1c2d5e,#244ba0)", display: "flex", alignItems: "center", justifyContent: "center", boxShadow: "0 4px 12px rgba(36,75,160,0.3)" }}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="white"><path d="M12 2L1 21h22L12 2zm0 3.4L20.1 19H3.9L12 5.4zM11 10v4h2v-4h-2zm0 6v2h2v-2h-2z"/></svg> 
            </div>
            <div style={{ fontFamily: "var(--font-display)", fontSize: "22px", letterSpacing: "0.03em", color: "#fff" }}>Indian Premier League</div>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
             <div style={{ width: 36, height: 28, background: "rgba(255,255,255,0.05)", borderRadius: "8px", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer" }}>
               <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="rgba(255,255,255,0.5)" strokeWidth="2"><path d="M16 18l6-6-6-6M8 6l-6 6 6 6" /></svg>
             </div>
             <button style={{ background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.1)", borderRadius: "8px", padding: "6px 12px", color: "rgba(255,255,255,0.7)", fontSize: "9px", fontWeight: 900, textTransform: "uppercase", letterSpacing: "0.05em", cursor: "pointer" }}>VIEW FULL TABLE</button>
          </div>
        </div>

        <div style={{ overflowX: "auto" }}>
          <div style={{ 
            display: "grid", 
            gridTemplateColumns: "36px 1fr 28px 28px 28px 28px 58px 110px 40px", 
            padding: "8px 0", 
            borderBottom: "1px solid rgba(255,255,255,0.05)",
            marginBottom: "8px"
          }}>
            {["#", "Team", "P", "W", "L", "NR", "NRR", "Last 5", "PTS"].map(h => (
              <span key={h} style={{ 
                fontSize: "11px", fontWeight: 700, color: "rgba(255,255,255,0.4)", 
                textAlign: h === "Team" ? "left" : "center" 
              }}>{h}</span>
            ))}
          </div>
          
          <div style={{ display: "flex", flexDirection: "column" }}>
            {IPL_STANDINGS.map((t, i) => (
              <div key={t.team} style={{ 
                display: "grid", 
                gridTemplateColumns: "36px 1fr 28px 28px 28px 28px 58px 110px 40px", 
                padding: "13px 0",
                background: t.rank === 4 ? "rgba(99,102,241,0.1)" : t.rank === 9 ? "rgba(74,222,128,0.08)" : t.rank === 10 ? "rgba(239,68,68,0.08)" : "transparent",
                borderRadius: "8px",
                marginBottom: "4px"
              }}>
                <span style={{ fontSize: "14px", fontWeight: 900, color: "#fff", textAlign: "center" }}>{t.rank}</span>
                <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                  <TeamBadge teamName={t.team} size={24} />
                  <span style={{ fontSize: "13px", fontWeight: 800, color: "rgba(255,255,255,0.9)" }}>{t.team}</span>
                </div>
                {[t.p, t.w, t.l, t.nr].map((v, vi) => (
                  <span key={vi} style={{ fontSize: "13px", fontWeight: 600, color: "rgba(255,255,255,0.7)", textAlign: "center" }}>{v}</span>
                ))}
                <span style={{ fontSize: "13px", fontWeight: 700, color: "rgba(255,255,255,0.7)", textAlign: "center" }}>{t.nrr}</span>
                
                {/* Last 5 Dots */}
                <div style={{ display: "flex", gap: "4px", justifyContent: "center" }}>
                  {t.last5.map((res, ri) => (
                    <div key={ri} style={{ 
                      width: "18px", height: "18px", borderRadius: "4px", 
                      background: res === "W" ? "#50a373" : "#ca5d4c",
                      display: "flex", alignItems: "center", justifyContent: "center",
                      fontSize: "10px", fontWeight: 900, color: "rgba(255,255,255,0.9)"
                    }}>{res}</div>
                  ))}
                  {Array(5 - t.last5.length).fill(0).map((_, ri) => (
                    <div key={ri} style={{ width: "18px", height: "18px", borderRadius: "4px", background: "rgba(255,255,255,0.05)" }} />
                  ))}
                </div>

                <span style={{ fontSize: "14px", fontWeight: 900, color: "#fff", textAlign: "center" }}>{t.pts}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Leagues & Teams Search */}
      <LeaguesSection allMatches={allMatches} onCardClick={m => navigate(`/rate/${m.id}`, { state: { match: m } })} />

      <BottomNav active="home" />
    </div>
  );
}
