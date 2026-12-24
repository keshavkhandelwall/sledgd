import { useCallback, useEffect, useRef, useState } from "react";
import type { CSSProperties, ReactNode } from "react";
import { useNavigate, useParams } from "react-router-dom";
import CricketCanvas from "../components/CricketCanvas";
import { TeamBadge } from "../components/cricket";
import * as E from "../game/engine";
import type { BowlPlan, Dir, FieldName, Fielder, MatchState, Mode, Outcome, Scenario } from "../game/engine";
import { HIT_MS, RUN_UP, arrival, meterAt } from "../game/scene";
import type { Scene } from "../game/scene";
import { recordResult } from "../game/progress";
import { SCENARIOS, scenarioById, scenarioOfTheDay } from "../game/scenarios";
import NotFound from "./NotFound";
import { Stars } from "./Play";

const rng = Math.random;
type Phase = "brief" | "ready" | "meter" | "live" | "over";

const MODES: { id: Mode; label: string }[] = [{ id: "defend", label: "Defend" }, { id: "ground", label: "Along the ground" }, { id: "loft", label: "In the air" }];
const BOWL_FIELDS: { id: FieldName; label: string }[] = [{ id: "attack", label: "Attack" }, { id: "balanced", label: "Balanced" }, { id: "spread", label: "Protect" }];
const LENGTH_LABEL = { short: "Short", good: "Good", full: "Full", yorker: "Yorker" };
const LINE_LABEL = { leg: "Leg", middle: "Middle", off: "Off" };

function describe(out: Outcome, taken: number, batting: boolean): { title: string; detail: string } {
  const timing = !batting || out.timing === "none" ? "" : out.timing === "perfect" ? "Perfect timing. " : `${out.timing === "good" ? "Slightly" : "Too"} ${out.early ? "early" : "late"}. `;
  const refused = taken < out.runs ? " You turned down the single." : "";
  const to = out.fielder ? ` to ${out.fielder}` : "";
  if (out.wide) return { title: "Wide", detail: "One extra, and it has to be bowled again." };
  if (out.how === "bowled") return { title: "Bowled!", detail: batting ? (out.timing === "none" ? "You left a straight one." : timing + "It hit the stumps.") : "Straight through the gate." };
  if (out.how === "lbw") return { title: "LBW!", detail: `${timing}Hit on the pad in front.` };
  if (out.how === "caught") return { title: "Caught!", detail: `${timing}Straight to ${out.fielder}.` };
  if (out.runs === 6) return { title: "Six!", detail: `${timing}Into the crowd.` };
  if (out.runs === 4) return { title: "Four!", detail: out.timing === "poor" ? "A thick edge runs away. They all count." : `${timing}Through the gap.` };
  if (out.how === "left") return { title: "Left alone", detail: "Through to the keeper." };
  if (out.how === "beaten") return { title: "Beaten", detail: `${timing}Past the bat.` };
  if (taken > 0) return { title: taken === 1 ? "One run" : `${taken} runs`, detail: timing + (out.how === "stopped" ? `Fielded${to ? to.replace(" to ", " by ") : ""}.` : "Placed into space.") };
  return { title: "No run", detail: (timing + (out.how === "blocked" ? "Solid block." : `Straight${to || " back down the pitch"}.`)) + refused };
}

export default function ScenarioGame() {
  const s = scenarioById(useParams().id);
  return s ? <Game key={s.id} s={s} /> : <NotFound />;
}

