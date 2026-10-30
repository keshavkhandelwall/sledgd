import { useState, useEffect } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { BottomNav } from "../components/Navigation";

const API = import.meta.env.VITE_API_URL ?? "http://localhost:4000";

interface PlayerData {
  name: string;
  teams: string[];
  batting: {
    matches: number; innings: number; runs: number;
    average: string; strikeRate: string;
    fifties: number; hundreds: number; highScore: number;
  };
  bowling: {
    matches: number; innings: number; wickets: number;
    average: string; economy: string; strikeRate: string;
    bestFigures: string;
  };
  impact: {
    impactScore: number;
    winContribRate: string;
    netBatImpact: string;
    srInWins: string;
    srInLosses: string;
    srDifferential: string;
    netBowlImpact: string;
    wicketsInWins: number;
    wicketsInLosses: number;
  };
}

interface SearchResult {
  name: string;
  teams: string[];
  bat: { matches: number; runs: number };
  bowl: { wickets: number };
}

// ── NavBar ─────────────────────────────────────────────────────
function NavBar() {
  const navigate = useNavigate();
  return (
    <nav style={{
      position: "sticky", top: 0, zIndex: 100,
      display: "flex", alignItems: "center", justifyContent: "space-between",
      padding: "0 20px", height: "56px",
      background: "var(--nav-bg)", backdropFilter: "blur(20px)",
      borderBottom: "1px solid rgb(var(--fg) / 0.05)"
    }}>
      <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
        <span onClick={() => navigate("/")} style={{
          fontFamily: "var(--font-display)", fontSize: "24px", fontWeight: 800,
          color: "var(--text-primary)", letterSpacing: "-0.04em", cursor: "pointer",
        }}>sledgd<span style={{ color: "var(--accent)" }}>.</span></span>
        <span style={{
          fontSize: "8px", fontWeight: 800, letterSpacing: "0.2em", color: "var(--accent)",
          background: "var(--accent-dim)", border: "1px solid var(--accent-border)",
          padding: "2px 7px", borderRadius: "100px"
        }}>BETA</span>
      </div>
      <span style={{ fontSize: "11px", fontWeight: 800, color: "rgb(var(--fg) / 0.3)", letterSpacing: "0.1em" }}>
        PLAYER IMPACT
      </span>
      <button onClick={() => navigate("/profile")} style={{
        width: "34px", height: "34px", borderRadius: "50%",
        background: "var(--accent)",
        border: "none", color: "var(--on-accent)", fontWeight: 800, fontSize: "13px",
        cursor: "pointer", boxShadow: "var(--shadow-accent)"
      }}>U</button>
    </nav>
  );
}

// ── Impact Score Ring ──────────────────────────────────────────
function ImpactRing({ score }: { score: number }) {
  const r = 54;
  const circ = 2 * Math.PI * r;
  const fill = (score / 100) * circ;
  const color = score >= 80 ? "#4ade80" : score >= 60 ? "var(--accent)" : score >= 40 ? "#facc15" : "#f87171";

  return (
    <div style={{ position: "relative", width: "130px", height: "130px", flexShrink: 0 }}>
      <svg width="130" height="130" viewBox="0 0 130 130">
        <circle cx="65" cy="65" r={r} fill="none" stroke="rgb(var(--fg) / 0.06)" strokeWidth="10"/>
        <circle cx="65" cy="65" r={r} fill="none" stroke={color} strokeWidth="10"
          strokeDasharray={`${fill} ${circ}`}
          strokeDashoffset={circ / 4}
          strokeLinecap="round"
          style={{ transition: "stroke-dasharray 1s ease" }}
        />
      </svg>
      <div style={{
        position: "absolute", inset: 0,
        display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center",
      }}>
        <div style={{ fontSize: "32px", fontWeight: 900, color, fontFamily: "var(--font-display)", lineHeight: 1 }}>
          {score}
        </div>
        <div style={{ fontSize: "8px", fontWeight: 800, color: "rgb(var(--fg) / 0.3)", letterSpacing: "0.15em", textTransform: "uppercase" }}>
          Impact
        </div>
      </div>
    </div>
  );
}

