import { useState, useEffect, useMemo, useCallback, type ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import { BottomNav } from "../components/Navigation";
import {
  type SeasonPlayer, type SeasonData, type SimResult,
  fetchSeason, simulateSeason, isBowlingOption, shortTeam,
  ROLE_LABELS, ROLE_COLORS, XI_SIZE, MIN_BOWLERS, SIMULATIONS,
} from "../services/unbeatenApi";
import { getTeamLogo } from "../components/cricket";

// ── Types ────────────────────────────────────────────────────
type SortKey = "name" | "runs" | "avg" | "sr" | "wkts" | "econ";
type SortDir = "asc" | "desc";

const fmtPct = (p: number) => p >= 1 ? p.toFixed(1) : p >= 0.01 ? p.toFixed(2) : p > 0 ? "<0.01" : "0";

// ── NavBar ────────────────────────────────────────────────────
function NavBar() {
  const navigate = useNavigate();
  return (
    <nav style={{
      position: "sticky", top: 0, zIndex: 100,
      display: "flex", alignItems: "center", justifyContent: "space-between",
      padding: "0 20px", height: "56px",
      background: "rgba(14,14,26,0.95)", backdropFilter: "blur(20px)",
      borderBottom: "1px solid rgba(255,255,255,0.05)"
    }}>
      <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
        <span onClick={() => navigate("/")} style={{
          fontFamily: "var(--font-display)", fontSize: "22px",
          color: "var(--accent)", letterSpacing: "0.08em", cursor: "pointer",
        }}>SLEDGD</span>
        <span style={{
          fontSize: "8px", fontWeight: 800, letterSpacing: "0.2em", color: "var(--accent)",
          background: "var(--accent-dim)", border: "1px solid var(--accent-border)",
          padding: "2px 7px", borderRadius: "100px"
        }}>AI</span>
      </div>
      <span style={{ fontSize: "10px", fontWeight: 800, color: "rgba(255,255,255,0.2)", letterSpacing: "0.15em", textTransform: "uppercase" }}>
        14-0 UNBEATEN
      </span>
      <button onClick={() => navigate("/home")} style={{
        padding: "6px 14px", borderRadius: "10px",
        background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.08)",
        color: "rgba(255,255,255,0.5)", fontSize: "11px", fontWeight: 700,
        cursor: "pointer",
      }}>← Back</button>
    </nav>
  );
}

// ── Team Badge (small inline) ────────────────────────────────
function SmallTeamBadge({ team }: { team: string }) {
  const { flag } = getTeamLogo(team);
  const [err, setErr] = useState(false);
  return (
    <div style={{
      width: 22, height: 22, borderRadius: "50%", overflow: "hidden",
      background: "#111", border: "1px solid rgba(255,255,255,0.1)",
      display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0,
    }}>
      {flag && !err ? (
        <img src={flag} alt={team} onError={() => setErr(true)}
          style={{ width: "100%", height: "100%", objectFit: "contain" }} />
      ) : (
        <span style={{ fontSize: 7, fontWeight: 900, color: "rgba(255,255,255,0.3)" }}>{shortTeam(team)}</span>
      )}
    </div>
  );
}

// ── Role Tag ─────────────────────────────────────────────────
function RoleTag({ role }: { role: string }) {
  const color = ROLE_COLORS[role] || "rgba(255,255,255,0.3)";
  const label = ROLE_LABELS[role] || role;
  return (
    <span style={{
      fontSize: "8px", fontWeight: 800, letterSpacing: "0.1em",
      padding: "2px 7px", borderRadius: "100px",
      color, border: `1px solid ${color}33`,
      background: `${color}15`, textTransform: "uppercase",
      whiteSpace: "nowrap",
    }}>{label}</span>
  );
}

