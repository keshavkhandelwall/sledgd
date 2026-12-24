// Rules and balance of the scenario game: npm run test:game
import { test } from "node:test";
import assert from "node:assert/strict";
import * as E from "../../src/game/engine.ts";
import { PACKS, SCENARIOS, dayNumber, scenarioOfTheDay } from "../../src/game/scenarios.ts";
import { PLAYERS, play, seeded, table } from "./balance.mjs";

const hit = (runs, extra = {}) => ({ runs, wicket: false, wide: false, how: "gap", timing: "good", early: false, a: 0, d: 0.5, air: false, ...extra });
const chase = SCENARIOS.find(s => s.id === "farm-the-strike"), defend = SCENARIOS.find(s => s.id === "world-final");
const survive = SCENARIOS.find(s => s.id === "bad-light"), bowlout = SCENARIOS.find(s => s.id === "last-man-shaking");
const after = (s, outs) => outs.reduce((st, o) => E.applyBall(s, st, o), E.newMatch());

test("scenarios are well formed", () => {
  assert.equal(new Set(SCENARIOS.map(s => s.id)).size, SCENARIOS.length);
  for (const s of SCENARIOS) {
    assert.ok(PACKS.some(p => p.id === s.pack), s.id);
    assert.equal(s.batters.length, s.wickets + 1, s.id);
    if (s.goal === "chase" || s.goal === "defend") assert.ok(s.runs > 0 && s.runs <= s.balls * 6, s.id);
    for (const b of s.bonus) assert.ok(!E.bonusText(b).includes("undefined"));
  }
});
test("every field has nine fielders plus keeper and bowler", () => {
  for (const name of Object.keys(E.FIELDS)) assert.equal(E.fieldOf(name).length, 11, name);
});
test("odd runs and the end of an over change the strike", () => {
  assert.equal(after(chase, [hit(1)]).striker, 1);
  assert.equal(after(chase, [hit(2)]).striker, 0);
  assert.equal(after(chase, Array(6).fill(hit(0))).striker, 1);
  assert.equal(after(chase, [...Array(5).fill(hit(0)), hit(1)]).striker, 0);
});
test("keeping strike refuses singles, except to keep it for the next over or to win", () => {
  const st = E.newMatch();
  assert.equal(E.runsTaken(chase, st, hit(1), true), 0);
  assert.equal(E.runsTaken(chase, st, hit(2), true), 2);
  assert.equal(E.runsTaken(chase, st, hit(1), false), 1);
  assert.equal(E.runsTaken(chase, { ...st, balls: 5 }, hit(1), true), 1);
  assert.equal(E.runsTaken(chase, { ...st, balls: 5 }, hit(2), true), 1);
  assert.equal(E.runsTaken(chase, { ...st, runs: chase.runs - 1 }, hit(1), true), 1);
});
test("a wide adds a run without using a ball", () => {
  const st = after(defend, [hit(0, { wide: true })]);
  assert.deepEqual([st.runs, st.balls], [1, 0]);
});
test("each goal is won, lost and tied correctly", () => {
  const base = E.newMatch(), at = (s, x) => E.status(s, { ...base, ...x });
  assert.equal(at(chase, { runs: chase.runs }), "won");
  assert.equal(at(chase, { wkts: 1 }), "lost");
  assert.equal(at(chase, { balls: chase.balls, runs: chase.runs - 1 }), "tied");
  assert.equal(at(survive, { balls: survive.balls, wkts: 1 }), "won");
  assert.equal(at(survive, { wkts: 2 }), "lost");
  assert.equal(at(defend, { balls: defend.balls, runs: 3 }), "won");
  assert.equal(at(defend, { runs: defend.runs }), "lost");
  assert.equal(at(bowlout, { wkts: 1 }), "won");
  assert.equal(at(bowlout, { balls: bowlout.balls }), "lost");
  assert.equal(at(bowlout, {}), "playing");
});
test("a well timed shot beats a badly timed one, and a straight ball missed can bowl you", () => {
  const ball = { line: "middle", length: "good", ms: 1300, move: 0, slower: false }, field = E.fieldOf("balanced");
  const score = err => { const r = seeded(7); let runs = 0, out = 0; for (let i = 0; i < 4000; i++) { const o = E.resolveShot(ball, { dir: "straight", mode: "ground", err }, 100, field, r); runs += o.runs; out += o.wicket; } return { runs: runs / 4000, out: out / 4000 }; };
  const perfect = score(0), good = score(80), poor = score(150), miss = score(400);
  assert.ok(perfect.runs > good.runs && good.runs > poor.runs, JSON.stringify({ perfect, good, poor }));
  assert.equal(perfect.out, 0);
  assert.ok(miss.out > 0.6);
});
test("the scenario of the day covers all scenarios before repeating", () => {
  const today = dayNumber();
  assert.equal(new Set(SCENARIOS.map((_, i) => scenarioOfTheDay(today + i).id)).size, SCENARIOS.length);
  assert.equal(dayNumber(Date.UTC(2026, 11, 21, 18, 29)) + 1, dayNumber(Date.UTC(2026, 11, 21, 18, 31))); // midnight IST
});
test("games always finish", () => {
  const r = seeded(3);
  for (const s of SCENARIOS) for (let i = 0; i < 200; i++) assert.notEqual(play(s, PLAYERS.beginner, r).result, "playing", s.id);
});
test("every scenario is winnable by a beginner, rewards skill and is never automatic at the hard level", () => {
  for (const row of table(800)) {
    assert.ok(row.beginner >= 5, `${row.id}: beginners win ${row.beginner}%`);
    assert.ok(row.expert >= 50, `${row.id}: experts win ${row.expert}%`);
    assert.ok(row.expert > row.beginner, row.id);
    if (row.level === 3) assert.ok(row.beginner <= 45, `${row.id}: too easy`);
  }
});