// ── Stat Row ───────────────────────────────────────────────────
function StatRow({ label, value, sub, highlight }: { label: string; value: string | number; sub?: string; highlight?: boolean }) {
  return (
    <div style={{
      display: "flex", justifyContent: "space-between", alignItems: "center",
      padding: "10px 0",
      borderBottom: "1px solid rgb(var(--fg) / 0.04)",
    }}>
      <span style={{ fontSize: "11px", color: "rgb(var(--fg) / 0.35)", fontWeight: 600 }}>{label}</span>
      <div style={{ textAlign: "right" }}>
        <span style={{ fontSize: "14px", fontWeight: 800, color: highlight ? "var(--accent)" : "var(--text-primary)" }}>
          {value}
        </span>
        {sub && <div style={{ fontSize: "9px", color: "rgb(var(--fg) / 0.25)", marginTop: "1px" }}>{sub}</div>}
      </div>
    </div>
  );
}

// ── Impact Bar ─────────────────────────────────────────────────
function ImpactBar({ label, wins, losses, unit = "" }: {
  label: string; wins: number; losses: number; unit?: string;
}) {
  const max = Math.max(Math.abs(wins), Math.abs(losses), 1);
  const wPct = Math.min(100, (wins / max) * 100);
  const lPct = Math.min(100, (losses / max) * 100);
  const isPositive = wins > losses;

  return (
    <div style={{ marginBottom: "16px" }}>
      <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "6px" }}>
        <span style={{ fontSize: "10px", color: "rgb(var(--fg) / 0.35)", fontWeight: 700 }}>{label}</span>
        <span style={{ fontSize: "10px", fontWeight: 800, color: isPositive ? "#4ade80" : "#f87171" }}>
          {isPositive ? "▲" : "▼"} {wins > losses ? `+${(wins - losses).toFixed(1)}` : (wins - losses).toFixed(1)}{unit}
        </span>
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
          <span style={{ fontSize: "9px", color: "#4ade80", width: "36px", textAlign: "right", fontWeight: 700 }}>WIN</span>
          <div style={{ flex: 1, height: "6px", borderRadius: "3px", background: "rgb(var(--fg) / 0.06)", overflow: "hidden" }}>
            <div style={{ width: `${wPct}%`, height: "100%", background: "#4ade80", borderRadius: "3px", transition: "width 0.8s ease" }} />
          </div>
          <span style={{ fontSize: "10px", fontWeight: 800, color: "#4ade80", width: "40px" }}>{wins.toFixed(1)}{unit}</span>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
          <span style={{ fontSize: "9px", color: "#f87171", width: "36px", textAlign: "right", fontWeight: 700 }}>LOSS</span>
          <div style={{ flex: 1, height: "6px", borderRadius: "3px", background: "rgb(var(--fg) / 0.06)", overflow: "hidden" }}>
            <div style={{ width: `${lPct}%`, height: "100%", background: "#f87171", borderRadius: "3px", transition: "width 0.8s ease" }} />
          </div>
          <span style={{ fontSize: "10px", fontWeight: 800, color: "#f87171", width: "40px" }}>{losses.toFixed(1)}{unit}</span>
        </div>
      </div>
    </div>
  );
}

