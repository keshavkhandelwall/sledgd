// Plays every scenario many times with simulated players, to check that beginners win some,
// good players can win them all, and nobody wins the hard ones every time.
// Run it directly to print the table: node tests/game/balance.mjs
import * as E from "../../src/game/engine.ts";
import { SCENARIOS } from "../../src/game/scenarios.ts";

export function seeded(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ms: timing spread when batting. meter: spread when bowling. think: how often they choose sensibly.
export const PLAYERS = {
  beginner: { ms: 85, meter: 0.42, think: 0.35 },
  regular: { ms: 50, meter: 0.26, think: 0.7 },
  expert: { ms: 26, meter: 0.12, think: 1 },
};
const ANGLE = { off: 62, straight: 0, leg: -62 };

export function play(s, who, r) {
  let st = E.newMatch(), balls = 0;
  const history = [];
  while (E.status(s, st) === "playing" && balls++ < 200) {
    const man = s.batters[st.striker], smart = r() < who.think;
    const need = s.runs ? ((s.runs - st.runs) / (s.balls - st.balls)) * 6 : 0;
    if (E.youBat(s)) {
      const field = E.fieldOf(s.fields[Math.floor(st.balls / 6) % s.fields.length]);
      const ball = E.bowlDelivery(s, r);
      const mode = s.goal === "survive" ? (smart ? "defend" : "ground") : r() < Math.min(0.85, (need - 6) / 12) ? "loft" : "ground";
      const value = d => E.shotFit(ball, d, mode) * 3 - field.filter(p => Math.abs(p.a - ANGLE[d]) < 34).length * 0.25;
      const dir = smart ? ["off", "straight", "leg"].sort((a, b) => value(b) - value(a))[0] : ["off", "straight", "leg"][Math.floor(r() * 3)];
      const leave = s.goal === "survive" && smart && ball.line === "off";
      const out = E.resolveShot(ball, leave ? null : { dir, mode, err: E.gauss(r) * who.ms }, E.windowFor(man.skill, s.level), field, r);
      out.runs = E.runsTaken(s, st, out, smart && man.skill - s.batters[st.nonStriker].skill > 0.25);
      st = E.applyBall(s, st, out);
    } else {
      const last = history.at(-1);
      let plan = smart
        ? { line: s.weak?.line ?? "middle", length: s.weak?.length ?? "yorker", slower: r() < 0.3 }
        : { line: E.LINES[Math.floor(r() * 3)], length: E.LENGTHS[Math.floor(r() * 4)], slower: r() < 0.3 };
      if (smart && last && last.line === plan.line && last.length === plan.length) plan = { ...plan, line: r() < 0.5 ? "off" : "middle", slower: !last.slower };
      const field = E.fieldOf(!smart ? "balanced" : s.goal === "bowlout" ? "attack" : need > 8 ? "spread" : "balanced");
      const b = E.bowlPlan(plan, E.gauss(r) * who.meter, s.style, r);
      const out = b.wide
        ? { runs: 0, wicket: false, wide: true, how: "wide" }
        : E.resolveShot(b.ball, E.batterShot(s, st, b.ball, history, b.accuracy, field, r), E.windowFor(man.skill, 2), field, r);
      st = E.applyBall(s, st, out);
      history.push(plan);
    }
  }
  return { st, result: E.status(s, st), stars: E.starsFor(s, st) };
}

export function table(n = 1500) {
  return SCENARIOS.map(s => {
    const row = { id: s.id, goal: s.goal, level: s.level };
    for (const [name, who] of Object.entries(PLAYERS)) {
      const r = seeded(42);
      let won = 0, three = 0;
      for (let i = 0; i < n; i++) { const g = play(s, who, r); won += g.result === "won"; three += g.stars === 3; }
      row[name] = Math.round((won / n) * 100);
      if (name === "expert") row.threeStars = Math.round((three / n) * 100);
    }
    return row;
  });
}

if (process.argv[1]?.endsWith("balance.mjs")) console.table(table());
