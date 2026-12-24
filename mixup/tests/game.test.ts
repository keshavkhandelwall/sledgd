// Rules, answer checking and the question bank. Run: npm test (Node 22 reads TypeScript directly)
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import test from "node:test";
import { WORD_PROMPTS } from "../../stumpd-backend/services/longshotWords.js";
import { RUNS, scoreRound, validVisitor, cleanName, nameError } from "../src/shared/game.ts";
import { PlayerIndex, judgeWord, near, wordKey, wordTier, type PlayerRow } from "../src/shared/match.ts";

const BANK = new URL("../public/_bank/", import.meta.url);
const read = (name: string) => JSON.parse(readFileSync(new URL(name, BANK), "utf8"));
const players: PlayerRow[] = read("players.json");
const index: [number, number, string, string, number, number, number][] = read("index.json");
const prompts: Record<string, { t: string; a: [number, number][] }> = Object.assign({}, ...readdirSync(BANK).filter(f => f.startsWith("prompts-")).map(read));
const P = new PlayerIndex(players);
const byText = (t: string) => Object.values(prompts).find(p => p.t === t)!;
const answers = (t: string) => new Map(byText(t).a);

test("over 10,000 prompts, each with at least eight answers and sensible grades", () => {
  const total = index.length + WORD_PROMPTS.length;
  assert.ok(total >= 10_000, `only ${total}`);
  assert.equal(Object.keys(prompts).length, index.length);
  for (const [id, , , , , size] of index) {
    const p = prompts[id];
    assert.equal(p.a.length, size);
    assert.ok(size >= 8, p.t);
    assert.equal(p.a[0][1], 0, `the best-known answer to "${p.t}" should be a single`);
    assert.ok(p.a.every(([who, tier]) => players[who] && tier >= 0 && tier <= 4), p.t);
    assert.equal(new Set(p.a.map(a => a[0])).size, p.a.length, `duplicate answer in "${p.t}"`);
  }
  assert.equal(new Set(index.map(r => r[0])).size, index.length);
  assert.equal(new Set(Object.values(prompts).map(p => p.t)).size, index.length, "two prompts with the same words");
});

test("most games draw from well-known prompts: a good share of every kind, all with plenty of answers", () => {
  const known = index.filter(r => r[6] === 1);
  assert.ok(known.length >= 2000, `only ${known.length} well-known prompts`);
  for (const pack of ["stars", "ipl", "nations", "cups", "grounds", "leagues"]) assert.ok(known.filter(r => r[2] === pack).length >= 100, pack);
  assert.ok(known.filter(r => r[4] === 1).length >= 100, "women's");
  assert.ok(known.every(r => r[5] >= 15));
  assert.ok(!known.some(r => r[3] === "caughtBy"), "nobody's first game should be about who caught whom");
  const text = (r: (typeof index)[number]) => prompts[r[0]].t;
  assert.ok(known.some(r => text(r) === "Played for India at the 2011 World Cup"));
});

test("names: full, scorecard, surname, nickname, one slip, and initials", () => {
  const wc = answers("Played for India at the 2011 World Cup");
  const find = (g: string, a = new Map<number, number>()) => { const id = P.find(g, a); return id === null ? null : players[id][0]; };
  assert.equal(find("Virat Kohli"), "Virat Kohli");
  assert.equal(find("V Kohli"), "Virat Kohli");
  assert.equal(find("kohli"), "Virat Kohli");
  assert.equal(find("Virat Kolhi"), "Virat Kohli");
  assert.equal(find("msd"), "MS Dhoni");
  assert.equal(find("de villiers"), "AB de Villiers");
  assert.equal(find("Rohit"), "Rohit Sharma");
  assert.equal(find("zz"), null);
  assert.equal(find("qwertyuiop"), null);
  // "Singh" means whichever Singh answers the prompt
  const right = P.judge("Singh", wc);
  assert.equal(right.status, "right");
  assert.ok(right.status === "right" && wc.has(Number(right.key.slice(1))));
  assert.equal(P.judge("Jasprit Bumrah", wc).status, "wrong");
  assert.equal(P.judge("constructor", wc).status, "unknown");
});

test("well-known facts come out right", () => {
  const has = (t: string, name: string) => byText(t).a.some(([id]) => players[id][0] === name);
  assert.ok(has("Played for both CSK and MI", "Harbhajan Singh"));
  assert.ok(!has("Played for both CSK and MI", "Virat Kohli"));
  assert.ok(has("Played for India at the 2011 World Cup", "Sachin Tendulkar"));
  assert.ok(has("Scored a fifty for India against Pakistan in an ODI", "Virat Kohli"));
  assert.ok(has("Has won the IPL", "MS Dhoni"));
  assert.ok(has("Has won the IPL", "Virat Kohli"), "RCB won in 2025");
  assert.ok(!has("Has won the IPL", "AB de Villiers"));
  assert.ok(has("Played for RCB", "AB de Villiers"));
  assert.ok(has("Played a Test at Lord's", "Joe Root"));
});