// ── Search Bar ─────────────────────────────────────────────────
function PlayerSearch({ onSelect }: { onSelect: (name: string) => void }) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchResult[]>([]);
  const [focused, setFocused] = useState(false);

  useEffect(() => {
    if (query.length < 2) { setResults([]); return; }
    const t = setTimeout(() => {
      fetch(`${API}/api/ipl/search?q=${encodeURIComponent(query)}`)
        .then(r => r.json())
        .then(d => setResults(d.players || []))
        .catch(() => setResults([]));
    }, 300);
    return () => clearTimeout(t);
  }, [query]);

  return (
    <div style={{ position: "relative", margin: "20px 20px 0" }}>
      <div style={{
        display: "flex", alignItems: "center", gap: "10px",
        background: "rgb(var(--fg) / 0.05)", border: `1px solid ${focused ? "rgba(227,111,71,0.4)" : "rgb(var(--fg) / 0.08)"}`,
        borderRadius: "14px", padding: "12px 16px",
        boxShadow: focused ? "0 0 0 3px rgba(227,111,71,0.08)" : "none",
        transition: "all 0.2s",
      }}>
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="rgb(var(--fg) / 0.3)" strokeWidth="2" strokeLinecap="round">
          <circle cx="11" cy="11" r="7"/><path d="M21 21l-4.35-4.35"/>
        </svg>
        <input
          value={query}
          onChange={e => setQuery(e.target.value)}
          onFocus={() => setFocused(true)}
          onBlur={() => setTimeout(() => setFocused(false), 150)}
          placeholder="Search any IPL player…"
          style={{
            flex: 1, background: "none", border: "none", outline: "none",
            color: "var(--text-primary)", fontSize: "14px", fontFamily: "var(--font-main)",
          }}
        />
        {query && (
          <button onClick={() => { setQuery(""); setResults([]); }}
            style={{ background: "none", border: "none", color: "rgb(var(--fg) / 0.3)", cursor: "pointer", fontSize: "16px", lineHeight: 1 }}>
            ×
          </button>
        )}
      </div>

      {/* Dropdown */}
      {results.length > 0 && focused && (
        <div style={{
          position: "absolute", top: "calc(100% + 6px)", left: 0, right: 0,
          background: "var(--bg-elevated)", border: "1px solid rgb(var(--fg) / 0.08)",
          borderRadius: "14px", overflow: "hidden", zIndex: 50,
          boxShadow: "0 16px 40px rgba(0,0,0,0.5)",
        }}>
          {results.map((p, i) => (
            <div key={p.name}
              onClick={() => { onSelect(p.name); setQuery(p.name); setResults([]); }}
              style={{
                padding: "12px 16px", cursor: "pointer",
                borderBottom: i < results.length - 1 ? "1px solid rgb(var(--fg) / 0.04)" : "none",
                display: "flex", justifyContent: "space-between", alignItems: "center",
              }}
              onMouseEnter={e => { (e.currentTarget as HTMLDivElement).style.background = "rgb(var(--fg) / 0.04)"; }}
              onMouseLeave={e => { (e.currentTarget as HTMLDivElement).style.background = "transparent"; }}
            >
              <div>
                <div style={{ fontSize: "13px", fontWeight: 800, color: "var(--text-primary)" }}>{p.name}</div>
                <div style={{ fontSize: "9px", color: "rgb(var(--fg) / 0.25)", marginTop: "2px" }}>
                  {p.teams?.slice(-1)[0] || "IPL"}
                </div>
              </div>
              <div style={{ textAlign: "right" }}>
                <div style={{ fontSize: "10px", color: "var(--accent)", fontWeight: 700 }}>{p.bat?.runs || 0} runs</div>
                <div style={{ fontSize: "9px", color: "rgb(var(--fg) / 0.25)" }}>{p.bowl?.wickets || 0} wkts</div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ── Player Card ────────────────────────────────────────────────
function PlayerCard({ player }: { player: PlayerData }) {
  const [tab, setTab] = useState<"impact" | "batting" | "bowling">("impact");
  const { batting: bat, bowling: bowl, impact } = player;

  const tabs = ["impact", "batting", "bowling"] as const;

  return (
    <div style={{ margin: "20px 20px 0" }}>
      {/* Header */}
      <div style={{
        background: "var(--bg-card-grad)", border: "1px solid var(--border)",
        borderRadius: "var(--radius-xl)", padding: "20px",
        display: "flex", alignItems: "center", gap: "18px",
        marginBottom: "14px", boxShadow: "var(--shadow-card)"
      }}>
        <ImpactRing score={impact.impactScore} />
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontSize: "22px", fontWeight: 900, color: "var(--text-primary)", fontFamily: "var(--font-display)", letterSpacing: "-0.02em", lineHeight: 1.1 }}>
            {player.name}
          </div>
          <div style={{ fontSize: "10px", color: "rgb(var(--fg) / 0.3)", marginTop: "4px", lineHeight: 1.6 }}>
            {player.teams?.slice(-2).join(" · ")}
          </div>
          <div style={{ display: "flex", gap: "10px", marginTop: "10px", flexWrap: "wrap" }}>
            <div style={{ textAlign: "center" }}>
              <div style={{ fontSize: "16px", fontWeight: 900, color: "var(--accent)" }}>{bat.runs}</div>
              <div style={{ fontSize: "8px", color: "rgb(var(--fg) / 0.25)", fontWeight: 700, textTransform: "uppercase" }}>Runs</div>
            </div>
            <div style={{ width: "1px", background: "rgb(var(--fg) / 0.07)" }} />
            <div style={{ textAlign: "center" }}>
              <div style={{ fontSize: "16px", fontWeight: 900, color: "var(--accent)" }}>{bowl.wickets}</div>
              <div style={{ fontSize: "8px", color: "rgb(var(--fg) / 0.25)", fontWeight: 700, textTransform: "uppercase" }}>Wickets</div>
            </div>
            <div style={{ width: "1px", background: "rgb(var(--fg) / 0.07)" }} />
            <div style={{ textAlign: "center" }}>
              <div style={{ fontSize: "16px", fontWeight: 900, color: "var(--accent)" }}>{bat.matches}</div>
              <div style={{ fontSize: "8px", color: "rgb(var(--fg) / 0.25)", fontWeight: 700, textTransform: "uppercase" }}>Matches</div>
            </div>
          </div>
        </div>
      </div>

      {/* Tab switcher */}
      <div style={{
        display: "flex", background: "rgb(var(--fg) / 0.04)",
        borderRadius: "12px", padding: "4px", marginBottom: "14px",
      }}>
        {tabs.map(t => (
          <button key={t} onClick={() => setTab(t)} style={{
            flex: 1, padding: "9px", borderRadius: "8px", border: "none",
            background: tab === t ? "var(--accent-dim)" : "transparent",
            color: tab === t ? "var(--accent)" : "rgb(var(--fg) / 0.3)",
            fontFamily: "var(--font-main)", fontWeight: 800, fontSize: "10px",
            letterSpacing: "0.1em", textTransform: "uppercase", cursor: "pointer",
            transition: "all 0.2s",
            borderBottom: tab === t ? "2px solid var(--accent)" : "2px solid transparent",
          }}>
            {t}
          </button>
        ))}
      </div>

      {/* Tab content */}
      <div style={{
        background: "var(--bg-card-grad)", border: "1px solid var(--border)",
        borderRadius: "var(--radius-xl)", padding: "18px", boxShadow: "var(--shadow-card)"
      }}>

        {/* ── IMPACT TAB ── */}
        {tab === "impact" && (
          <div>
            <div style={{ fontSize: "10px", fontWeight: 800, color: "rgb(var(--fg) / 0.3)", letterSpacing: "0.15em", textTransform: "uppercase", marginBottom: "16px" }}>
              Win Impact Analysis
            </div>

            <ImpactBar
              label="Batting Avg (Wins vs Losses)"
              wins={parseFloat(impact.netBatImpact) + 15}
              losses={15}
            />
            <ImpactBar
              label="Strike Rate (Wins vs Losses)"
              wins={parseFloat(impact.srInWins)}
              losses={parseFloat(impact.srInLosses)}
              unit=""
            />
            <ImpactBar
              label="Wickets per Match"
              wins={impact.wicketsInWins}
              losses={impact.wicketsInLosses}
            />

            <div style={{ height: "1px", background: "rgb(var(--fg) / 0.05)", margin: "16px 0" }} />

            <StatRow label="Win Contribution Rate" value={`${impact.winContribRate}%`}
              sub="% of innings where team won" highlight />
            <StatRow label="SR Differential" value={`${parseFloat(impact.srDifferential) > 0 ? "+" : ""}${impact.srDifferential}`}
              sub="SR in wins minus SR in losses" highlight={parseFloat(impact.srDifferential) > 0} />
            <StatRow label="Net Batting Impact" value={`${parseFloat(impact.netBatImpact) > 0 ? "+" : ""}${impact.netBatImpact}`}
              sub="Avg runs: wins minus losses" highlight={parseFloat(impact.netBatImpact) > 0} />
            <StatRow label="Wickets in Wins" value={impact.wicketsInWins} sub="total across career" />
            <StatRow label="Wickets in Losses" value={impact.wicketsInLosses} sub="total across career" />
          </div>
        )}

        {/* ── BATTING TAB ── */}
        {tab === "batting" && (
          <div>
            <div style={{ fontSize: "10px", fontWeight: 800, color: "rgb(var(--fg) / 0.3)", letterSpacing: "0.15em", textTransform: "uppercase", marginBottom: "16px" }}>
              Batting Career · IPL
            </div>
            <StatRow label="Matches"     value={bat.matches} />
            <StatRow label="Innings"     value={bat.innings} />
            <StatRow label="Total Runs"  value={bat.runs} highlight />
            <StatRow label="Average"     value={bat.average} highlight />
            <StatRow label="Strike Rate" value={bat.strikeRate} highlight />
            <StatRow label="High Score"  value={bat.highScore} />
            <StatRow label="Fifties"     value={bat.fifties} />
            <StatRow label="Hundreds"    value={bat.hundreds} />
          </div>
        )}

        {/* ── BOWLING TAB ── */}
        {tab === "bowling" && (
          <div>
            <div style={{ fontSize: "10px", fontWeight: 800, color: "rgb(var(--fg) / 0.3)", letterSpacing: "0.15em", textTransform: "uppercase", marginBottom: "16px" }}>
              Bowling Career · IPL
            </div>
            <StatRow label="Matches"      value={bowl.matches} />
            <StatRow label="Innings"      value={bowl.innings} />
            <StatRow label="Wickets"      value={bowl.wickets} highlight />
            <StatRow label="Average"      value={bowl.average} />
            <StatRow label="Economy"      value={bowl.economy} highlight />
            <StatRow label="Strike Rate"  value={bowl.strikeRate} />
            <StatRow label="Best Figures" value={bowl.bestFigures} highlight />
          </div>
        )}
      </div>
    </div>
  );
}

// ── Leaderboard ────────────────────────────────────────────────
function Leaderboard({ onSelect }: { onSelect: (name: string) => void }) {
  const [players, setPlayers] = useState<any[]>([]);

  useEffect(() => {
    fetch(`${API}/api/ipl/leaderboard`)
      .then(r => r.json())
      .then(d => setPlayers(d.leaderboard || []))
      .catch(() => {});
  }, []);

  if (!players.length) return null;

  return (
    <div style={{ margin: "24px 20px 0" }}>
      <div style={{ fontSize: "11px", fontWeight: 800, color: "rgb(var(--fg) / 0.3)", letterSpacing: "0.15em", textTransform: "uppercase", marginBottom: "12px" }}>
        🏆 Top Impact Players · IPL All-Time
      </div>
      <div style={{ background: "rgb(var(--fg) / 0.025)", border: "1px solid rgb(var(--fg) / 0.07)", borderRadius: "18px", overflow: "hidden" }}>
        {players.slice(0, 10).map((p, i) => (
          <div key={p.name} onClick={() => onSelect(p.name)}
            style={{
              display: "flex", alignItems: "center", gap: "12px",
              padding: "12px 16px", cursor: "pointer",
              borderBottom: i < 9 ? "1px solid rgb(var(--fg) / 0.04)" : "none",
              transition: "background 0.15s",
            }}
            onMouseEnter={e => { (e.currentTarget as HTMLDivElement).style.background = "rgb(var(--fg) / 0.03)"; }}
            onMouseLeave={e => { (e.currentTarget as HTMLDivElement).style.background = "transparent"; }}
          >
            {/* Rank */}
            <div style={{
              width: "24px", height: "24px", borderRadius: "8px", flexShrink: 0,
              background: i < 3 ? "rgba(227,111,71,0.15)" : "rgb(var(--fg) / 0.05)",
              display: "flex", alignItems: "center", justifyContent: "center",
              fontSize: "11px", fontWeight: 900,
              color: i < 3 ? "var(--accent)" : "rgb(var(--fg) / 0.3)",
            }}>
              {i + 1}
            </div>
            {/* Name + team */}
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontSize: "13px", fontWeight: 800, color: "var(--text-primary)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{p.name}</div>
              <div style={{ fontSize: "9px", color: "rgb(var(--fg) / 0.25)", marginTop: "1px" }}>{p.teams?.slice(-1)[0]}</div>
            </div>
            {/* Stats */}
            <div style={{ textAlign: "right", flexShrink: 0 }}>
              <div style={{ fontSize: "11px", fontWeight: 800, color: "rgb(var(--fg) / 0.5)" }}>
                {p.runs} runs · {p.wickets} wkts
              </div>
              <div style={{ fontSize: "9px", color: "rgb(var(--fg) / 0.25)", marginTop: "1px" }}>
                SR diff: {parseFloat(p.srDifferential) > 0 ? "+" : ""}{p.srDifferential}
              </div>
            </div>
            {/* Impact score */}
            <div style={{
              width: "36px", height: "36px", borderRadius: "10px", flexShrink: 0,
              background: "var(--accent-dim)", border: "1px solid var(--accent-border)",
              display: "flex", alignItems: "center", justifyContent: "center",
              fontSize: "13px", fontWeight: 900, color: "var(--accent)",
              fontFamily: "var(--font-display)",
            }}>
              {p.impactScore}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// ── MAIN PAGE ──────────────────────────────────────────────────
export default function PlayerProfile() {
  const navigate = useNavigate();
  const { name: paramName } = useParams<{ name?: string }>();
  const [selectedPlayer, setSelectedPlayer] = useState<string>(paramName || "");
  const [playerData, setPlayerData] = useState<PlayerData | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!selectedPlayer) return;
    setLoading(true);
    setError("");
    setPlayerData(null);
    fetch(`${API}/api/ipl/player/${encodeURIComponent(selectedPlayer)}`)
      .then(r => r.json())
      .then(d => {
        if (d.success) setPlayerData(d.player);
        else setError("Player not found. Try another name.");
      })
      .catch(() => setError("Could not load player data."))
      .finally(() => setLoading(false));
  }, [selectedPlayer]);

  return (
    <div style={{ minHeight: "100vh", background: "var(--page-bg)", color: "var(--text-primary)", fontFamily: "var(--font-main)", paddingBottom: "100px" }}>
      <NavBar />

      <PlayerSearch onSelect={setSelectedPlayer} />

      {loading && (
        <div style={{ textAlign: "center", padding: "60px 20px", color: "rgb(var(--fg) / 0.3)", fontSize: "13px" }}>
          <div style={{ fontSize: "32px", marginBottom: "12px" }}>🏏</div>
          Loading player data…
        </div>
      )}

      {error && (
        <div style={{ margin: "20px", background: "rgba(248,113,113,0.1)", border: "1px solid rgba(248,113,113,0.2)", borderRadius: "14px", padding: "16px", textAlign: "center", fontSize: "12px", color: "#f87171" }}>
          {error}
        </div>
      )}

      {playerData && !loading && <PlayerCard player={playerData} />}

      {!playerData && !loading && !error && (
        <Leaderboard onSelect={setSelectedPlayer} />
      )}

      <BottomNav active="rankings" />
    </div>
  );
}