// ── Onboarding Modal ─────────────────────────────────────────
function OnboardingModal({ onClose }: { onClose: () => void }) {
  const [step, setStep] = useState(0);
  const steps = [
    {
      icon: "🎲",
      title: "Random Season",
      desc: "A random IPL season from 2008 to 2026 is drawn. You'll draft from that year's real player pool and stats."
    },
    {
      icon: "📋",
      title: "Draft Your XI",
      desc: `Pick 11 players. Sort by runs, average, strike rate, wickets or economy. You need at least ${MIN_BOWLERS} bowling options to get through 20 overs.`
    },
    {
      icon: "🤖",
      title: "AI Simulates",
      desc: "Your XI's batting and bowling are turned into the trained model's strength features, and the model gives a win probability for each of your 14 fixtures against that season's real franchises."
    },
    {
      icon: "🏆",
      title: "Go Unbeaten?",
      desc: `See if your squad can go 14-0. A Monte Carlo simulation plays ${SIMULATIONS.toLocaleString()} seasons and shows the full outcome distribution.`
    },
  ];

  return (
    <div style={{
      position: "fixed", inset: 0, zIndex: 2000,
      background: "rgba(0,0,0,0.85)", backdropFilter: "blur(10px)",
      display: "flex", alignItems: "center", justifyContent: "center",
      padding: "20px",
    }}>
      <div style={{
        width: "100%", maxWidth: "420px",
        background: "linear-gradient(160deg, #1c2030 0%, #12131c 100%)",
        border: "1px solid rgba(255,255,255,0.08)", borderRadius: "24px",
        padding: "32px 28px", position: "relative",
      }}>
        {/* Step dots */}
        <div style={{ display: "flex", justifyContent: "center", gap: "6px", marginBottom: "24px" }}>
          {steps.map((_, i) => (
            <div key={i} style={{
              width: i === step ? 24 : 6, height: 6, borderRadius: 3,
              background: i === step ? "var(--accent)" : "rgba(255,255,255,0.1)",
              transition: "all 0.3s ease",
            }} />
          ))}
        </div>

        <div style={{ textAlign: "center" }}>
          <div style={{ fontSize: "48px", marginBottom: "16px" }}>{steps[step].icon}</div>
          <h3 style={{
            fontSize: "18px", fontWeight: 900, color: "#fff",
            fontFamily: "var(--font-display)", letterSpacing: "0.05em",
            margin: "0 0 10px",
          }}>{steps[step].title}</h3>
          <p style={{
            fontSize: "13px", color: "rgba(255,255,255,0.5)", lineHeight: 1.6,
            margin: "0 0 28px",
          }}>{steps[step].desc}</p>
        </div>

        <div style={{ display: "flex", gap: "10px" }}>
          {step > 0 && (
            <button onClick={() => setStep(step - 1)} style={{
              flex: 1, padding: "12px", borderRadius: "12px",
              background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.08)",
              color: "rgba(255,255,255,0.5)", fontSize: "12px", fontWeight: 700,
              cursor: "pointer",
            }}>Back</button>
          )}
          <button onClick={() => step < steps.length - 1 ? setStep(step + 1) : onClose()} style={{
            flex: 2, padding: "12px", borderRadius: "12px",
            background: "var(--accent)", border: "none",
            color: "#fff", fontSize: "12px", fontWeight: 800,
            cursor: "pointer", boxShadow: "var(--shadow-accent)",
            letterSpacing: "0.05em",
          }}>{step < steps.length - 1 ? "Next" : "Start Drafting →"}</button>
        </div>
      </div>
    </div>
  );
}

// ── Playing XI Slot ──────────────────────────────────────────
function XISlot({
  index, player, onRemove,
}: {
  index: number; player: SeasonPlayer | null; onRemove: () => void;
}) {
  return (
    <div style={{
      display: "flex", alignItems: "center", gap: "10px",
      padding: "8px 12px", borderRadius: "12px",
      background: player ? "rgba(255,255,255,0.03)" : "rgba(255,255,255,0.015)",
      border: `1px solid ${player ? "rgba(255,255,255,0.08)" : "rgba(255,255,255,0.04)"}`,
      transition: "all 0.2s",
      minHeight: "42px",
    }}>
      <span style={{
        width: "22px", height: "22px", borderRadius: "8px",
        background: player ? "var(--accent)" : "rgba(255,255,255,0.05)",
        color: player ? "#fff" : "rgba(255,255,255,0.15)",
        display: "flex", alignItems: "center", justifyContent: "center",
        fontSize: "10px", fontWeight: 900, flexShrink: 0,
      }}>{index + 1}</span>
      {player ? (
        <>
          <SmallTeamBadge team={player.team} />
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{
              fontSize: "11px", fontWeight: 700, color: "#fff",
              overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap",
            }}>{player.name}</div>
            <div style={{ display: "flex", gap: "4px", marginTop: "2px" }}>
              <RoleTag role={player.role} />
              {isBowlingOption(player) && player.role === "Bat" && (
                <span style={{
                  fontSize: "7px", fontWeight: 800, color: "#38bdf8",
                  border: "1px solid rgba(56,189,248,0.3)", padding: "1px 5px",
                  borderRadius: "100px", background: "rgba(56,189,248,0.1)",
                }}>BOWLS</span>
              )}
            </div>
          </div>
          <button onClick={(e) => { e.stopPropagation(); onRemove(); }} style={{
            width: "22px", height: "22px", borderRadius: "6px",
            background: "rgba(239,68,68,0.1)", border: "1px solid rgba(239,68,68,0.2)",
            color: "#ef4444", fontSize: "12px", fontWeight: 700,
            cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center",
          }}>×</button>
        </>
      ) : (
        <span style={{ fontSize: "10px", color: "rgba(255,255,255,0.12)", fontWeight: 600, fontStyle: "italic" }}>
          Empty slot
        </span>
      )}
    </div>
  );
}

// ── Results Screen ───────────────────────────────────────────
function SectionTitle({ children, aside }: { children: ReactNode; aside?: ReactNode }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "14px" }}>
      <div style={{ width: "2px", height: "12px", background: "var(--accent)" }} />
      <h4 style={{ fontSize: "11px", fontWeight: 900, color: "#fff", textTransform: "uppercase", letterSpacing: "0.15em", margin: 0 }}>
        {children}
      </h4>
      {aside && <span style={{ fontSize: "10px", color: "rgba(255,255,255,0.25)", fontWeight: 700 }}>{aside}</span>}
    </div>
  );
}