test("fun facts: odd moments from the scorecards and lives off the field", () => {
  const has = (t: string, name: string) => byText(t)?.a.some(([id]) => players[id][0] === name);
  assert.ok(has("Hit four or more sixes in one over in an international", "Yuvraj Singh"), "six sixes off Broad, 2007");
  assert.ok(has("Took a hat-trick in the IPL", "Rohit Sharma"), "for Deccan Chargers, 2009");
  assert.ok(has("Took a hat-trick in an international", "Jasprit Bumrah"), "Kingston Test, 2019");
  assert.ok(has("Hit the winning runs with a six in an international", "MS Dhoni"), "Wankhede, 2011");
  assert.ok(has("Played international cricket for England but was born in another country", "Kevin Pietersen"));
  assert.ok(!has("Played international cricket for Ireland but was born in another country", "Andy Balbirnie"), "born in Dublin");
  assert.ok(has("Is married to an actor, model or TV presenter", "Virat Kohli"));
  assert.ok(has("Their father also played top-level cricket", "Stuart Broad"));
  assert.ok(has("Went into politics", "Gautam Gambhir"));
  const fun = index.filter(r => r[2] === "fun");
  assert.ok(fun.length >= 150, `only ${fun.length} fun prompts`);
  assert.ok(fun.filter(r => r[6]).length >= 50, "fun prompts should turn up in ordinary games");
});

test("countries: who won what, knockouts and upsets, in any common spelling", () => {
  const teams: { t: string; a: string[][] }[] = read("teams.json");
  const winners = (t: string) => new Set(teams.find(p => p.t === t)?.a.map(a => a[0]));
  assert.deepEqual(winners("Has won the men's ODI World Cup"), new Set(["Australia", "India", "England", "Pakistan", "Sri Lanka", "West Indies"]));
  assert.deepEqual(winners("Has won the World Test Championship"), new Set(["New Zealand", "Australia", "South Africa"]));
  assert.ok(winners("Has won the Champions Trophy").has("West Indies"), "2004");
  assert.ok(winners("Has won the Women's T20 World Cup").has("England"), "2009, before the records here");
  assert.ok(winners("Has beaten India at a men's World Cup (ODI or T20) since 2003").has("Bangladesh"), "Port of Spain, 2007");
  assert.ok(winners("Beat a Test-playing country at a men's World Cup (ODI or T20) without having Test status, since 2003").has("Ireland"), "Bengaluru, 2011");
  assert.ok(winners("Has beaten England at a men's World Cup (ODI or T20) since 2003").has("Afghanistan"), "Delhi, 2023: added by hand");
  assert.ok(winners("Was knocked out in a men's T20 World Cup semi-final").has("Afghanistan"));
  assert.ok(teams.length >= 60);
  const odi = teams.find(p => p.t === "Has won the men's ODI World Cup")!;
  const answers = odi.a.map(([name, ...also], i) => ({ name, fame: 1 - i / 10, keys: [name, ...also].map(wordKey), phrases: [] }));
  for (const [typed, want] of [["windies", "West Indies"], ["SL", "Sri Lanka"], ["ind", "India"], ["Aussies", "Australia"], ["Pakistan", "Pakistan"], ["Englnd", "England"]] as const) {
    const v = judgeWord(answers, false, typed);
    assert.ok(v.status === "right" && v.name === want, `${typed} -> ${JSON.stringify(v)}`);
  }
  assert.notEqual(judgeWord(answers, false, "New Zealand").status, "right");
});

test("word prompts take spellings, slips and answers inside a sentence", () => {
  const fielding = WORD_PROMPTS.find(w => w.text === "A fielding position")!;
  assert.equal(judgeWord(fielding.answers, fielding.loose, "Slip").status, "right");
  assert.equal(judgeWord(fielding.answers, fielding.loose, "second slip").status, "right");
  assert.equal(judgeWord(fielding.answers, fielding.loose, "mid-off").status, "right");
  assert.equal(judgeWord(fielding.answers, fielding.loose, "silly mid on").status, "right");
  assert.equal(judgeWord(fielding.answers, fielding.loose, "goalkeeper").status, "unknown");
  assert.equal(wordTier(0, 50), 0);
  assert.equal(wordTier(49, 50), 4);
  assert.ok(near("pietersen", "peitersen") && !near("root", "rook"));
});

test("a mix-up runs out everyone who gave the answer", () => {
  const g = (key: string, tier: number) => ({ key, name: key, tier });
  const scored = scoreRound({ a: [g("p1", 0), g("p2", 4)], b: [g("p1", 0), g("p3", 2)], c: [g("p2", 4)] }, { a: "Asha", b: "Ravi", c: "Meera" });
  assert.deepEqual(scored.a.map(x => [x.runs, x.mixup]), [[0, ["Ravi"]], [0, ["Meera"]]]);
  assert.deepEqual(scored.b.map(x => x.runs), [0, 3]);
  assert.deepEqual(scored.c.map(x => [x.runs, x.mixup]), [[0, ["Asha"]]]);
  assert.deepEqual([...RUNS], [1, 2, 3, 4, 6]);
});

test("names and visitors", () => {
  assert.ok(validVisitor(crypto.randomUUID()) && !validVisitor("x") && !validVisitor({ $ne: 1 }));
  assert.equal(cleanName("  Asha\u0000 K "), "Asha K");
  assert.equal(nameError(""), "Enter a name");
  assert.equal(nameError("x".repeat(21)), "Keep your name to 20 letters");
});
