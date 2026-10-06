import { useState, useEffect } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { BottomNav } from "../components/Navigation";
import { TeamBadge } from "../components/cricket";

interface Match {
  id: string;
  name?: string;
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

type Tab = "international" | "ipl";

const API = "http://localhost:4000/api/match-centre";

// ── Helpers ───────────────────────────────────────────────────
const hasScore = (s?: string) => !!s && /\d/.test(s) && !/yet to bat/i.test(s);
const isFinished = (m: Match) => !m.is_live && (hasScore(m.team1_score) || /won|tied|no result|abandon|drawn/i.test(m.status || ""));
const time = (m: Match) => new Date(m.date).getTime() || 0;

// "Chennai Super Kings vs Delhi Capitals, 18th Match, Indian Premier League 2026" → order + label
const PLAYOFFS: Record<string, number> = { "qualifier 1": 71, "eliminator": 72, "qualifier 2": 73, "final": 74 };
function iplStage(m: Match): { order: number; label: string; playoff: boolean } {
  const part = (m.name || "").split(",")[1]?.trim() || "";
  const num = part.match(/^(\d+)/);
  if (num) return { order: +num[1], label: `Match ${num[1]}`, playoff: false };
  const key = part.toLowerCase();
  return { order: PLAYOFFS[key] ?? 999, label: part || "Match", playoff: key in PLAYOFFS };
}

function teamWon(m: Match, team: string) {
  const s = (m.status || "").toLowerCase();
  return s.includes("won") && s.startsWith(team.toLowerCase());
}

// ── Row card ──────────────────────────────────────────────────
function MatchRow({ match, tag, onClick }: { match: Match; tag?: string; onClick: () => void }) {
  const [hov, setHov] = useState(false);
  const t1 = match.team1_full || match.team1;
  const t2 = match.team2_full || match.team2;
  const score = (s?: string) => (hasScore(s) ? s!.replace(/\s*\(/, " (") : "—");

  return (
    <div
      onClick={onClick}
      onMouseEnter={() => setHov(true)}
      onMouseLeave={() => setHov(false)}
      style={{
        background: "var(--bg-card-grad)",
        border: `1px solid ${hov ? "rgba(255,255,255,0.15)" : "var(--border)"}`,
        borderRadius: "var(--radius-lg)", padding: "14px 16px", cursor: "pointer",
        transition: "all 0.2s ease-in-out",
        boxShadow: hov ? "0 8px 24px rgba(0,0,0,0.5)" : "0 4px 12px rgba(0,0,0,0.3)",
      }}
    >
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, marginBottom: 12 }}>
        <span style={{ fontSize: "9px", fontWeight: 800, letterSpacing: "0.1em", textTransform: "uppercase", color: "rgba(255,255,255,0.4)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
          {tag ? `${tag} · ` : ""}{match.date}{match.matchType ? ` · ${match.matchType}` : ""}
        </span>
        {match.is_live && (
          <span style={{ display: "flex", alignItems: "center", gap: 4, background: "rgba(233,69,96,0.15)", padding: "2px 6px", borderRadius: 4, flexShrink: 0 }}>
            <span style={{ width: 4, height: 4, borderRadius: "50%", background: "var(--live)", boxShadow: "0 0 6px var(--live)" }} />
            <span style={{ fontSize: "8px", fontWeight: 800, letterSpacing: "0.2em", color: "var(--live)" }}>LIVE</span>
          </span>
        )}
      </div>

      {[{ name: t1, s: match.team1_score }, { name: t2, s: match.team2_score }].map(({ name, s }) => (
        <div key={name} style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 8 }}>
          <TeamBadge teamName={name} size={26} />
          <span style={{ flex: 1, minWidth: 0, fontSize: "13px", fontWeight: 600, color: teamWon(match, name) ? "#fff" : "rgba(255,255,255,0.7)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{name}</span>
          <span style={{ fontSize: "13px", fontWeight: 700, color: "#fff", fontVariantNumeric: "tabular-nums", flexShrink: 0 }}>{score(s)}</span>
        </div>
      ))}

      {match.status && (
        <div style={{ marginTop: 6, fontSize: "10px", fontWeight: 800, letterSpacing: "0.04em", color: "var(--accent)", textTransform: "uppercase", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
          {match.status}
        </div>
      )}
      {match.venue && match.venue !== "TBA" && (
        <div style={{ marginTop: 4, fontSize: "10px", color: "rgba(255,255,255,0.35)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{match.venue}</div>
      )}
    </div>
  );
}

function SectionTitle({ children, count }: { children: React.ReactNode; count?: number }) {
  return (
    <div style={{ display: "flex", alignItems: "baseline", gap: 8, margin: "24px 0 10px" }}>
      <span style={{ fontSize: "10px", fontWeight: 800, letterSpacing: "0.15em", textTransform: "uppercase", color: "var(--accent)" }}>{children}</span>
      {count != null && <span style={{ fontSize: "9px", fontWeight: 700, color: "var(--text-muted)" }}>{count} match{count !== 1 ? "es" : ""}</span>}
    </div>
  );
}

const grid: React.CSSProperties = { display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(min(100%, 300px), 1fr))", gap: 12 };

function Empty({ text }: { text: string }) {
  return (
    <div style={{ background: "rgba(255,255,255,0.02)", border: "1px solid rgba(255,255,255,0.05)", borderRadius: 18, padding: 32, marginTop: 24, textAlign: "center", color: "rgba(255,255,255,0.3)", fontSize: 12, fontWeight: 700 }}>
      {text}
    </div>
  );
}

// ── International tab ─────────────────────────────────────────
function InternationalView({ matches, open }: { matches: Match[]; open: (m: Match) => void }) {
  if (matches.length === 0) return <Empty text="🏏 No international matches synced yet — check back after the next sync" />;

  const live = matches.filter(m => m.is_live);
  const results = matches.filter(m => !m.is_live && isFinished(m)).sort((a, b) => time(b) - time(a));
  const upcoming = matches.filter(m => !m.is_live && !isFinished(m)).sort((a, b) => time(a) - time(b));

  // CricAPI spells some series two ways ("ICC Mens …" / "ICC Men's …") — group on a normalised key
  const bySeries = (list: Match[]) => {
    const groups: Record<string, { title: string; list: Match[] }> = {};
    list.forEach(m => {
      const title = m.series || "Other";
      const key = title.toLowerCase().replace(/[^a-z0-9]/g, "");
      (groups[key] ||= { title, list: [] }).list.push(m);
    });
    return Object.values(groups).map(g => [g.title, g.list] as const);
  };

  return (
    <>
      {live.length > 0 && (<><SectionTitle count={live.length}>Live now</SectionTitle><div style={grid}>{live.map(m => <MatchRow key={m.id} match={m} tag={m.series} onClick={() => open(m)} />)}</div></>)}
      {upcoming.length > 0 && (<><SectionTitle count={upcoming.length}>Upcoming</SectionTitle><div style={grid}>{upcoming.map(m => <MatchRow key={m.id} match={m} tag={m.series} onClick={() => open(m)} />)}</div></>)}
      {results.length > 0 && bySeries(results).map(([series, list]) => (
        <div key={series}>
          <SectionTitle count={list.length}>{series}</SectionTitle>
          <div style={grid}>{list.map(m => <MatchRow key={m.id} match={m} onClick={() => open(m)} />)}</div>
        </div>
      ))}
    </>
  );
}

// ── IPL 2026 tab ──────────────────────────────────────────────
function IplSeasonView({ matches, open }: { matches: Match[]; open: (m: Match) => void }) {
  const [filter, setFilter] = useState<"all" | "playoffs">("all");
  if (matches.length === 0) return <Empty text="🏏 IPL 2026 season not imported yet — run node import_ipl_2026_season.js" />;

  const sorted = [...matches].map(m => ({ m, stage: iplStage(m) })).sort((a, b) => a.stage.order - b.stage.order);
  const final = sorted.find(x => x.stage.label.toLowerCase() === "final")?.m;
  const champion = final && /won/i.test(final.status || "") ? final.status!.split(/ won/i)[0] : null;
  const shown = filter === "playoffs" ? sorted.filter(x => x.stage.playoff) : sorted;

  const chip = (id: "all" | "playoffs", label: string) => (
    <button onClick={() => setFilter(id)} style={{
      background: filter === id ? "var(--accent-dim)" : "rgba(255,255,255,0.03)",
      border: `1px solid ${filter === id ? "var(--accent-border)" : "rgba(255,255,255,0.08)"}`,
      color: filter === id ? "var(--accent)" : "rgba(255,255,255,0.5)",
      borderRadius: 100, padding: "6px 14px", fontSize: 11, fontWeight: 800, cursor: "pointer",
    }}>{label}</button>
  );

  return (
    <>
      {champion && (
        <div onClick={() => open(final!)} style={{ marginTop: 20, padding: "18px 20px", borderRadius: "var(--radius-xl)", border: "2px solid var(--accent-border)", background: "var(--bg-card-grad)", display: "flex", alignItems: "center", gap: 14, cursor: "pointer" }}>
          <TeamBadge teamName={champion} size={44} />
          <div style={{ minWidth: 0 }}>
            <div style={{ fontSize: 9, fontWeight: 800, letterSpacing: "0.2em", color: "var(--accent)", textTransform: "uppercase" }}>IPL 2026 Champions</div>
            <div style={{ fontFamily: "var(--font-display)", fontSize: 24, letterSpacing: "0.04em", color: "#fff" }}>{champion}</div>
            <div style={{ fontSize: 11, color: "rgba(255,255,255,0.5)" }}>{final!.status} · {final!.team1} vs {final!.team2}</div>
          </div>
        </div>
      )}
      <div style={{ display: "flex", gap: 8, marginTop: 20 }}>
        {chip("all", `All ${matches.length}`)}
        {chip("playoffs", "Playoffs")}
      </div>
      <SectionTitle count={shown.length}>{filter === "playoffs" ? "Playoffs" : "Full season"}</SectionTitle>
      <div style={grid}>
        {shown.map(({ m, stage }) => <MatchRow key={m.id} match={m} tag={stage.label} onClick={() => open(m)} />)}
      </div>
    </>
  );
}

// ── MAIN PAGE ─────────────────────────────────────────────────
export default function MatchCentre() {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const tab: Tab = params.get("tab") === "ipl" ? "ipl" : "international";
  const [data, setData] = useState<Record<Tab, Match[] | null>>({ international: null, ipl: null });
  const [error, setError] = useState(false);

  useEffect(() => {
    if (data[tab]) return;
    setError(false);
    fetch(`${API}/${tab === "ipl" ? "ipl-2026" : "international"}`)
      .then(r => r.json())
      .then(d => setData(prev => ({ ...prev, [tab]: d.success ? d.matches : [] })))
      .catch(() => setError(true));
  }, [tab]);

  const open = (m: Match) => navigate(`/rate/${m.id}`, { state: { match: m } });
  const matches = data[tab];

  const tabBtn = (id: Tab, label: string) => (
    <button onClick={() => setParams({ tab: id }, { replace: true })} style={{
      flex: 1, padding: "10px 0", background: tab === id ? "rgba(255,255,255,0.06)" : "transparent",
      border: "none", borderRadius: 10, color: tab === id ? "#fff" : "rgba(255,255,255,0.4)",
      fontSize: 12, fontWeight: 800, letterSpacing: "0.05em", cursor: "pointer",
    }}>{label}</button>
  );

  return (
    <div style={{ minHeight: "100vh", background: "var(--bg-base)", color: "#fff", fontFamily: "'DM Sans', sans-serif", paddingBottom: 88 }}>
      <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Bebas+Neue&family=DM+Sans:wght@400;700;800&display=swap" />

      <nav style={{
        position: "sticky", top: 0, zIndex: 100, display: "flex", alignItems: "center", gap: 14,
        padding: "0 24px", height: 56, background: "rgba(14,14,26,0.95)", backdropFilter: "blur(20px)",
        borderBottom: "1px solid rgba(255,255,255,0.05)",
      }}>
        <button onClick={() => navigate("/home")} style={{ background: "none", border: "none", color: "rgba(255,255,255,0.6)", fontSize: 14, fontWeight: 700, cursor: "pointer", padding: 0 }}>← Back</button>
        <span style={{ fontFamily: "var(--font-display)", fontSize: 22, color: "var(--accent)", letterSpacing: "0.08em", textShadow: "0 0 24px var(--accent-glow)" }}>MATCH CENTRE</span>
      </nav>

      <div style={{ maxWidth: 1100, margin: "0 auto", padding: "16px 24px 0" }}>
        <div style={{ display: "flex", gap: 4, padding: 4, background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.06)", borderRadius: 14 }}>
          {tabBtn("international", "International")}
          {tabBtn("ipl", "IPL 2026 Season")}
        </div>

        {error ? <Empty text="Couldn't reach the server — is the backend running?" />
          : !matches ? <Empty text="Loading matches…" />
          : tab === "ipl" ? <IplSeasonView matches={matches} open={open} />
          : <InternationalView matches={matches} open={open} />}
      </div>

      <BottomNav active="home" />
    </div>
  );
}
