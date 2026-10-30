import { useState, useEffect, useMemo, useCallback, type ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import { BottomNav } from "../components/Navigation";
import {
  type SeasonPlayer, type SimResult, type Spin, type DraftPick, type BattingGroup,
  fetchSpin, simulateSeason, canPick, ruleCounts, slotsNeeded, shortTeam,
  ROLE_LABELS, ROLE_COLORS, POSITION_LABELS, RULES, SQUAD_SIZE, SKIPS, SIMULATIONS, LEAGUE_SEASON,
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
      padding: "0 20px", height: "60px",
      background: "var(--nav-bg)", backdropFilter: "blur(20px)", WebkitBackdropFilter: "blur(20px)",
      borderBottom: "1px solid var(--border)"
    }}>
      <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
        <span onClick={() => navigate("/")} style={{
          fontFamily: "var(--font-display)", fontSize: "25px", fontWeight: 800,
          letterSpacing: "-0.04em", color: "var(--text-primary)", cursor: "pointer",
        }}>sledgd<span style={{ color: "var(--accent)" }}>.</span></span>
        <span style={{
          fontSize: "9px", fontWeight: 700, letterSpacing: "0.16em", color: "var(--accent)",
          background: "var(--accent-dim)", border: "1px solid var(--accent-border)",
          padding: "3px 8px", borderRadius: "100px"
        }}>14-0</span>
      </div>
      <button onClick={() => navigate("/home")} style={{
        fontFamily: "var(--font-main)", padding: "8px 14px", borderRadius: "100px",
        background: "rgb(var(--fg) / 0.07)", border: "1px solid var(--border)",
        color: "rgb(var(--fg) / 0.85)", fontSize: "12px", fontWeight: 600,
        cursor: "pointer",
      }}>Back</button>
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
      background: "#111", border: "1px solid rgb(var(--fg) / 0.1)",
      display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0,
    }}>
      {flag && !err ? (
        <img src={flag} alt={team} onError={() => setErr(true)}
          style={{ width: "100%", height: "100%", objectFit: "contain" }} />
      ) : (
        <span style={{ fontSize: 7, fontWeight: 900, color: "rgb(var(--fg) / 0.3)" }}>{shortTeam(team)}</span>
      )}
    </div>
  );
}

// ── Role Tag ─────────────────────────────────────────────────
function RoleTag({ role }: { role: string }) {
  const color = ROLE_COLORS[role] || "rgb(var(--fg) / 0.3)";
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
      title: "Spin a Team",
      desc: "Every pick spins a random IPL franchise season, like KKR 2014 or SRH 2026. Take one player from that squad, with their real stats from that year, and the next team spins."
    },
    {
      icon: "📋",
      title: "Build Your 12",
      desc: `Pick a playing 12 (XI + impact player). You need ${RULES.minBowlers}+ bowlers or bowling all-rounders, a wicketkeeper, ${RULES.minOpeners}+ openers and ${RULES.minMiddle}+ middle-order batters, with at most ${RULES.maxOverseas} overseas players. You can skip a team ${SKIPS === 1 ? "once" : `${SKIPS} times`}.`
    },
    {
      icon: "🤖",
      title: "AI Simulates",
      desc: "Your XI's batting and bowling are turned into the trained model's strength features, and the model gives a win probability for each of your 14 fixtures in a hypothetical IPL 2027 against the ten current franchises."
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
        background: "var(--bg-elevated)",
        border: "1px solid rgb(var(--fg) / 0.08)", borderRadius: "24px",
        padding: "32px 28px", position: "relative",
      }}>
        {/* Step dots */}
        <div style={{ display: "flex", justifyContent: "center", gap: "6px", marginBottom: "24px" }}>
          {steps.map((_, i) => (
            <div key={i} style={{
              width: i === step ? 24 : 6, height: 6, borderRadius: 3,
              background: i === step ? "var(--accent)" : "rgb(var(--fg) / 0.1)",
              transition: "all 0.3s ease",
            }} />
          ))}
        </div>

        <div style={{ textAlign: "center" }}>
          <div style={{ fontSize: "48px", marginBottom: "16px" }}>{steps[step].icon}</div>
          <h3 style={{
            fontSize: "18px", fontWeight: 900, color: "var(--text-primary)",
            fontFamily: "var(--font-display)", letterSpacing: "-0.02em",
            margin: "0 0 10px",
          }}>{steps[step].title}</h3>
          <p style={{
            fontSize: "13px", color: "rgb(var(--fg) / 0.5)", lineHeight: 1.6,
            margin: "0 0 28px",
          }}>{steps[step].desc}</p>
        </div>

        <div style={{ display: "flex", gap: "10px" }}>
          {step > 0 && (
            <button onClick={() => setStep(step - 1)} style={{
              flex: 1, padding: "12px", borderRadius: "12px",
              background: "rgb(var(--fg) / 0.04)", border: "1px solid rgb(var(--fg) / 0.08)",
              color: "rgb(var(--fg) / 0.5)", fontSize: "12px", fontWeight: 700,
              cursor: "pointer",
            }}>Back</button>
          )}
          <button onClick={() => step < steps.length - 1 ? setStep(step + 1) : onClose()} style={{
            flex: 2, padding: "12px", borderRadius: "12px",
            background: "var(--accent)", border: "none",
            color: "var(--on-accent)", fontSize: "12px", fontWeight: 800,
            cursor: "pointer", boxShadow: "var(--shadow-accent)",
            letterSpacing: "0.05em",
          }}>{step < steps.length - 1 ? "Next" : "Start Drafting →"}</button>
        </div>
      </div>
    </div>
  );
}