function Game({ s }: { s: Scenario }) {
  const navigate = useNavigate();
  const batting = E.youBat(s);
  const [phase, setPhase] = useState<Phase>("brief");
  const [st, setSt] = useState<MatchState>(E.newMatch);
  const [scene, setScene] = useState<Scene>({ kind: "field" });
  const [say, setSay] = useState<{ title: string; detail: string } | null>(null);
  const [balls, setBalls] = useState<string[]>([]);
  // Batting choices
  const [mode, setMode] = useState<Mode>(s.goal === "survive" ? "defend" : "ground");
  const [keep, setKeep] = useState(true);
  // Bowling choices
  const [plan, setPlan] = useState<BowlPlan>({ line: "middle", length: "good", slower: false });
  const [fieldName, setFieldName] = useState<FieldName>(s.fields[0]);
  const [meter, setMeter] = useState<{ since: number; stopped?: number }>();
  const history = useRef<BowlPlan[]>([]);
  const timers = useRef<number[]>([]);
  const answered = useRef(false);
  // The field for the ball in play, so it doesn't reshuffle while that ball is still being shown
  const [ballField, setBallField] = useState<Fielder[]>([]);

  const field = E.fieldOf(batting ? s.fields[Math.floor(st.balls / 6) % s.fields.length] : fieldName);
  const striker = s.batters[st.striker], partner = s.batters[st.nonStriker];
  const shielding = batting && !!striker && !!partner && striker.skill - partner.skill > 0.25;
  const daily = scenarioOfTheDay().id === s.id;

  const later = (fn: () => void, ms: number) => { timers.current.push(window.setTimeout(fn, Math.max(0, ms))); };
  const clearTimers = () => { timers.current.forEach(clearTimeout); timers.current = []; };
  useEffect(() => clearTimers, []);

  function restart() {
    clearTimers(); history.current = [];
    setSt(E.newMatch()); setBalls([]); setSay(null); setMeter(undefined); setScene({ kind: "field" }); setPhase("ready");
  }

  /** Score the ball, show what happened, then hand control back. */
  const settle = useCallback((raw: Outcome, keepStrike: boolean, at: number) => {
    const taken = raw.wide ? 0 : E.runsTaken(s, st, raw, keepStrike);
    const out = { ...raw, runs: taken };
    const next = E.applyBall(s, st, out);
    const offBat = out.d > 0;
    later(() => {
      if (offBat) setScene({ kind: "result", start: performance.now(), out });
      later(() => {
        setSay(describe(raw, taken, batting));
        setSt(next);
        setBalls(b => [...b, out.wide ? "wd" : out.wicket ? "W" : String(taken)]);
        later(() => {
          setMeter(undefined);
          if (E.status(s, next) === "playing") { setScene({ kind: "field" }); setPhase("ready"); }
          else { recordResult(s.id, E.starsFor(s, next), daily); setPhase("over"); }
        }, 1250);
      }, offBat ? HIT_MS : 150);
    }, at - performance.now());
  }, [s, st, batting, daily]);

  // ── Batting ──
  function faceBall() {
    const ball = E.bowlDelivery(s, rng), start = performance.now() + 80;
    const next: Scene = { kind: "ball", start, ball };
    answered.current = false; setBallField(field);
    setSay(null); setScene(next); setPhase("live");
    // No swing by the time it has gone past means you left it
    later(() => {
      if (answered.current) return;
      answered.current = true;
      settle(E.resolveShot(ball, null, 100, field, rng), false, performance.now());
    }, arrival(next) + 260 - performance.now());
  }
  function swing(dir: Dir, stamp: number) {
    if (phase !== "live" || !batting || answered.current || scene.kind !== "ball") return;
    const now = performance.now();
    // The browser's own timestamp for the tap is fairer than when our code got to run
    const at = stamp > 0 && stamp <= now && now - stamp < 250 ? stamp : now;
    if (at < scene.start + RUN_UP) return; // not bowled yet
    answered.current = true;
    const out = E.resolveShot(scene.ball, { dir, mode, err: at - arrival(scene) }, E.windowFor(striker.skill, s.level), field, rng);
    setScene({ ...scene, swing: { at, dir } });
    settle(out, keep && shielding, Math.max(arrival(scene) + 90, at + 130));
  }

  // ── Bowling ──
  function runIn() { setSay(null); setMeter({ since: performance.now() }); setPhase("meter"); }
  function release() {
    if (phase !== "meter" || !meter) return;
    const start = performance.now(), stopped = meterAt(meter.since, start);
    const { ball, wide, accuracy } = E.bowlPlan(plan, stopped, s.style, rng);
    const shot = wide ? null : E.batterShot(s, st, ball, history.current, accuracy, field, rng);
    const out: Outcome = wide
      ? { runs: 0, wicket: false, wide: true, how: "wide", timing: "none", early: false, a: 0, d: 0, air: false }
      : E.resolveShot(ball, shot, E.windowFor(striker.skill, 2), field, rng);
    history.current.push(plan); setBallField(field);
    const ballScene: Extract<Scene, { kind: "ball" }> = { kind: "ball", start, ball: wide ? { ...ball, line: "off", move: 2.2 } : ball };
    const hitAt = arrival(ballScene);
    if (shot) ballScene.swing = { at: hitAt - 90 + (out.d > 0 ? 0 : Math.max(-160, Math.min(160, shot.err))), dir: shot.dir };
    setMeter(undefined); setScene(ballScene); setPhase("live");
    settle(out, false, hitAt + 90);
  }

  // Leaving the tab mid-ball would cost a wicket nobody saw, so bowl that one again
  useEffect(() => {
    const onHide = () => {
      if (!document.hidden) return;
      if ((phase === "live" && batting && !answered.current) || phase === "meter") {
        clearTimers(); answered.current = true; setMeter(undefined); setScene({ kind: "field" }); setPhase("ready");
      }
    };
    document.addEventListener("visibilitychange", onHide);
    return () => document.removeEventListener("visibilitychange", onHide);
  }, [phase, batting]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat) return;
      const dir = ({ ArrowLeft: "leg", ArrowUp: "straight", ArrowRight: "off" } as Record<string, Dir>)[e.key];
      const space = e.key === " ";
      if (!dir && !space) return;
      if (phase === "live" && batting) { e.preventDefault(); swing(dir ?? "straight", e.timeStamp); }
      else if (space && phase === "ready") { e.preventDefault(); if (batting) faceBall(); else runIn(); }
      else if (space && phase === "meter") { e.preventDefault(); release(); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const result = E.status(s, st), stars = E.starsFor(s, st);

  return (
    <div style={{ minHeight: "100vh", background: "var(--page-bg)", color: "var(--text-primary)", fontFamily: "var(--font-main)", paddingBottom: 28 }}>
      <div style={{ maxWidth: 440, margin: "0 auto", padding: "0 16px" }}>
        <header style={{ display: "flex", alignItems: "center", gap: 12, height: 54 }}>
          <button onClick={() => navigate("/play")} style={{ background: "none", border: "none", color: "var(--text-secondary)", fontSize: 14, fontWeight: 700, cursor: "pointer", padding: "10px 0" }}>← Back</button>
          <span style={{ fontFamily: "var(--font-display)", fontWeight: 800, fontSize: 16, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{s.title}</span>
        </header>

        {phase === "brief" ? <Brief s={s} daily={daily} onStart={() => setPhase("ready")} /> : (
          <>
            <Scoreboard s={s} st={st} balls={balls} />

            <div style={{ position: "relative" }}
              onPointerDown={e => { if (phase === "meter") { e.preventDefault(); release(); } }}>
              <CricketCanvas scene={scene} field={phase === "live" || phase === "over" ? ballField : field} meter={meter} target={!batting && scene.kind === "ball" ? plan : undefined} />
              {say && phase !== "over" && (
                <div role="status" style={{ position: "absolute", left: 12, top: 12, maxWidth: "62%", background: "rgba(8,14,11,0.86)", color: "#fff", borderRadius: 12, padding: "9px 13px" }}>
                  <div style={{ fontFamily: "var(--font-display)", fontSize: 20, fontWeight: 800 }}>{say.title}</div>
                  <div style={{ fontSize: 12, color: "rgba(255,255,255,0.8)", lineHeight: 1.4 }}>{say.detail}</div>
                </div>
              )}
              {phase === "over" && <Result s={s} st={st} result={result} stars={stars} onAgain={restart} />}
            </div>

            {phase !== "over" && batting && (
              <Controls>
                <Choices label="Shot" options={MODES} value={mode} onChange={setMode} />
                {phase === "live" ? (
                  <div style={{ display: "flex", gap: 8 }}>
                    {(mode === "defend" ? [["straight", "Block"]] as const : [["leg", "Leg side"], ["straight", "Straight"], ["off", "Off side"]] as const).map(([dir, label]) => (
                      <button key={dir} onPointerDown={e => { e.preventDefault(); swing(dir, e.timeStamp); }} style={{ ...primary, flex: 1, flexShrink: 1, height: 76 }}>{label}</button>
                    ))}
                  </div>
                ) : <button onClick={faceBall} style={{ ...primary, height: 76 }}>Face the ball</button>}
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", minHeight: 34, fontSize: 12, color: "var(--text-secondary)" }}>
                  <span>On strike: <b style={{ color: "var(--text-primary)" }}>{striker?.name}</b></span>
                  {shielding && (
                    <button aria-pressed={keep} onClick={() => setKeep(!keep)} disabled={phase === "live"} style={{ ...chip(keep), padding: "8px 12px" }}>
                      {keep ? "Turning down singles" : "Taking every run"}
                    </button>
                  )}
                </div>
              </Controls>
            )}

            {phase !== "over" && !batting && (
              <Controls>
                {phase === "ready" ? (
                  <>
                    <div style={{ display: "grid", gridTemplateColumns: "56px repeat(3, 1fr)", gap: 5, alignItems: "center" }}>
                      {E.LENGTHS.flatMap(length => [
                        <span key={length} style={{ fontSize: 11, fontWeight: 700, color: "var(--text-secondary)" }}>{LENGTH_LABEL[length]}</span>,
                        ...E.LINES.map(line => {
                          const on = plan.line === line && plan.length === length;
                          return <button key={length + line} aria-pressed={on} aria-label={`${LENGTH_LABEL[length]}, ${LINE_LABEL[line]}`} onClick={() => setPlan({ ...plan, line, length })} style={{ ...chip(on), height: 36, padding: 0 }}>{LINE_LABEL[line]}</button>;
                        }),
                      ])}
                    </div>
                    <Choices label="Pace" options={[{ id: "q", label: "Normal" }, { id: "s", label: "Slower ball" }]} value={plan.slower ? "s" : "q"} onChange={v => setPlan({ ...plan, slower: v === "s" })} />
                    <Choices label="Field" options={BOWL_FIELDS} value={fieldName} onChange={setFieldName} />
                    <button onClick={runIn} style={{ ...primary, height: 58, position: "sticky", bottom: 12, boxShadow: "0 0 0 8px var(--bg-base, #0b0c10)" }}>Run in</button>
                  </>
                ) : phase === "meter"
                  ? <button onPointerDown={e => { e.preventDefault(); release(); }} style={{ ...primary, height: 150, fontSize: 17 }}>Tap in the green to bowl</button>
                  : <div style={{ height: 150, display: "grid", placeItems: "center", color: "var(--text-muted)", fontSize: 13, textAlign: "center" }}>{LENGTH_LABEL[plan.length]} ball on {LINE_LABEL[plan.line].toLowerCase()}{plan.slower ? ", slower" : ""}</div>}
              </Controls>
            )}
          </>
        )}
      </div>
    </div>
  );
}

const primary: CSSProperties = {
  width: "100%", flexShrink: 0, border: "none", borderRadius: 16, background: "var(--accent)", color: "var(--on-accent)", fontFamily: "var(--font-main)",
  fontSize: 15, fontWeight: 800, cursor: "pointer", touchAction: "none", userSelect: "none", WebkitUserSelect: "none",
};
const chip = (on: boolean): CSSProperties => ({
  borderRadius: 10, border: `1px solid ${on ? "var(--accent)" : "var(--border-strong)"}`, background: on ? "var(--accent-dim)" : "transparent",
  color: on ? "var(--accent)" : "var(--text-secondary)", fontFamily: "var(--font-main)", fontSize: 12, fontWeight: 700, cursor: "pointer", touchAction: "manipulation",
});

const Controls = ({ children }: { children: ReactNode }) => <div style={{ display: "flex", flexDirection: "column", gap: 10, marginTop: 12 }}>{children}</div>;

function Choices<T extends string>({ label, options, value, onChange }: { label: string; options: { id: T; label: string }[]; value: T; onChange: (v: T) => void }) {
  return (
    <div role="group" aria-label={label} style={{ display: "flex", gap: 6 }}>
      {options.map(o => <button key={o.id} aria-pressed={o.id === value} onClick={() => onChange(o.id)} style={{ ...chip(o.id === value), flex: 1, height: 40, padding: "0 4px" }}>{o.label}</button>)}
    </div>
  );
}

function Scoreboard({ s, st, balls }: { s: Scenario; st: MatchState; balls: string[] }) {
  const left = s.balls - st.balls, wkts = Math.max(0, s.wickets - st.wkts);
  const big = s.goal === "survive" ? { n: left, label: left === 1 ? "ball to survive" : "balls to survive" }
    : s.goal === "bowlout" ? { n: wkts, label: wkts === 1 ? "wicket needed" : "wickets needed" }
    : { n: Math.max(0, s.runs! - st.runs), label: E.youBat(s) ? `needed off ${left}` : `they need, off ${left}` };
  const small = s.goal === "survive" ? `${wkts} wkt${wkts === 1 ? "" : "s"} left · ${st.runs} scored`
    : s.goal === "bowlout" ? `${E.plural(left, "ball")} left${s.runs ? ` · they need ${Math.max(0, s.runs - st.runs)}` : ""}`
    : `${wkts} wkt${wkts === 1 ? "" : "s"} left`;
  return (
    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, marginBottom: 10 }}>
      <div>
        <span style={{ fontFamily: "var(--font-display)", fontSize: 30, fontWeight: 800, lineHeight: 1 }}>{big.n}</span>{" "}
        <span style={{ fontSize: 13, fontWeight: 700 }}>{big.label}</span>
        <div style={{ fontSize: 12, color: "var(--text-secondary)", marginTop: 3 }}>{small}</div>
      </div>
      <div aria-label={`Last balls: ${balls.slice(-6).join(", ") || "none yet"}`} style={{ display: "flex", gap: 4 }}>
        {balls.slice(-6).map((b, i) => (
          <span key={balls.length + "-" + i} style={{
            width: 25, height: 25, borderRadius: "50%", display: "grid", placeItems: "center", fontSize: 11, fontWeight: 800,
            background: b === "W" ? "#b3362c" : b === "4" || b === "6" ? "var(--accent)" : "rgb(var(--fg) / 0.1)",
            color: b === "W" ? "#fff" : b === "4" || b === "6" ? "var(--on-accent)" : "var(--text-primary)",
          }}>{b}</span>
        ))}
      </div>
    </div>
  );
}

function Brief({ s, daily, onStart }: { s: Scenario; daily: boolean; onStart: () => void }) {
  const batting = E.youBat(s);
  const weak = s.weak && [s.weak.length && `${LENGTH_LABEL[s.weak.length].toLowerCase()} balls`, s.weak.line && `a ${s.weak.line} line`].filter(Boolean).join(" on ");
  const how = batting
    ? ["Check the field and pick a shot.", "When the ring closes on the bat, tap the side you want to hit. Early pulls it to leg, late slices it to off.",
      s.goal === "survive" ? "Not swinging leaves the ball. Safe if it's wide of the stumps, fatal if it isn't." : "In the air clears fielders but can be caught. Hit the gaps along the ground."]
    : ["Pick where to pitch it, the pace and the field.", "Tap Run in, then tap again when the marker is in the green.", "Mix it up. Bowl the same ball every time and they will be waiting for it."];
  return (
    <div style={{ paddingTop: 8 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 10, fontSize: 14, fontWeight: 700 }}>
        <TeamBadge teamName={s.you} size={36} /> {s.you} <span style={{ color: "var(--text-muted)", fontWeight: 600 }}>v</span> {s.them} <TeamBadge teamName={s.them} size={36} />
      </div>
      <h1 style={{ fontFamily: "var(--font-display)", fontSize: 32, lineHeight: 1.1, letterSpacing: "-0.03em", margin: "20px 0 10px" }}>{s.title}</h1>
      <p style={{ fontSize: 15, lineHeight: 1.6, color: "var(--text-secondary)", margin: "0 0 18px" }}>{s.story}</p>
      <div style={{ background: "var(--bg-card)", border: "1px solid var(--border)", borderRadius: 16, padding: 16 }}>
        <div style={{ fontSize: 12, color: "var(--text-secondary)" }}>You are {batting ? "batting" : "bowling"} for {s.you}</div>
        <div style={{ fontSize: 17, fontWeight: 800, margin: "4px 0 12px" }}>{E.goalText(s)}</div>
        {s.bonus.map((b, i) => <div key={i} style={{ fontSize: 13, color: "var(--text-secondary)", marginTop: 5 }}>Extra star: {E.bonusText(b)}</div>)}
        {weak && <div style={{ fontSize: 13, marginTop: 12 }}>Scouting report: they struggle with <b>{weak}</b>.</div>}
      </div>
      <h2 style={{ fontSize: 14, margin: "20px 0 8px" }}>How to play</h2>
      <ol style={{ margin: "0 0 22px", paddingLeft: 20, fontSize: 13, lineHeight: 1.6, color: "var(--text-secondary)" }}>{how.map(h => <li key={h}>{h}</li>)}</ol>
      <button onClick={onStart} style={{ ...primary, height: 58 }}>{batting ? "Walk out to bat" : "Take the ball"}</button>
      <p style={{ fontSize: 12, color: "var(--text-muted)", textAlign: "center" }}>{daily ? "Today's scenario. Finish it to keep your streak going." : "A made-up match. Any resemblance to a real collapse is a coincidence."}</p>
    </div>
  );
}

function Result({ s, st, result, stars, onAgain }: { s: Scenario; st: MatchState; result: E.Status; stars: number; onAgain: () => void }) {
  const navigate = useNavigate();
  const [shared, setShared] = useState("");
  const won = result === "won";
  const next = SCENARIOS[(SCENARIOS.findIndex(x => x.id === s.id) + 1) % SCENARIOS.length];
  const line = won
    ? s.goal === "chase" ? `${s.you} win with ${E.plural(s.balls - st.balls, "ball")} to spare.` : s.goal === "survive" ? "The match is saved. Shake hands." : `${s.you} win. They fell short.`
    : result === "tied" ? "Scores level. So close it hurts." : s.goal === "chase" && s.runs! - st.runs > 0 ? `${E.plural(s.runs! - st.runs, "run")} short.` : s.goal === "bowlout" && st.runs < (s.runs ?? Infinity) ? "They held on." : s.goal === "survive" ? `All out with ${E.plural(s.balls - st.balls, "ball")} left.` : `${s.them} got there.`;

  async function share() {
    const url = `${window.location.origin}/play/${s.id}`;
    const text = won ? `I won "${s.title}" with ${E.plural(stars, "star")} on Sledgd. ${E.goalText(s)}. Can you?` : `"${s.title}" on Sledgd beat me. ${E.goalText(s)}. Your turn.`;
    try {
      if (navigator.share) await navigator.share({ text, url });
      else { await navigator.clipboard.writeText(`${text}\n${url}`); setShared("Copied"); }
    } catch (e) { if ((e as Error).name !== "AbortError") setShared("Couldn't share"); }
  }
  const quiet: CSSProperties = { flex: 1, height: 44, borderRadius: 12, border: "1px solid rgba(255,255,255,0.35)", background: "transparent", color: "#fff", fontFamily: "var(--font-main)", fontSize: 13, fontWeight: 700, cursor: "pointer" };
  return (
    <div style={{ position: "absolute", inset: 0, borderRadius: 18, background: "rgba(6,12,9,0.9)", color: "#fff", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 8, padding: 20, textAlign: "center" }}>
      <div role="status" style={{ fontFamily: "var(--font-display)", fontSize: 34, fontWeight: 800, letterSpacing: "-0.03em" }}>{won ? "You did it" : result === "tied" ? "Tied" : "Not this time"}</div>
      <div style={{ fontSize: 14, color: "rgba(255,255,255,0.8)" }}>{line}</div>
      <Stars n={stars} size={30} />
      {won && <div style={{ fontSize: 12, lineHeight: 1.6, color: "rgba(255,255,255,0.75)" }}>{s.bonus.map((b, i) => <div key={i}>{E.bonusText(b)}: {E.bonusMet(b, s, st) ? "done" : "missed"}</div>)}</div>}
      <button onClick={onAgain} style={{ ...primary, height: 50, marginTop: 8 }}>{stars === 3 ? "Play again" : won ? "Go for three stars" : "Try again"}</button>
      <div style={{ display: "flex", gap: 8, width: "100%" }}>
        <button onClick={share} style={quiet}>{shared || "Challenge a friend"}</button>
        <button onClick={() => navigate(`/play/${next.id}`)} style={quiet}>Next scenario</button>
      </div>
    </div>
  );
}