function StrengthBar({ label, value, players, detail }: {
  label: string; value: number; players: string[]; detail: string;
}) {
  return (
    <div style={{ flex: 1, minWidth: 0 }}>
      <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "6px" }}>
        <span style={{ fontSize: "9px", fontWeight: 800, color: "rgba(255,255,255,0.4)", letterSpacing: "0.12em", textTransform: "uppercase" }}>{label}</span>
        <span style={{ fontSize: "11px", fontWeight: 900, color: "#fff" }}>{Math.round(value * 100)}</span>
      </div>
      <div style={{ height: "6px", borderRadius: "3px", background: "rgba(255,255,255,0.06)", overflow: "hidden" }}>
        <div style={{ width: `${value * 100}%`, height: "100%", background: "var(--accent)", borderRadius: "3px" }} />
      </div>
      <div style={{ fontSize: "9px", color: "rgba(255,255,255,0.35)", marginTop: "6px", lineHeight: 1.5 }}>
        {detail}<br />{players.join(", ") || "—"}
      </div>
    </div>
  );
}

function ResultsScreen({
  result, squad, onRedraft, onNewSeason,
}: {
  result: SimResult; squad: SeasonPlayer[]; onRedraft: () => void; onNewSeason: () => void;
}) {
  const maxFreq = Math.max(...result.distribution);
  const { xi, sensitivity } = result;
  const upgrade = sensitivity.bowling > sensitivity.batting ? "bowling" : "batting";
  const upgradeGain = Math.max(sensitivity.bowling, sensitivity.batting);

  return (
    <div style={{ padding: "24px", paddingBottom: "100px" }}>
      {/* Hero stat */}
      <div style={{
        textAlign: "center", marginBottom: "32px",
        padding: "32px 24px", borderRadius: "24px",
        background: "linear-gradient(160deg, rgba(233,69,96,0.12) 0%, rgba(14,14,26,0.8) 100%)",
        border: "1px solid var(--accent-border)",
      }}>
        <div style={{ fontSize: "10px", fontWeight: 800, color: "var(--accent)", letterSpacing: "0.2em", textTransform: "uppercase", marginBottom: "16px" }}>
          {result.totalSims.toLocaleString()} SIMULATED SEASONS · IPL {result.season}
        </div>
        <div style={{
          fontSize: "72px", fontWeight: 900, fontFamily: "var(--font-display)",
          color: result.exactUnbeatenPct > 5 ? "#4ade80" : result.exactUnbeatenPct > 1 ? "var(--accent)" : "#f87171",
          lineHeight: 1, letterSpacing: "0.02em",
        }}>
          {fmtPct(result.exactUnbeatenPct)}%
        </div>
        <div style={{ fontSize: "12px", color: "rgba(255,255,255,0.4)", fontWeight: 700, marginTop: "8px" }}>
          chance of going 14-0 unbeaten
        </div>
        <div style={{ fontSize: "11px", color: "rgba(255,255,255,0.25)", marginTop: "4px" }}>
          Expected wins: {result.expectedWins.toFixed(1)} / 14 · unbeaten in {result.distribution[14].toLocaleString()} of {result.totalSims.toLocaleString()} simulations
        </div>
      </div>

      {/* XI strength as the model sees it */}
      <div style={{ marginBottom: "28px" }}>
        <SectionTitle>Your XI, as the model sees it</SectionTitle>
        <div style={{
          background: "rgba(255,255,255,0.02)", border: "1px solid rgba(255,255,255,0.06)",
          borderRadius: "16px", padding: "16px",
        }}>
          <div style={{ display: "flex", gap: "16px" }}>
            <StrengthBar label="Batting" value={xi.battingStr} players={xi.topBatters}
              detail={`Top-3 batting average ${xi.topBattingAvg.toFixed(1)}`} />
            <StrengthBar label="Bowling" value={xi.bowlingStr} players={xi.topBowlers}
              detail={`Top-3 wicket-takers' economy ${xi.topBowlingEconomy.toFixed(2)}`} />
          </div>
          {upgradeGain > 0.05 && (
            <div style={{ fontSize: "10px", color: "rgba(255,255,255,0.5)", marginTop: "14px", lineHeight: 1.5 }}>
              💡 Upgrading your <b style={{ color: "#fff" }}>{upgrade}</b> would help most: a 5-point lift adds about {upgradeGain.toFixed(1)} expected wins.
            </div>
          )}
        </div>
      </div>

      {/* Fixtures with sample run */}
      <div style={{ marginBottom: "28px" }}>
        <SectionTitle aside={`Sample season: ${result.sampleSeason.wins}W – ${result.sampleSeason.losses}L`}>
          Your 14 Fixtures
        </SectionTitle>
        <div style={{ display: "flex", flexDirection: "column", gap: "3px" }}>
          {result.fixtures.map(f => (
            <div key={f.match} style={{
              display: "flex", alignItems: "center", gap: "10px",
              padding: "8px 12px", borderRadius: "10px",
              background: f.sampleWon ? "rgba(74,222,128,0.05)" : "rgba(248,113,113,0.05)",
              border: `1px solid ${f.sampleWon ? "rgba(74,222,128,0.12)" : "rgba(248,113,113,0.12)"}`,
            }}>
              <span style={{
                fontSize: "9px", fontWeight: 800, color: "rgba(255,255,255,0.2)",
                width: "20px", textAlign: "center",
              }}>M{f.match}</span>
              <SmallTeamBadge team={f.opponent} />
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: "11px", fontWeight: 600, color: "rgba(255,255,255,0.6)" }}>
                  {f.home ? "vs" : "@"} {f.opponentName}
                </div>
                <div style={{ fontSize: "8px", color: "rgba(255,255,255,0.25)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                  {f.home ? "Your home ground" : f.venue}
                </div>
              </div>
              <span style={{
                fontSize: "9px", fontWeight: 700, color: "rgba(255,255,255,0.35)",
              }}>P(win) {f.winProb.toFixed(0)}%</span>
              <span style={{
                fontSize: "9px", fontWeight: 900, padding: "2px 8px", borderRadius: "6px",
                color: f.sampleWon ? "#4ade80" : "#f87171",
                background: f.sampleWon ? "rgba(74,222,128,0.1)" : "rgba(248,113,113,0.1)",
                letterSpacing: "0.1em",
              }}>{f.sampleWon ? "WIN" : "LOSS"}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Distribution histogram */}
      <div style={{ marginBottom: "28px" }}>
        <SectionTitle>Win Distribution</SectionTitle>
        <div style={{
          background: "rgba(255,255,255,0.02)", border: "1px solid rgba(255,255,255,0.06)",
          borderRadius: "16px", padding: "20px 16px",
        }}>
          <div style={{ display: "flex", alignItems: "flex-end", gap: "3px", height: "120px" }}>
            {result.distribution.map((freq, wins) => {
              const height = maxFreq > 0 ? (freq / maxFreq) * 100 : 0;
              const isUnbeaten = wins === 14;
              const pct = ((freq / result.totalSims) * 100).toFixed(1);
              return (
                <div key={wins} title={`${wins} wins: ${freq.toLocaleString()} seasons`} style={{
                  flex: 1, display: "flex", flexDirection: "column",
                  alignItems: "center", justifyContent: "flex-end", height: "100%",
                  position: "relative",
                }}>
                  {freq > 0 && (
                    <span style={{
                      fontSize: "7px", color: "rgba(255,255,255,0.25)",
                      fontWeight: 700, marginBottom: "2px",
                    }}>{pct}%</span>
                  )}
                  <div style={{
                    width: "100%", maxWidth: "28px",
                    height: `${Math.max(2, height)}%`,
                    borderRadius: "4px 4px 0 0",
                    background: isUnbeaten
                      ? "linear-gradient(180deg, #4ade80, #16a34a)"
                      : wins >= 10
                        ? "var(--accent)"
                        : "rgba(255,255,255,0.08)",
                    transition: "height 0.5s ease",
                    boxShadow: isUnbeaten ? "0 0 12px rgba(74,222,128,0.4)" : "none",
                  }} />
                </div>
              );
            })}
          </div>
          <div style={{ display: "flex", gap: "3px", marginTop: "6px" }}>
            {result.distribution.map((_, wins) => (
              <div key={wins} style={{
                flex: 1, textAlign: "center",
                fontSize: "7px", fontWeight: 700,
                color: wins === 14 ? "#4ade80" : "rgba(255,255,255,0.2)",
              }}>{wins}</div>
            ))}
          </div>
          <div style={{ textAlign: "center", fontSize: "9px", color: "rgba(255,255,255,0.2)", fontWeight: 600, marginTop: "8px" }}>
            ← Wins per season →
          </div>
        </div>
      </div>

      {/* Squad summary */}
      <div style={{ marginBottom: "28px" }}>
        <SectionTitle>Your Squad</SectionTitle>
        <div style={{ display: "flex", flexWrap: "wrap", gap: "6px" }}>
          {squad.map(p => (
            <div key={p.name} style={{
              display: "flex", alignItems: "center", gap: "6px",
              padding: "6px 10px", borderRadius: "10px",
              background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.06)",
            }}>
              <SmallTeamBadge team={p.team} />
              <span style={{ fontSize: "10px", fontWeight: 700, color: "rgba(255,255,255,0.7)" }}>{p.name}</span>
            </div>
          ))}
        </div>
      </div>

      {/* AI Disclaimer */}
      <div style={{
        padding: "16px", borderRadius: "14px",
        background: "rgba(233,69,96,0.05)", border: "1px solid var(--accent-border)",
        marginBottom: "24px",
      }}>
        <div style={{ fontSize: "9px", fontWeight: 900, color: "var(--accent)", letterSpacing: "0.15em", textTransform: "uppercase", marginBottom: "6px" }}>
          🤖 WHERE IS THE AI?
        </div>
        <p style={{ fontSize: "11px", color: "rgba(255,255,255,0.45)", lineHeight: 1.6, margin: 0 }}>
          A stacking ensemble (Random Forest, XGBoost, LightGBM, neural net and Extra Trees, trained on IPL {result.model.trainingSeasons})
          supplies each fixture's win probability. Your XI is scored with the same batting and bowling strength features the model
          was trained on. Team history is set to neutral for both sides, so the result comes down to your draft, home advantage and the venue.
          The Monte Carlo layer then plays {result.totalSims.toLocaleString()} seasons to produce the distribution above.
        </p>
      </div>

      {/* Actions */}
      <div style={{ display: "flex", gap: "10px" }}>
        <button onClick={onRedraft} style={{
          flex: 1, padding: "14px", borderRadius: "14px",
          background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.08)",
          color: "rgba(255,255,255,0.5)", fontSize: "12px", fontWeight: 800,
          cursor: "pointer", letterSpacing: "0.05em",
        }}>Edit XI</button>
        <button onClick={onNewSeason} style={{
          flex: 1, padding: "14px", borderRadius: "14px",
          background: "var(--accent)", border: "none",
          color: "#fff", fontSize: "12px", fontWeight: 800,
          cursor: "pointer", boxShadow: "var(--shadow-accent)",
          letterSpacing: "0.05em",
        }}>New Season 🎲</button>
      </div>
    </div>
  );
}