// ── Player tags: role, batting position, keeper, overseas ──
function PlayerTags({ player }: { player: SeasonPlayer }) {
  const chip = (text: string, color: string) => (
    <span style={{
      fontSize: "7px", fontWeight: 800, color, letterSpacing: "0.05em",
      border: `1px solid ${color}55`, padding: "1px 5px",
      borderRadius: "100px", background: `${color}18`, whiteSpace: "nowrap",
    }}>{text}</span>
  );
  return (
    <div style={{ display: "flex", gap: "4px", flexWrap: "wrap" }}>
      <RoleTag role={player.role} />
      {player.position && player.role !== "Bowl" && chip(POSITION_LABELS[player.position].toUpperCase(), "#e5e7eb")}
      {player.isKeeper && chip("WK", "#fbbf24")}
      {player.isOverseas && chip("OS", "#f472b6")}
    </div>
  );
}

// ── Playing 12 Slot ──────────────────────────────────────────
// Slots 1-11 are the batting order; the last slot is the impact player
const GROUP_RANK: Record<BattingGroup, number> = { opener: 0, top: 1, middle: 2, lower: 3 };

function slotGroup(index: number): BattingGroup | null {
  if (index >= SQUAD_SIZE - 1) return null;
  return index <= 1 ? "opener" : index === 2 ? "top" : index <= 6 ? "middle" : "lower";
}

/** Is `player` batting well away from where they usually bat? (Impact slot fits anyone) */
function outOfPosition(player: SeasonPlayer, index: number) {
  const group = slotGroup(index);
  if (!group || !player.position) return false;
  return Math.abs(GROUP_RANK[group] - GROUP_RANK[player.position]) > 1;
}

function XISlot({
  index, player, pending, onPlace, onRemove,
}: {
  index: number; player: DraftPick | null; pending: SeasonPlayer | null;
  onPlace: () => void; onRemove: () => void;
}) {
  const isImpact = index === SQUAD_SIZE - 1;
  const group = slotGroup(index);
  const placing = !player && !!pending;
  const misfit = player ? outOfPosition(player, index) : pending ? outOfPosition(pending, index) : false;
  return (
    <div
      onClick={() => placing && onPlace()}
      style={{
        display: "flex", alignItems: "center", gap: "10px",
        padding: "8px 12px", borderRadius: "12px",
        background: placing ? "color-mix(in srgb, var(--accent) 8%, transparent)" : player ? "rgb(var(--fg) / 0.03)" : "rgb(var(--fg) / 0.015)",
        border: `1px ${placing ? "dashed" : "solid"} ${placing ? "var(--accent)" : player ? "rgb(var(--fg) / 0.08)" : "rgb(var(--fg) / 0.04)"}`,
        cursor: placing ? "pointer" : "default",
        transition: "all 0.2s",
        minHeight: "42px", minWidth: 0,
      }}>
      <span style={{
        width: "22px", height: "22px", borderRadius: "8px",
        background: player ? "var(--accent)" : "rgb(var(--fg) / 0.05)",
        color: player ? "var(--text-primary)" : placing ? "var(--accent)" : "rgb(var(--fg) / 0.15)",
        display: "flex", alignItems: "center", justifyContent: "center",
        fontSize: isImpact ? "8px" : "10px", fontWeight: 900, flexShrink: 0,
      }}>{isImpact ? "IMP" : index + 1}</span>
      {player ? (
        <>
          <SmallTeamBadge team={player.team} />
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{
              fontSize: "11px", fontWeight: 700, color: "var(--text-primary)",
              overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap",
            }}>{player.name} <span style={{ color: "rgb(var(--fg) / 0.35)", fontWeight: 600 }}>
              {shortTeam(player.team)} '{String(player.season).slice(2)}</span></div>
            <div style={{ display: "flex", gap: "4px", alignItems: "center", marginTop: "2px", flexWrap: "wrap" }}>
              <PlayerTags player={player} />
              {misfit && (
                <span style={{ fontSize: "7px", fontWeight: 800, color: "#fbbf24" }}>
                  ⚠ usually bats {POSITION_LABELS[player.position!].toLowerCase()}
                </span>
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
      ) : placing ? (
        <span style={{ fontSize: "10px", color: misfit ? "#fbbf24" : "var(--accent)", fontWeight: 800 }}>
          Place here{group ? ` · ${POSITION_LABELS[group]}` : " · Impact"}{misfit ? " (out of position)" : ""}
        </span>
      ) : (
        <span style={{ fontSize: "10px", color: "rgb(var(--fg) / 0.12)", fontWeight: 600, fontStyle: "italic" }}>
          {isImpact ? "Impact player" : group ? POSITION_LABELS[group] : "Empty slot"}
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
      <h4 style={{ fontSize: "11px", fontWeight: 900, color: "var(--text-primary)", textTransform: "uppercase", letterSpacing: "0.15em", margin: 0 }}>
        {children}
      </h4>
      {aside && <span style={{ fontSize: "10px", color: "rgb(var(--fg) / 0.25)", fontWeight: 700 }}>{aside}</span>}
    </div>
  );
}

function StrengthBar({ label, value, detail }: {
  label: string; value: number; detail: string;
}) {
  return (
    <div style={{ flex: 1, minWidth: 0 }}>
      <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "6px" }}>
        <span style={{ fontSize: "9px", fontWeight: 800, color: "rgb(var(--fg) / 0.4)", letterSpacing: "0.12em", textTransform: "uppercase" }}>{label}</span>
        <span style={{ fontSize: "11px", fontWeight: 900, color: "var(--text-primary)" }}>{Math.round(value * 100)}</span>
      </div>
      <div style={{ height: "6px", borderRadius: "3px", background: "rgb(var(--fg) / 0.06)", overflow: "hidden" }}>
        <div style={{ width: `${value * 100}%`, height: "100%", background: "var(--accent)", borderRadius: "3px" }} />
      </div>
      <div style={{ fontSize: "9px", color: "rgb(var(--fg) / 0.35)", marginTop: "6px", lineHeight: 1.5 }}>
        {detail}
      </div>
    </div>
  );
}

function ResultsScreen({
  result, squad, onRedraft, onNewSeason,
}: {
  result: SimResult; squad: DraftPick[]; onRedraft: () => void; onNewSeason: () => void;
}) {
  const maxFreq = Math.max(...result.distribution);
  const { xi, sensitivity } = result;
  const upgrades: [string, number][] = [
    ["batting average", sensitivity.battingAvg], ["batting strike rate", sensitivity.battingSr],
    ["bowling economy", sensitivity.economy], ["bowling strike rate", sensitivity.bowlingSr],
  ];
  const [upgrade, upgradeGain] = upgrades.reduce((best, u) => u[1] > best[1] ? u : best);

  return (
    <div style={{ padding: "24px", paddingBottom: "100px" }}>
      {/* Hero stat */}
      <div style={{
        textAlign: "center", marginBottom: "32px",
        padding: "32px 24px", borderRadius: "24px",
        background: "linear-gradient(160deg, color-mix(in srgb, var(--accent) 12%, transparent) 0%, rgb(var(--fg) / 0.03) 100%)",
        border: "1px solid var(--accent-border)",
      }}>
        <div style={{ fontSize: "10px", fontWeight: 800, color: "var(--accent)", letterSpacing: "0.2em", textTransform: "uppercase", marginBottom: "16px" }}>
          {result.totalSims.toLocaleString()} SIMULATED SEASONS · HYPOTHETICAL IPL {result.season}
        </div>
        <div style={{
          fontSize: "72px", fontWeight: 900, fontFamily: "var(--font-display)",
          color: result.exactUnbeatenPct > 5 ? "#4ade80" : result.exactUnbeatenPct > 1 ? "var(--accent)" : "#f87171",
          lineHeight: 1, letterSpacing: "-0.02em",
        }}>
          {fmtPct(result.exactUnbeatenPct)}%
        </div>
        <div style={{ fontSize: "12px", color: "rgb(var(--fg) / 0.4)", fontWeight: 700, marginTop: "8px" }}>
          chance of going 14-0 unbeaten
        </div>
        <div style={{ fontSize: "11px", color: "rgb(var(--fg) / 0.25)", marginTop: "4px" }}>
          Expected wins: {result.expectedWins.toFixed(1)} / 14 · unbeaten in {result.distribution[14].toLocaleString()} of {result.totalSims.toLocaleString()} simulations
        </div>
      </div>

      {/* XI strength as the model sees it */}
      <div style={{ marginBottom: "28px" }}>
        <SectionTitle>Your 12, as the model sees it</SectionTitle>
        <div style={{
          background: "rgb(var(--fg) / 0.02)", border: "1px solid rgb(var(--fg) / 0.06)",
          borderRadius: "16px", padding: "16px",
        }}>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: "16px" }}>
            <StrengthBar label="Batting average" value={xi.battingAvgStr}
              detail={`${xi.battingAvg.toFixed(1)}, weighted by batting order`} />
            <StrengthBar label="Batting strike rate" value={xi.battingSrStr}
              detail={`${xi.battingSr.toFixed(1)}, weighted by batting order`} />
            <StrengthBar label="Bowling economy" value={xi.economyStr}
              detail={`${xi.economy.toFixed(2)} runs per over`} />
            <StrengthBar label="Bowling strike rate" value={xi.bowlingSrStr}
              detail={`${xi.bowlingSr.toFixed(1)} balls per wicket`} />
          </div>
          <div style={{ fontSize: "9px", color: "rgb(var(--fg) / 0.35)", marginTop: "12px", lineHeight: 1.6 }}>
            Batting counts slots 1-7: {xi.lineup.join(", ") || "—"}<br />
            Bowling counts your 5 leading wicket-takers: {xi.bowlers.join(", ") || "—"}
          </div>
          {xi.outOfPosition.length > 0 && (
            <div style={{ fontSize: "10px", color: "#fbbf24", marginTop: "10px", lineHeight: 1.5 }}>
              ⚠ Out of position (their batting is toned down): {xi.outOfPosition
                .map(p => `${p.name} at ${p.slot} (usually ${p.usual})`).join(", ")}
            </div>
          )}
          {upgradeGain > 0.05 && (
            <div style={{ fontSize: "10px", color: "rgb(var(--fg) / 0.5)", marginTop: "14px", lineHeight: 1.5 }}>
              💡 Upgrading your <b style={{ color: "var(--text-primary)" }}>{upgrade}</b> would help most: a 5-point lift adds about {upgradeGain.toFixed(1)} expected wins.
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
                fontSize: "9px", fontWeight: 800, color: "rgb(var(--fg) / 0.2)",
                width: "20px", textAlign: "center",
              }}>M{f.match}</span>
              <SmallTeamBadge team={f.opponent} />
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: "11px", fontWeight: 600, color: "rgb(var(--fg) / 0.6)" }}>
                  {f.home ? "vs" : "@"} {f.opponentName}
                </div>
                <div style={{ fontSize: "8px", color: "rgb(var(--fg) / 0.25)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                  {f.home ? "Your home ground" : f.venue}
                </div>
              </div>
              <span style={{
                fontSize: "9px", fontWeight: 700, color: "rgb(var(--fg) / 0.35)",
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
          background: "rgb(var(--fg) / 0.02)", border: "1px solid rgb(var(--fg) / 0.06)",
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
                      fontSize: "7px", color: "rgb(var(--fg) / 0.25)",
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
                        : "rgb(var(--fg) / 0.08)",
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
                color: wins === 14 ? "#4ade80" : "rgb(var(--fg) / 0.2)",
              }}>{wins}</div>
            ))}
          </div>
          <div style={{ textAlign: "center", fontSize: "9px", color: "rgb(var(--fg) / 0.2)", fontWeight: 600, marginTop: "8px" }}>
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
              background: "rgb(var(--fg) / 0.03)", border: "1px solid rgb(var(--fg) / 0.06)",
            }}>
              <SmallTeamBadge team={p.team} />
              <span style={{ fontSize: "10px", fontWeight: 700, color: "rgb(var(--fg) / 0.7)" }}>{p.name}</span>
              <span style={{ fontSize: "9px", fontWeight: 700, color: "rgb(var(--fg) / 0.3)" }}>{shortTeam(p.team)} '{String(p.season).slice(2)}</span>
            </div>
          ))}
        </div>
      </div>

      {/* AI Disclaimer */}
      <div style={{
        padding: "16px", borderRadius: "14px",
        background: "color-mix(in srgb, var(--accent) 5%, transparent)", border: "1px solid var(--accent-border)",
        marginBottom: "24px",
      }}>
        <div style={{ fontSize: "9px", fontWeight: 900, color: "var(--accent)", letterSpacing: "0.15em", textTransform: "uppercase", marginBottom: "6px" }}>
          🤖 WHERE IS THE AI?
        </div>
        <p style={{ fontSize: "11px", color: "rgb(var(--fg) / 0.45)", lineHeight: 1.6, margin: 0 }}>
          A squad model trained on 1,170 IPL matches ({result.model.trainingSeasons}) scores your 12 live against each franchise. It
          compares four squad features: batting average and strike rate weighted by batting order (with a penalty for batters moved
          from their usual spot), and bowling economy and strike rate, all from each player's own season. Home advantage, the venue
          and the toss count too. Team history is left out, so the result comes down to your draft and your batting order.
          The Monte Carlo layer then plays {result.totalSims.toLocaleString()} seasons to produce the distribution above.
        </p>
      </div>

      {/* Actions */}
      <div style={{ display: "flex", gap: "10px" }}>
        <button onClick={onRedraft} style={{
          flex: 1, padding: "14px", borderRadius: "14px",
          background: "rgb(var(--fg) / 0.04)", border: "1px solid rgb(var(--fg) / 0.08)",
          color: "rgb(var(--fg) / 0.5)", fontSize: "12px", fontWeight: 800,
          cursor: "pointer", letterSpacing: "0.05em",
        }}>Edit XI</button>
        <button onClick={onNewSeason} style={{
          flex: 1, padding: "14px", borderRadius: "14px",
          background: "var(--accent)", border: "none",
          color: "var(--on-accent)", fontSize: "12px", fontWeight: 800,
          cursor: "pointer", boxShadow: "var(--shadow-accent)",
          letterSpacing: "0.05em",
        }}>New Draft 🎲</button>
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
  // Every draft plays the hypothetical IPL 2027; set once the first spin has loaded
  const [ready, setReady] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  // The current pick: a random franchise season and its squad
  const [spin, setSpin] = useState<Spin | null>(null);
  const [spinning, setSpinning] = useState(false);
  const [skipsLeft, setSkipsLeft] = useState(SKIPS);
  const [squad, setSquad] = useState<(DraftPick | null)[]>(new Array(SQUAD_SIZE).fill(null));
  // Player chosen from the spun squad, waiting for the user to pick a slot
  const [pending, setPending] = useState<SeasonPlayer | null>(null);
  const [sortKey, setSortKey] = useState<SortKey>("runs");
  const [sortDir, setSortDir] = useState<SortDir>("desc");
  const [simResult, setSimResult] = useState<SimResult | null>(null);
  const [simulating, setSimulating] = useState(false);
  const [simError, setSimError] = useState<string | null>(null);

  const picks = useMemo(() => squad.filter(Boolean) as DraftPick[], [squad]);
  const counts = useMemo(() => ruleCounts(picks), [picks]);
  const filledCount = picks.length;
  const canSimulate = filledCount === SQUAD_SIZE && slotsNeeded(picks) === 0;

  /** Spin until a squad has someone the rules allow (those re-spins are free) */
  const spinNext = useCallback(async (current: DraftPick[]) => {
    setSpinning(true);
    try {
      let next = await fetchSpin(current.map(p => p.name));
      for (let i = 0; i < 10 && !next.players.some(p => canPick(current, p)); i++) {
        next = await fetchSpin(current.map(p => p.name));
      }
      setSpin(next);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : "Couldn't spin a team");
    } finally {
      setSpinning(false);
    }
  }, []);

  const startDraft = useCallback(async () => {
    setReady(false);
    setSpin(null);
    setLoadError(null);
    setSkipsLeft(SKIPS);
    try {
      setSpin(await fetchSpin());
      setReady(true);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : "Couldn't start a draft");
    }
  }, []);

  useEffect(() => { startDraft(); }, [startDraft]);

  // Sort the spun squad
  const sortedPlayers = useMemo(() => {
    if (!spin) return [];
    const list = [...spin.players];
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
  }, [spin, sortKey, sortDir]);

  // Step 1: choose a player (click again to cancel)
  const selectPlayer = useCallback((player: SeasonPlayer) => {
    if (!spin || spinning || !canPick(picks, player)) return;
    setPending(p => p?.name === player.name ? null : player);
  }, [spin, spinning, picks]);

  // Step 2: place them in an empty slot of the batting order (or impact)
  const placePlayer = useCallback((index: number) => {
    if (!spin || !pending || squad[index]) return;
    const next = [...squad];
    next[index] = { ...pending, season: spin.season, teamName: spin.teamName };
    setSquad(next);
    setPending(null);
    const drafted = next.filter(Boolean) as DraftPick[];
    if (drafted.length < SQUAD_SIZE) spinNext(drafted);
    else setSpin(null);
  }, [spin, pending, squad, spinNext]);

  const removePlayer = useCallback((index: number) => {
    const next = [...squad];
    next[index] = null;
    setSquad(next);
    if (!spin) spinNext(next.filter(Boolean) as DraftPick[]);
  }, [squad, spin, spinNext]);

  const handleSkip = useCallback(() => {
    if (skipsLeft <= 0 || spinning) return;
    setPending(null);
    setSkipsLeft(n => n - 1);
    spinNext(picks);
  }, [skipsLeft, spinning, picks, spinNext]);

  const handleSort = useCallback((key: SortKey) => {
    if (sortKey === key) {
      setSortDir(d => d === "asc" ? "desc" : "asc");
    } else {
      setSortKey(key);
      setSortDir(key === "econ" ? "asc" : "desc");
    }
  }, [sortKey]);

  const handleSimulate = useCallback(async () => {
    if (!canSimulate) return;
    setSimulating(true);
    setSimError(null);
    try {
      setSimResult(await simulateSeason(
        squad.flatMap((p, i) => p ? [{ ...p, slot: i + 1 }] : [])));
    } catch (err) {
      setSimError(err instanceof Error ? err.message : "Simulation failed");
    } finally {
      setSimulating(false);
    }
  }, [canSimulate, squad]);

  const handleNewDraft = useCallback(() => {
    setSquad(new Array(SQUAD_SIZE).fill(null));
    setPending(null);
    setSimResult(null);
    setSimError(null);
    startDraft();
  }, [startDraft]);

  const handleCloseOnboarding = useCallback(() => {
    try { localStorage.setItem("sledgd_unbeaten_seen", "1"); } catch { /* private mode */ }
    setShowOnboarding(false);
  }, []);

  // ── Simulating overlay ──
  if (simulating) {
    return (
      <div style={{
        minHeight: "100vh", background: "var(--page-bg)", color: "var(--text-primary)",
        display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center",
        gap: "16px", fontFamily: "var(--font-main)",
      }}>
        <div style={{ fontSize: "48px", animation: "spin 1s linear infinite" }}>🏏</div>
        <p style={{ fontSize: "14px", fontWeight: 700, color: "rgb(var(--fg) / 0.6)" }}>
          Simulating {SIMULATIONS.toLocaleString()} seasons...
        </p>
        <p style={{ fontSize: "11px", color: "rgb(var(--fg) / 0.25)" }}>
          ML model computing win probabilities for each fixture
        </p>
        <style>{`@keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }`}</style>
      </div>
    );
  }

  // ── Results view ──
  if (simResult) {
    return (
      <div style={{ minHeight: "100vh", background: "var(--page-bg)", color: "var(--text-primary)", fontFamily: "var(--font-main)" }}>
        <NavBar />
        <ResultsScreen result={simResult} squad={picks}
          onRedraft={() => setSimResult(null)} onNewSeason={handleNewDraft} />
        <BottomNav active="unbeaten" />
      </div>
    );
  }

  // ── Loading / error ──
  if (!ready) {
    return (
      <div style={{ minHeight: "100vh", background: "var(--page-bg)", color: "var(--text-primary)", fontFamily: "var(--font-main)" }}>
        <NavBar />
        <div style={{ padding: "80px 24px", textAlign: "center" }}>
          {loadError ? (
            <>
              <p style={{ fontSize: "13px", color: "#f87171", fontWeight: 700, margin: "0 0 6px" }}>Couldn't start the draft</p>
              <p style={{ fontSize: "11px", color: "rgb(var(--fg) / 0.35)", margin: "0 0 20px" }}>{loadError}</p>
              <button onClick={handleNewDraft} style={{
                padding: "10px 18px", borderRadius: "12px", background: "var(--accent)", border: "none",
                color: "var(--on-accent)", fontSize: "12px", fontWeight: 800, cursor: "pointer",
              }}>Try again</button>
            </>
          ) : (
            <p style={{ fontSize: "12px", color: "rgb(var(--fg) / 0.35)" }}>Spinning a team…</p>
          )}
        </div>
      </div>
    );
  }

  const needed = slotsNeeded(picks);
  const simLabel = filledCount < SQUAD_SIZE
    ? `Pick ${SQUAD_SIZE - filledCount} more player${SQUAD_SIZE - filledCount !== 1 ? "s" : ""}`
    : needed > 0
      ? "Squad rules not met"
      : `🤖 Simulate ${SIMULATIONS.toLocaleString()} Seasons`;

  const ruleChips: { label: string; value: string; ok: boolean }[] = [
    { label: "Bowlers", value: `${counts.bowlers}/${RULES.minBowlers}+`, ok: counts.bowlers >= RULES.minBowlers },
    { label: "Keeper", value: `${counts.keepers}/${RULES.minKeepers}+`, ok: counts.keepers >= RULES.minKeepers },
    { label: "Openers", value: `${counts.openers}/${RULES.minOpeners}+`, ok: counts.openers >= RULES.minOpeners },
    { label: "Middle order", value: `${counts.middle}/${RULES.minMiddle}+`, ok: counts.middle >= RULES.minMiddle },
    { label: "Overseas", value: `${counts.overseas}/${RULES.maxOverseas} max`, ok: counts.overseas <= RULES.maxOverseas },
  ];

  // ── Draft view ──
  return (
    <div style={{ minHeight: "100vh", background: "var(--page-bg)", color: "var(--text-primary)", fontFamily: "var(--font-main)", paddingBottom: "88px" }}>
      {showOnboarding && <OnboardingModal onClose={handleCloseOnboarding} />}
      <NavBar />

      {/* League Header */}
      <div style={{
        margin: "20px 20px 0", padding: "20px",
        background: "linear-gradient(160deg, color-mix(in srgb, var(--accent) 8%, transparent) 0%, rgb(var(--fg) / 0.03) 100%)",
        border: "1px solid var(--accent-border)", borderRadius: "20px",
      }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <div>
            <div style={{ fontSize: "9px", fontWeight: 800, color: "var(--accent)", letterSpacing: "0.2em", textTransform: "uppercase", marginBottom: "6px" }}>
              YOUR LEAGUE
            </div>
            <div style={{
              fontSize: "36px", fontWeight: 900, fontFamily: "var(--font-display)",
              color: "var(--text-primary)", letterSpacing: "-0.02em", lineHeight: 1.2,
            }}>IPL {LEAGUE_SEASON}</div>
            <div style={{ fontSize: "11px", color: "rgb(var(--fg) / 0.3)", marginTop: "4px" }}>
              Hypothetical season · 14 matches against the 10 current franchises at their 2026 squad strength
            </div>
          </div>
          <button onClick={handleNewDraft} style={{
            padding: "10px 16px", borderRadius: "12px",
            background: "rgb(var(--fg) / 0.04)", border: "1px solid rgb(var(--fg) / 0.08)",
            color: "rgb(var(--fg) / 0.5)", fontSize: "11px", fontWeight: 700,
            cursor: "pointer", display: "flex", alignItems: "center", gap: "6px",
          }}>New draft</button>
        </div>
      </div>

      {/* Playing 12 Panel */}
      <div style={{ margin: "16px 20px 0" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "10px" }}>
          <div style={{ width: "2px", height: "12px", background: "var(--accent)" }} />
          <h3 style={{ fontSize: "12px", fontWeight: 900, color: "var(--text-primary)", textTransform: "uppercase", letterSpacing: "0.12em", margin: 0 }}>
            Playing 12
          </h3>
          <span style={{
            fontSize: "10px", fontWeight: 800,
            color: filledCount === SQUAD_SIZE ? "#4ade80" : "var(--accent)",
            background: filledCount === SQUAD_SIZE ? "rgba(74,222,128,0.1)" : "var(--accent-dim)",
            padding: "2px 8px", borderRadius: "100px",
          }}>{filledCount}/{SQUAD_SIZE}</span>
        </div>

        {/* Rules tracker */}
        <div style={{ display: "flex", flexWrap: "wrap", gap: "6px", marginBottom: "10px" }}>
          {ruleChips.map(r => (
            <span key={r.label} style={{
              fontSize: "9px", fontWeight: 800, letterSpacing: "0.05em",
              padding: "4px 9px", borderRadius: "100px",
              color: r.ok ? "#4ade80" : "rgb(var(--fg) / 0.5)",
              background: r.ok ? "rgba(74,222,128,0.08)" : "rgb(var(--fg) / 0.03)",
              border: `1px solid ${r.ok ? "rgba(74,222,128,0.25)" : "rgb(var(--fg) / 0.08)"}`,
            }}>{r.ok ? "✓ " : ""}{r.label} {r.value}</span>
          ))}
        </div>

        {pending && (
          <div style={{
            display: "flex", alignItems: "center", justifyContent: "space-between", gap: "10px",
            padding: "10px 12px", marginBottom: "8px", borderRadius: "12px",
            background: "color-mix(in srgb, var(--accent) 8%, transparent)", border: "1px solid var(--accent-border)",
          }}>
            <span style={{ fontSize: "11px", fontWeight: 700, color: "var(--text-primary)" }}>
              Choose a slot for <span style={{ color: "var(--accent)" }}>{pending.name}</span>
              {pending.position && pending.role !== "Bowl" && (
                <span style={{ color: "rgb(var(--fg) / 0.4)", fontWeight: 600 }}> · usually bats {POSITION_LABELS[pending.position].toLowerCase()}</span>
              )}
            </span>
            <button onClick={() => setPending(null)} style={{
              padding: "4px 10px", borderRadius: "8px", background: "rgb(var(--fg) / 0.05)",
              border: "1px solid rgb(var(--fg) / 0.1)", color: "rgb(var(--fg) / 0.6)",
              fontSize: "10px", fontWeight: 700, cursor: "pointer", flexShrink: 0,
            }}>Cancel</button>
          </div>
        )}

        <div style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: "6px" }}>
          {squad.map((p, i) => (
            <XISlot key={i} index={i} player={p} pending={pending}
              onPlace={() => placePlayer(i)} onRemove={() => removePlayer(i)} />
          ))}
        </div>

        {/* Simulate Button */}
        <button
          onClick={handleSimulate}
          disabled={!canSimulate}
          style={{
            width: "100%", padding: "14px", marginTop: "12px", borderRadius: "14px",
            background: canSimulate
              ? "linear-gradient(135deg, var(--accent), color-mix(in srgb, var(--accent) 70%, #000000))"
              : "rgb(var(--fg) / 0.03)",
            border: canSimulate ? "none" : "1px solid rgb(var(--fg) / 0.06)",
            color: canSimulate ? "var(--text-primary)" : "rgb(var(--fg) / 0.15)",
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

      {/* Spin card: the squad to pick the next player from */}
      {filledCount < SQUAD_SIZE && (
        <div style={{
          margin: "20px 20px 0", padding: "16px 18px", borderRadius: "18px",
          background: "rgb(var(--fg) / 0.03)", border: "1px solid rgb(var(--fg) / 0.08)",
          display: "flex", alignItems: "center", justifyContent: "space-between", gap: "12px",
          opacity: spinning ? 0.5 : 1, transition: "opacity 0.2s",
        }}>
          <div style={{ display: "flex", alignItems: "center", gap: "12px", minWidth: 0 }}>
            {spin && <SmallTeamBadge team={spin.team} />}
            <div style={{ minWidth: 0 }}>
              <div style={{ fontSize: "9px", fontWeight: 800, color: "var(--accent)", letterSpacing: "0.2em", textTransform: "uppercase", marginBottom: "4px" }}>
                PICK {filledCount + 1} OF {SQUAD_SIZE} · FROM
              </div>
              <div style={{
                fontSize: "19px", fontWeight: 800, fontFamily: "var(--font-display)",
                color: "var(--text-primary)", letterSpacing: "-0.02em", lineHeight: 1.2,
              }}>{spin && !spinning ? `${spin.teamName} ${spin.season}` : "Spinning…"}</div>
              {needed > 0 && needed >= SQUAD_SIZE - filledCount && (
                <div style={{ fontSize: "10px", color: "#38bdf8", fontWeight: 700, marginTop: "6px" }}>
                  Every pick left has to fill a squad rule
                </div>
              )}
            </div>
          </div>
          <button onClick={handleSkip} disabled={skipsLeft === 0 || spinning} style={{
            padding: "10px 14px", borderRadius: "12px", flexShrink: 0,
            background: "rgb(var(--fg) / 0.04)", border: "1px solid rgb(var(--fg) / 0.08)",
            color: skipsLeft ? "rgb(var(--fg) / 0.6)" : "rgb(var(--fg) / 0.15)",
            fontSize: "11px", fontWeight: 700,
            cursor: skipsLeft && !spinning ? "pointer" : "default",
          }}>⏭ Skip team ({skipsLeft})</button>
        </div>
      )}

      {/* Squad table */}
      {spin && filledCount < SQUAD_SIZE && (
        <div style={{ margin: "16px 20px 0" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "10px" }}>
            <div style={{ width: "2px", height: "12px", background: "var(--accent)" }} />
            <h3 style={{ fontSize: "12px", fontWeight: 900, color: "var(--text-primary)", textTransform: "uppercase", letterSpacing: "0.12em", margin: 0 }}>
              Squad
            </h3>
            <span style={{ fontSize: "10px", color: "rgb(var(--fg) / 0.2)", fontWeight: 700 }}>
              {sortedPlayers.length} players · stats from IPL {spin.season}
            </span>
          </div>

          {/* Table header */}
          <div style={{
            display: "grid",
            gridTemplateColumns: "1fr 46px 42px 46px 38px 42px 34px",
            padding: "8px 10px", borderRadius: "10px 10px 0 0",
            background: "rgb(var(--fg) / 0.03)",
            borderBottom: "1px solid rgb(var(--fg) / 0.06)",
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
                  color: sortKey === key ? "var(--accent)" : "rgb(var(--fg) / 0.3)",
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
              const canAdd = !spinning && canPick(picks, player);
              return (
                <div
                  key={player.name}
                  style={{
                    display: "grid",
                    gridTemplateColumns: "1fr 46px 42px 46px 38px 42px 34px",
                    padding: "10px 10px", alignItems: "center",
                    borderBottom: "1px solid rgb(var(--fg) / 0.03)",
                    transition: "background 0.15s",
                    cursor: canAdd ? "pointer" : "default",
                    opacity: canAdd ? 1 : 0.4,
                    background: pending?.name === player.name ? "color-mix(in srgb, var(--accent) 10%, transparent)" : "transparent",
                  }}
                  onClick={() => canAdd && selectPlayer(player)}
                  onMouseEnter={e => { if (canAdd) e.currentTarget.style.background = "color-mix(in srgb, var(--accent) 4%, transparent)"; }}
                  onMouseLeave={e => { e.currentTarget.style.background = pending?.name === player.name ? "color-mix(in srgb, var(--accent) 10%, transparent)" : "transparent"; }}
                >
                  {/* Name + tags */}
                  <div style={{ display: "flex", flexDirection: "column", gap: "3px", minWidth: 0 }}>
                    <span style={{
                      fontSize: "11px", fontWeight: 700, color: "var(--text-primary)",
                      overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap",
                    }}>{player.name}</span>
                    <PlayerTags player={player} />
                  </div>

                  {/* Stats */}
                  <span style={{ fontSize: "11px", fontWeight: 700, color: "rgb(var(--fg) / 0.7)", textAlign: "center", fontVariantNumeric: "tabular-nums" }}>
                    {player.runs}
                  </span>
                  <span style={{ fontSize: "11px", fontWeight: 600, color: "rgb(var(--fg) / 0.5)", textAlign: "center", fontVariantNumeric: "tabular-nums" }}>
                    {player.battingAvg.toFixed(1)}
                  </span>
                  <span style={{
                    fontSize: "11px", fontWeight: 700, textAlign: "center", fontVariantNumeric: "tabular-nums",
                    color: player.strikeRate >= 150 ? "#4ade80" : player.strikeRate >= 130 ? "rgb(var(--fg) / 0.7)" : "rgb(var(--fg) / 0.4)",
                  }}>
                    {player.strikeRate.toFixed(1)}
                  </span>
                  <span style={{ fontSize: "11px", fontWeight: 700, color: player.wickets >= 15 ? "#60a5fa" : "rgb(var(--fg) / 0.4)", textAlign: "center" }}>
                    {player.wickets || "—"}
                  </span>
                  <span style={{
                    fontSize: "11px", fontWeight: 600, textAlign: "center", fontVariantNumeric: "tabular-nums",
                    color: player.economy > 0 && player.economy <= 7.5 ? "#4ade80" : "rgb(var(--fg) / 0.4)",
                  }}>
                    {player.economy > 0 ? player.economy.toFixed(1) : "—"}
                  </span>

                  {/* Add button */}
                  <div style={{ display: "flex", justifyContent: "center" }}>
                    <button
                      disabled={!canAdd}
                      onClick={(e) => { e.stopPropagation(); if (canAdd) selectPlayer(player); }}
                      style={{
                        width: "26px", height: "26px", borderRadius: "8px",
                        background: canAdd ? "var(--accent)" : "rgb(var(--fg) / 0.03)",
                        border: "none",
                        color: canAdd ? "var(--on-accent)" : "rgb(var(--fg) / 0.1)",
                        fontSize: "14px", fontWeight: 700,
                        cursor: canAdd ? "pointer" : "default",
                        display: "flex", alignItems: "center", justifyContent: "center",
                      }}
                    >{pending?.name === player.name ? "✓" : "+"}</button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      <BottomNav active="unbeaten" />
    </div>
  );
}