// ══════════════════════════════════════════════════════════════
// MAIN PAGE
// ══════════════════════════════════════════════════════════════
export default function Unbeaten() {
  const [showOnboarding, setShowOnboarding] = useState(() => {
    try { return !localStorage.getItem("sledgd_unbeaten_seen"); } catch { return false; }
  });
  const [season, setSeason] = useState<SeasonData | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [squad, setSquad] = useState<(SeasonPlayer | null)[]>(new Array(XI_SIZE).fill(null));
  const [sortKey, setSortKey] = useState<SortKey>("runs");
  const [sortDir, setSortDir] = useState<SortDir>("desc");
  const [roleFilter, setRoleFilter] = useState<string>("ALL_ROLES");
  const [teamFilter, setTeamFilter] = useState<string>("ALL_TEAMS");
  const [searchQuery, setSearchQuery] = useState("");
  const [simResult, setSimResult] = useState<SimResult | null>(null);
  const [simulating, setSimulating] = useState(false);
  const [simError, setSimError] = useState<string | null>(null);

  const pickedNames = useMemo(() => new Set(squad.filter(Boolean).map(p => p!.name)), [squad]);
  const bowlerCount = useMemo(() => squad.filter(p => p && isBowlingOption(p)).length, [squad]);
  const filledCount = useMemo(() => squad.filter(Boolean).length, [squad]);
  // Slots still open after keeping enough room for the bowlers the XI needs
  const bowlersNeeded = Math.max(0, MIN_BOWLERS - bowlerCount);
  const canSimulate = filledCount === XI_SIZE && bowlersNeeded === 0;

  const loadSeason = useCallback(async () => {
    setSeason(null);
    setLoadError(null);
    try {
      setSeason(await fetchSeason("random"));
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : "Couldn't load a season");
    }
  }, []);

  useEffect(() => { loadSeason(); }, [loadSeason]);

  // Sort players
  const sortedPlayers = useMemo(() => {
    if (!season) return [];
    let list = season.players.filter(p => !pickedNames.has(p.name));

    // Apply filters
    if (roleFilter !== "ALL_ROLES") list = list.filter(p => p.role === roleFilter);
    if (teamFilter !== "ALL_TEAMS") list = list.filter(p => p.team === teamFilter);
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      list = list.filter(p => p.name.toLowerCase().includes(q) || p.team.toLowerCase().includes(q));
    }

    list.sort((a, b) => {
      let va: number, vb: number;
      switch (sortKey) {
        case "name": return sortDir === "asc" ? a.name.localeCompare(b.name) : b.name.localeCompare(a.name);
        case "avg": va = a.battingAvg; vb = b.battingAvg; break;
        case "sr": va = a.strikeRate; vb = b.strikeRate; break;
        case "wkts": va = a.wickets; vb = b.wickets; break;
        case "econ": va = a.economy || 99; vb = b.economy || 99; return sortDir === "asc" ? va - vb : vb - va;
        default: va = a.runs; vb = b.runs;
      }
      return sortDir === "asc" ? va - vb : vb - va;
    });

    return list;
  }, [season, sortKey, sortDir, roleFilter, teamFilter, searchQuery, pickedNames]);

  // A non-bowler can't take a slot the XI needs for its minimum bowlers
  const canAddPlayer = useCallback((player: SeasonPlayer) => {
    const open = XI_SIZE - filledCount;
    if (open <= 0) return false;
    return isBowlingOption(player) || open > bowlersNeeded;
  }, [filledCount, bowlersNeeded]);

  const addPlayer = useCallback((player: SeasonPlayer) => {
    if (!canAddPlayer(player)) return;
    setSquad(prev => {
      const next = [...prev];
      const idx = next.findIndex(s => s === null);
      if (idx !== -1) next[idx] = player;
      return next;
    });
  }, [canAddPlayer]);

  const removePlayer = useCallback((index: number) => {
    setSquad(prev => {
      const next = [...prev];
      next[index] = null;
      // Compact: shift non-null up
      const filled = next.filter(Boolean);
      return [...filled, ...new Array(XI_SIZE - filled.length).fill(null)];
    });
  }, []);

  const handleSort = useCallback((key: SortKey) => {
    if (sortKey === key) {
      setSortDir(d => d === "asc" ? "desc" : "asc");
    } else {
      setSortKey(key);
      setSortDir(key === "econ" ? "asc" : "desc");
    }
  }, [sortKey]);

  const handleSimulate = useCallback(async () => {
    const filled = squad.filter(Boolean) as SeasonPlayer[];
    if (!season || filled.length < XI_SIZE) return;
    setSimulating(true);
    setSimError(null);
    try {
      setSimResult(await simulateSeason(season.season, filled.map(p => p.name)));
    } catch (err) {
      setSimError(err instanceof Error ? err.message : "Simulation failed");
    } finally {
      setSimulating(false);
    }
  }, [squad, season]);

  const handleNewSeason = useCallback(() => {
    setSquad(new Array(XI_SIZE).fill(null));
    setSimResult(null);
    setSimError(null);
    setSearchQuery("");
    setRoleFilter("ALL_ROLES");
    setTeamFilter("ALL_TEAMS");
    loadSeason();
  }, [loadSeason]);

  const handleCloseOnboarding = useCallback(() => {
    try { localStorage.setItem("sledgd_unbeaten_seen", "1"); } catch { /* private mode */ }
    setShowOnboarding(false);
  }, []);

  const roles = useMemo(() => ["ALL_ROLES", ...new Set(season?.players.map(p => p.role) ?? [])], [season]);
  const teams = useMemo(() => ["ALL_TEAMS", ...(season?.teams.map(t => t.team) ?? [])], [season]);

  // ── Simulating overlay ──
  if (simulating) {
    return (
      <div style={{
        minHeight: "100vh", background: "var(--bg-base)", color: "#fff",
        display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center",
        gap: "16px", fontFamily: "'DM Sans', sans-serif",
      }}>
        <div style={{ fontSize: "48px", animation: "spin 1s linear infinite" }}>🏏</div>
        <p style={{ fontSize: "14px", fontWeight: 700, color: "rgba(255,255,255,0.6)" }}>
          Simulating {SIMULATIONS.toLocaleString()} seasons...
        </p>
        <p style={{ fontSize: "11px", color: "rgba(255,255,255,0.25)" }}>
          ML model computing win probabilities for each fixture
        </p>
        <style>{`@keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }`}</style>
      </div>
    );
  }

  // ── Results view ──
  if (simResult) {
    return (
      <div style={{ minHeight: "100vh", background: "var(--bg-base)", color: "#fff", fontFamily: "'DM Sans', sans-serif" }}>
        <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Bebas+Neue&family=DM+Sans:wght@400;700;800&display=swap" />
        <NavBar />
        <ResultsScreen result={simResult} squad={squad.filter(Boolean) as SeasonPlayer[]}
          onRedraft={() => setSimResult(null)} onNewSeason={handleNewSeason} />
        <BottomNav active="" />
      </div>
    );
  }

  // ── Loading / error ──
  if (!season) {
    return (
      <div style={{ minHeight: "100vh", background: "var(--bg-base)", color: "#fff", fontFamily: "'DM Sans', sans-serif" }}>
        <NavBar />
        <div style={{ padding: "80px 24px", textAlign: "center" }}>
          {loadError ? (
            <>
              <p style={{ fontSize: "13px", color: "#f87171", fontWeight: 700, margin: "0 0 6px" }}>Couldn't load a season</p>
              <p style={{ fontSize: "11px", color: "rgba(255,255,255,0.35)", margin: "0 0 20px" }}>{loadError}</p>
              <button onClick={loadSeason} style={{
                padding: "10px 18px", borderRadius: "12px", background: "var(--accent)", border: "none",
                color: "#fff", fontSize: "12px", fontWeight: 800, cursor: "pointer",
              }}>Try again</button>
            </>
          ) : (
            <p style={{ fontSize: "12px", color: "rgba(255,255,255,0.35)" }}>Drawing a season…</p>
          )}
        </div>
      </div>
    );
  }

  const simLabel = filledCount < XI_SIZE
    ? `Pick ${XI_SIZE - filledCount} more player${XI_SIZE - filledCount !== 1 ? "s" : ""}`
    : bowlersNeeded > 0
      ? `Need ${bowlersNeeded} more bowling option${bowlersNeeded !== 1 ? "s" : ""}`
      : `🤖 Simulate ${SIMULATIONS.toLocaleString()} Seasons`;

  // ── Draft view ──
  return (
    <div style={{ minHeight: "100vh", background: "var(--bg-base)", color: "#fff", fontFamily: "'DM Sans', sans-serif", paddingBottom: "88px" }}>
      <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Bebas+Neue&family=DM+Sans:wght@400;700;800&display=swap" />

      {showOnboarding && <OnboardingModal onClose={handleCloseOnboarding} />}
      <NavBar />

      {/* Season Header */}
      <div style={{
        margin: "20px 20px 0", padding: "20px",
        background: "linear-gradient(160deg, rgba(233,69,96,0.08) 0%, rgba(14,14,26,0.6) 100%)",
        border: "1px solid var(--accent-border)", borderRadius: "20px",
      }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <div>
            <div style={{ fontSize: "9px", fontWeight: 800, color: "var(--accent)", letterSpacing: "0.2em", textTransform: "uppercase", marginBottom: "6px" }}>
              DRAFT FROM
            </div>
            <div style={{
              fontSize: "36px", fontWeight: 900, fontFamily: "var(--font-display)",
              color: "#fff", letterSpacing: "0.05em", lineHeight: 1,
            }}>IPL {season.season}</div>
            <div style={{ fontSize: "11px", color: "rgba(255,255,255,0.3)", marginTop: "4px" }}>
              {season.players.length} players · {season.teams.length} teams
            </div>
          </div>
          <button onClick={handleNewSeason} style={{
            padding: "10px 16px", borderRadius: "12px",
            background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.08)",
            color: "rgba(255,255,255,0.5)", fontSize: "11px", fontWeight: 700,
            cursor: "pointer", display: "flex", alignItems: "center", gap: "6px",
          }}>🎲 Reroll</button>
        </div>
      </div>

      {/* Playing XI Panel */}
      <div style={{ margin: "16px 20px 0" }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "10px" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
            <div style={{ width: "2px", height: "12px", background: "var(--accent)" }} />
            <h3 style={{ fontSize: "12px", fontWeight: 900, color: "#fff", textTransform: "uppercase", letterSpacing: "0.12em", margin: 0 }}>
              Playing XI
            </h3>
            <span style={{
              fontSize: "10px", fontWeight: 800,
              color: filledCount === XI_SIZE ? "#4ade80" : "var(--accent)",
              background: filledCount === XI_SIZE ? "rgba(74,222,128,0.1)" : "var(--accent-dim)",
              padding: "2px 8px", borderRadius: "100px",
            }}>{filledCount}/{XI_SIZE}</span>
          </div>
          <div style={{ fontSize: "9px", color: bowlersNeeded === 0 ? "#4ade80" : "rgba(255,255,255,0.35)", fontWeight: 700 }}>
            🎯 {bowlerCount}/{MIN_BOWLERS}+ bowling options
          </div>
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "4px" }}>
          {squad.map((p, i) => (
            <XISlot key={i} index={i} player={p} onRemove={() => removePlayer(i)} />
          ))}
        </div>

        {/* Simulate Button */}
        <button
          onClick={handleSimulate}
          disabled={!canSimulate}
          style={{
            width: "100%", padding: "14px", marginTop: "12px", borderRadius: "14px",
            background: canSimulate
              ? "linear-gradient(135deg, var(--accent), #c91740)"
              : "rgba(255,255,255,0.03)",
            border: canSimulate ? "none" : "1px solid rgba(255,255,255,0.06)",
            color: canSimulate ? "#fff" : "rgba(255,255,255,0.15)",
            fontSize: "13px", fontWeight: 900,
            cursor: canSimulate ? "pointer" : "default",
            letterSpacing: "0.08em", textTransform: "uppercase",
            boxShadow: canSimulate ? "var(--shadow-accent)" : "none",
            transition: "all 0.3s ease",
          }}
        >
          {simLabel}
        </button>
        {simError && (
          <div style={{ fontSize: "11px", color: "#f87171", fontWeight: 600, marginTop: "8px", textAlign: "center" }}>{simError}</div>
        )}
      </div>

      {/* Filters */}
      <div style={{ margin: "20px 20px 0", display: "flex", flexDirection: "column", gap: "10px" }}>
        {/* Search */}
        <div style={{ position: "relative" }}>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="rgba(255,255,255,0.25)" strokeWidth="2.5" strokeLinecap="round"
            style={{ position: "absolute", left: "12px", top: "50%", transform: "translateY(-50%)" }}>
            <circle cx="11" cy="11" r="8" /><path d="m21 21-4.3-4.3" />
          </svg>
          <input
            type="text" placeholder="Search players..."
            value={searchQuery} onChange={e => setSearchQuery(e.target.value)}
            style={{
              width: "100%", padding: "10px 12px 10px 36px", borderRadius: "12px",
              background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.06)",
              color: "#fff", fontSize: "12px", outline: "none", boxSizing: "border-box",
            }}
          />
        </div>

        {/* Filter pills */}
        <div style={{ display: "flex", gap: "6px", overflowX: "auto", paddingBottom: "4px" }}>
          {roles.map(r => (
            <button key={r} onClick={() => setRoleFilter(r)} style={{
              padding: "5px 12px", borderRadius: "100px", whiteSpace: "nowrap",
              background: roleFilter === r ? "var(--accent)" : "rgba(255,255,255,0.03)",
              border: `1px solid ${roleFilter === r ? "transparent" : "rgba(255,255,255,0.06)"}`,
              color: roleFilter === r ? "#fff" : "rgba(255,255,255,0.35)",
              fontSize: "9px", fontWeight: 800, cursor: "pointer",
              letterSpacing: "0.08em", textTransform: "uppercase",
            }}>{r === "ALL_ROLES" ? "All Roles" : ROLE_LABELS[r] || r}</button>
          ))}
        </div>
        <div style={{ display: "flex", gap: "6px", overflowX: "auto", paddingBottom: "4px" }}>
          {teams.map(t => (
            <button key={t} onClick={() => setTeamFilter(t)} style={{
              padding: "5px 12px", borderRadius: "100px", whiteSpace: "nowrap",
              background: teamFilter === t ? "var(--accent)" : "rgba(255,255,255,0.03)",
              border: `1px solid ${teamFilter === t ? "transparent" : "rgba(255,255,255,0.06)"}`,
              color: teamFilter === t ? "#fff" : "rgba(255,255,255,0.35)",
              fontSize: "9px", fontWeight: 800, cursor: "pointer",
              letterSpacing: "0.08em",
            }}>{t === "ALL_TEAMS" ? "All Teams" : shortTeam(t)}</button>
          ))}
        </div>
      </div>

      {/* Player Table */}
      <div style={{ margin: "16px 20px 0" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "10px" }}>
          <div style={{ width: "2px", height: "12px", background: "var(--accent)" }} />
          <h3 style={{ fontSize: "12px", fontWeight: 900, color: "#fff", textTransform: "uppercase", letterSpacing: "0.12em", margin: 0 }}>
            Player Pool
          </h3>
          <span style={{ fontSize: "10px", color: "rgba(255,255,255,0.2)", fontWeight: 700 }}>
            {sortedPlayers.length} available
          </span>
        </div>

        {/* Table header */}
        <div style={{
          display: "grid",
          gridTemplateColumns: "1fr 46px 42px 46px 38px 42px 34px",
          padding: "8px 10px", borderRadius: "10px 10px 0 0",
          background: "rgba(255,255,255,0.03)",
          borderBottom: "1px solid rgba(255,255,255,0.06)",
        }}>
          {([
            ["name", "Player"],
            ["runs", "Runs"],
            ["avg", "Avg"],
            ["sr", "SR"],
            ["wkts", "Wkts"],
            ["econ", "Econ"],
            ["", ""],
          ] as [SortKey | "", string][]).map(([key, label]) => (
            <button
              key={label || "action"}
              onClick={() => key && handleSort(key as SortKey)}
              style={{
                background: "none", border: "none", padding: 0, margin: 0,
                fontSize: "8px", fontWeight: 900, letterSpacing: "0.1em",
                color: sortKey === key ? "var(--accent)" : "rgba(255,255,255,0.3)",
                cursor: key ? "pointer" : "default",
                textTransform: "uppercase", textAlign: key === "name" ? "left" : "center",
              }}
            >
              {label} {sortKey === key ? (sortDir === "desc" ? "↓" : "↑") : ""}
            </button>
          ))}
        </div>

        {/* Player rows */}
        <div style={{ maxHeight: "400px", overflowY: "auto" }}>
          {sortedPlayers.map(player => {
            const canAdd = canAddPlayer(player);
            return (
              <div
                key={player.name}
                style={{
                  display: "grid",
                  gridTemplateColumns: "1fr 46px 42px 46px 38px 42px 34px",
                  padding: "10px 10px", alignItems: "center",
                  borderBottom: "1px solid rgba(255,255,255,0.03)",
                  transition: "background 0.15s",
                  cursor: canAdd ? "pointer" : "default",
                  opacity: canAdd ? 1 : 0.4,
                }}
                onClick={() => canAdd && addPlayer(player)}
                onMouseEnter={e => { if (canAdd) e.currentTarget.style.background = "rgba(233,69,96,0.04)"; }}
                onMouseLeave={e => { e.currentTarget.style.background = "transparent"; }}
              >
                {/* Name + team + role */}
                <div style={{ display: "flex", flexDirection: "column", gap: "2px", minWidth: 0 }}>
                  <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                    <SmallTeamBadge team={player.team} />
                    <span style={{
                      fontSize: "11px", fontWeight: 700, color: "#fff",
                      overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap",
                    }}>{player.name}</span>

                  </div>
                  <div style={{ marginLeft: "28px" }}>
                    <RoleTag role={player.role} />
                  </div>
                </div>

                {/* Stats */}
                <span style={{ fontSize: "11px", fontWeight: 700, color: "rgba(255,255,255,0.7)", textAlign: "center", fontVariantNumeric: "tabular-nums" }}>
                  {player.runs}
                </span>
                <span style={{ fontSize: "11px", fontWeight: 600, color: "rgba(255,255,255,0.5)", textAlign: "center", fontVariantNumeric: "tabular-nums" }}>
                  {player.battingAvg.toFixed(1)}
                </span>
                <span style={{
                  fontSize: "11px", fontWeight: 700, textAlign: "center", fontVariantNumeric: "tabular-nums",
                  color: player.strikeRate >= 150 ? "#4ade80" : player.strikeRate >= 130 ? "rgba(255,255,255,0.7)" : "rgba(255,255,255,0.4)",
                }}>
                  {player.strikeRate.toFixed(1)}
                </span>
                <span style={{ fontSize: "11px", fontWeight: 700, color: player.wickets >= 15 ? "#60a5fa" : "rgba(255,255,255,0.4)", textAlign: "center" }}>
                  {player.wickets || "—"}
                </span>
                <span style={{
                  fontSize: "11px", fontWeight: 600, textAlign: "center", fontVariantNumeric: "tabular-nums",
                  color: player.economy > 0 && player.economy <= 7.5 ? "#4ade80" : "rgba(255,255,255,0.4)",
                }}>
                  {player.economy > 0 ? player.economy.toFixed(1) : "—"}
                </span>

                {/* Add button */}
                <div style={{ display: "flex", justifyContent: "center" }}>
                  <button
                    disabled={!canAdd}
                    onClick={(e) => { e.stopPropagation(); if (canAdd) addPlayer(player); }}
                    style={{
                      width: "26px", height: "26px", borderRadius: "8px",
                      background: canAdd ? "var(--accent)" : "rgba(255,255,255,0.03)",
                      border: "none",
                      color: canAdd ? "#fff" : "rgba(255,255,255,0.1)",
                      fontSize: "14px", fontWeight: 700,
                      cursor: canAdd ? "pointer" : "default",
                      display: "flex", alignItems: "center", justifyContent: "center",
                      transition: "transform 0.15s",
                    }}
                  >+</button>
                </div>
              </div>
            );
          })}

          {sortedPlayers.length === 0 && (
            <div style={{ padding: "32px", textAlign: "center", color: "rgba(255,255,255,0.2)", fontSize: "12px" }}>
              No players match your filters
            </div>
          )}
        </div>
      </div>

      <BottomNav active="" />
    </div>
  );
}
