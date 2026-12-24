// Long Shot: the answer book, reading names, scoring, and the real routes on an in-memory database.
import test, { after, before } from "node:test";
import assert from "node:assert/strict";
import * as L from "../../stumpd-backend/services/longshot.js";
import { startBackend } from "../auth/backend.mjs";
import { boardHeadline, challengeText, guestId, recentChallenge, rememberChallenge, longShotStreak, saveShots, shareText, suggest } from "../../src/game/longshot.ts";

const prompt = text => L.PROMPTS.find(p => p.text === text) ?? assert.fail(`no prompt: ${text}`);
const answers = text => prompt(text).ids.map(i => L.PLAYERS[i].name);
const find = (g, ids) => L.PLAYERS[L.findPlayer(g, ids)]?.name;
const today = L.dayNumber();

const has = (text, yes, no) => {
  const a = answers(text);
  for (const n of yes) assert.ok(a.includes(n), `${n} should answer "${text}"`);
  for (const n of no) assert.ok(!a.includes(n), `${n} should not answer "${text}"`);
};
test("the answer book agrees with well-known facts", () => {
  has("Won a World Cup final, 50-over or T20, men's or women's", ["MS Dhoni", "Ricky Ponting", "Ben Stokes", "Travis Head", "Rohit Sharma", "Harmanpreet Kaur"], ["Kane Williamson", "AB de Villiers", "Joe Root"].slice(0, 2));
  has("Lost a World Cup final, 50-over or T20", ["Kane Williamson", "Kumar Sangakkara", "Sachin Tendulkar"], ["AB de Villiers"]);
  has("Scored a double hundred in a men's Test", ["Virat Kohli", "Virender Sehwag"], ["Shikhar Dhawan", "Jasprit Bumrah"]);
  has("Scored a hundred in a T20 international (men's)", ["Rohit Sharma", "Virat Kohli", "Chris Gayle"], ["MS Dhoni"]);
  has("Took an international hat-trick", ["Lasith Malinga", "Brett Lee", "Mohammed Shami", "Irfan Pathan"], ["Virat Kohli"]);
  has("Hit four or more sixes in one international over", ["Yuvraj Singh", "Herschelle Gibbs", "Kieron Pollard"], ["Rahul Dravid"]);
  has("Bowled an over that went for 28 or more in an international", ["Stuart Broad", "Akila Dananjaya"], ["Glenn McGrath"]);
  has("Hit the winning runs with a six in an international", ["MS Dhoni"], ["Glenn McGrath"]);
  has("Got out to Joe Root's bowling in an international", ["Rohit Sharma"], ["Joe Root"]);
  has("Played for two different countries", ["Eoin Morgan", "Luke Ronchi"], ["Joe Root"]);
  has("Hit an IPL hundred", ["Virat Kohli", "Chris Gayle", "Brendon McCullum"], ["MS Dhoni", "Jasprit Bumrah"]);
  has("Loyal to one IPL team for 50 matches or more, and never played for another", ["Virat Kohli", "Jasprit Bumrah"], ["MS Dhoni"]);
});

test("every prompt has enough answers, all real, with no repeats and no emojis", () => {
  assert.ok(L.PROMPTS.length > 300);
  assert.equal(new Set(L.PROMPTS.map(p => p.text)).size, L.PROMPTS.length);
  for (const p of L.PROMPTS) {
    assert.ok(p.ids.length >= 10 && new Set(p.ids).size === p.ids.length, p.text);
    assert.ok(p.ids.every(i => L.ANSWERS[i]?.name), p.text);
    assert.ok(!/undefined|nan|\p{Extended_Pictographic}/iu.test(p.text), p.text);
  }
});

test("on the word lists every answer finds itself and no spelling belongs to two", () => {
  for (const p of L.PROMPTS.filter(p => p.type === "word")) {
    const owner = new Map();
    for (const id of p.ids) {
      assert.equal(L.findWord(p, L.ANSWERS[id].name), id, `${L.ANSWERS[id].name}: ${p.text}`);
      for (const k of L.ANSWERS[id].keys) { assert.ok(!owner.has(k), `"${k}" twice: ${p.text}`); owner.set(k, id); }
    }
  }
});

test("words are read the way people type them", () => {
  const word = (text, typed) => { const p = prompt(text); return L.ANSWERS[L.findWord(p, typed)]?.name; };
  for (const [text, typed, name] of [
    ["A fielding position", "Third Man", "Third Man"], ["A fielding position", "slips", "Slip"], ["A fielding position", "midwicket", "Midwicket"], ["A fielding position", "mid-wicket", "Midwicket"], ["A fielding position", "silly mid of", "Silly Mid Off"],
    ["A shot a batter can play", "a cover drive", "Cover Drive"], ["A shot a batter can play", "revers sweep", "Reverse Sweep"], ["A type of delivery", "Googly", "Googly"], ["A type of delivery", "no-ball", "No Ball"],
    ["An excuse for losing a match", "the umpire was awful", "Umpire"], ["An excuse for losing a match", "we lost the toss", "Toss"], ["A country that has played a men's T20 international", "United States", "USA"],
    ["A famous cricket ground", "Lord's", "Lord's"], ["A famous cricket ground", "Eden Gardens", "Eden Gardens"],
  ]) assert.equal(word(text, typed), name, typed);
  for (const typed of ["", "x", "qwerty", "constructor", "__proto__", "Atlantis"]) assert.equal(word("A country that has played a men's T20 international", typed), undefined, typed);
  assert.equal(word("A country that has played a men's T20 international", "Zambia"), "Zambia");
  assert.equal(word("A fielding position", "mid on"), "Mid On");
  assert.equal(word("A brand you'd see on a cricket bat", "SG"), "SG");
  assert.equal(word("A number that means something in cricket", "4"), "4");
  assert.equal(word("A number that means something in cricket", "99.94"), "99.94");
});

test("a day is an over of six, a real mix, the same for everyone, and nothing comes back within four weeks", () => {
  const used = new Map();
  for (let d = today; d < today + 400; d++) {
    const day = L.promptsFor(d), groups = day.map(p => p.group);
    assert.equal(new Set(day.map(p => p.text)).size, 6);
    assert.equal(groups.filter(g => g === "word").length, 3);
    assert.equal(new Set(groups).size, 4);
    assert.equal(day[0].type, "word");
    assert.ok(day.filter(p => p.kind === "country").length <= 2, `day ${d}: too many countries`);
    assert.deepEqual(L.promptsFor(d), day);
    for (const p of day) used.set(p.text, [...(used.get(p.text) ?? []), d]);
  }
  const gaps = [...used.values()].flatMap(ds => ds.slice(1).map((d, i) => d - ds[i]));
  assert.ok(Math.min(...gaps) >= 27, `a prompt came back after ${Math.min(...gaps)} days`);
  assert.equal(used.size, L.PROMPTS.length);
});

test("game 1 is 21 December 2026, turning over at midnight in India", () => {
  assert.equal(L.gameNumber(L.dayNumber(Date.parse("2026-12-20T18:30:00Z"))), 1);
  assert.equal(L.gameNumber(L.dayNumber(Date.parse("2026-12-20T18:29:59Z"))), 0);
});

test("names are read the way people type them", () => {
  for (const [typed, name] of [["virat kohli", "Virat Kohli"], ["V Kohli", "Virat Kohli"], ["KOHLI", "Virat Kohli"], ["Virat Kholi", "Virat Kohli"], ["J Bumrah", "Jasprit Bumrah"], ["bumrah ", "Jasprit Bumrah"],
    ["Tendulker", "Sachin Tendulkar"], ["sky", "Suryakumar Yadav"], ["Mohammad Shami", "Mohammed Shami"], ["de Villiers", "AB de Villiers"], ["A.B. de Villiers", "AB de Villiers"],
    ["Coulter Nile", "Nathan Coulter-Nile"], ["Sciver-Brunt", "Nat Sciver-Brunt"], ["Harmanpreet", "Harmanpreet Kaur"], ["Hasaranga", "Wanindu Hasaranga"]]) assert.equal(find(typed), name, typed);
  for (const junk of ["", "ab", "xyzzy", "asdf ghjk", "%$#!", "constructor", "__proto__"]) assert.equal(L.findPlayer(junk), null, junk);
});

test("every player can be found by the name we show for them", () => {
  const lost = L.PLAYERS.filter((p, i) => L.findPlayer(p.name, [i]) !== i || L.findPlayer(p.card, [i]) !== i);
  assert.deepEqual(lost.map(p => p.name), []);
});

test("a shared surname goes to someone who fits the prompt, but a full name is never swapped", () => {
  const out = prompt("Got Joe Root out in an international").ids;
  assert.equal(find("Sharma", out), "Ishant Sharma");
  assert.equal(find("Rohit Sharma", out), "Rohit Sharma");
});

test("rarer answers go further, always between 10 and 100 metres", () => {
  for (const p of L.PROMPTS) {
    const m = p.ids.map(id => L.metresFor(p, id));
    assert.equal(Math.min(...m), 10, p.text);
    assert.ok(Math.max(...m) <= 100 && Math.max(...m) >= 60, `${p.text}: longest ${Math.max(...m)}`);
  }
  const p = prompt("Scored a hundred in a T20 international (men's)"), a = p.ids[0], z = p.ids.at(-1);
  assert.ok(L.metresFor(p, z) > L.metresFor(p, a));
  // Real answers take over from our estimate
  const crowd = { [z]: 5000, [a]: 3 };
  assert.equal(L.metresFor(p, z, crowd), 10);
  assert.ok(L.metresFor(p, a, crowd) > 80);
});

test("on this device: suggestions, streak and the share text", () => {
  const store = {};
  globalThis.localStorage = { getItem: k => store[k] ?? null, setItem: (k, v) => { store[k] = v; } };
  assert.deepEqual(suggest(L.NAMES, "ko"), []);
  assert.equal(suggest(L.NAMES, "koh")[0], "Virat Kohli");
  assert.ok(!suggest(L.NAMES, "koh", ["Virat Kohli"]).includes("Virat Kohli"));
  assert.match(guestId(), /^anon_[\w-]{6,60}$/);
  assert.equal(guestId(), guestId());
  const over = Array.from({ length: 6 }, (_, q) => ({ q, text: "A prompt", name: "SECRET", metres: q * 10 }));
  saveShots(today - 1, over);
  assert.equal(longShotStreak(saveShots(today, over.slice(0, 5)), today), 1);
  assert.equal(longShotStreak(saveShots(today, over), today), 2);
  assert.equal(longShotStreak(saveShots(today, over), today), 2);
  assert.equal(longShotStreak(saveShots(today, over), today + 2), 0);
  const text = shareText(3, over, "https://x/longshot");
  assert.ok(text.includes("Long Shot #3: 150m in one over") && text.includes("dot | 10m") && !text.includes("SECRET"));
});

// ── The real routes ──
let api;
before(async () => { api = await startBackend({ port: 4177 }); });
after(() => api?.stop());
const get = (qs = "") => fetch(`${api.url}/api/longshot${qs}`).then(async r => ({ status: r.status, body: await r.json() }));
const answer = body => fetch(`${api.url}/api/longshot/answer`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }).then(async r => ({ status: r.status, body: await r.json() }));
const right = q => L.ANSWERS[L.promptsFor(today)[q].ids.at(-1)].name;

test("the game is sent without its answers, and tomorrow's can't be fetched", async () => {
  const { body } = await get();
  assert.equal(body.prompts.length, 6);
  assert.deepEqual(Object.keys(body.prompts[0]).sort(), ["answers", "text", "type"]);
  assert.equal(new Set(L.PLAYERS.map(p => p.name)).size, body.names.length);
  for (const d of [today + 1, "abc", -5, 1.5]) assert.equal((await get(`?day=${d}`)).status, 404, String(d));
  assert.equal((await answer({ day: today + 1, q: 0, guess: "Virat Kohli" })).status, 404);
});

test("a wrong guess can be retried and the first right answer stands", async () => {
  const voterId = "anon_tester-0001", q = L.promptsFor(today).findIndex(p => p.type === "player"), p = L.promptsFor(today)[q];
  const outsider = L.PLAYERS.findIndex((x, i) => !p.ids.includes(i) && x.team !== "Afghanistan" && L.findPlayer(x.name, p.ids) === i && !L.cannotCheck(p, i));
  const wrong = await answer({ day: today, q, guess: L.PLAYERS[outsider].name, voterId });
  assert.deepEqual([wrong.body.correct, wrong.body.reason], [false, "wrong"]);
  const first = (await answer({ day: today, q, guess: right(q), voterId })).body;
  assert.ok(first.correct && first.metres > 10 && !("examples" in first));
  const again = (await answer({ day: today, q, guess: L.ANSWERS[p.ids[0]].name, voterId })).body;
  assert.deepEqual([again.name, again.metres], [first.name, first.metres]);
  assert.deepEqual((await get(`?voter=${voterId}`)).body.answered, [{ q, name: first.name, metres: first.metres }]);
});

test("one browser can't push up an answer's count, and other people's results are kept apart", async () => {
  const before = (await get("?voter=anon_somebody-else")).body.answered;
  assert.deepEqual(before, []);
  await Promise.all(Array.from({ length: 6 }, () => answer({ day: today, q: 1, guess: right(1), voterId: "anon_tester-0002" })));
  // 21 more people say the same: it is now what everyone says, so it drops to 10 metres
  const far = L.metresFor(L.promptsFor(today)[1], L.promptsFor(today)[1].ids.at(-1));
  for (let i = 0; i < 21; i++) await answer({ day: today, q: 1, guess: right(1), voterId: `anon_crowd-${i}xx` });
  const later = (await answer({ day: today, q: 1, guess: right(1), voterId: "anon_tester-0003" })).body;
  assert.ok(later.metres < far, `${later.metres} should be under ${far}`);
  assert.equal(later.percent, 100);
  const saved = (await get("?voter=anon_tester-0002")).body.answered;
  assert.equal(saved.length, 1);
});

test("running out of time scores nothing and sticks", async () => {
  const voterId = "anon_tester-0004";
  const miss = (await answer({ day: today, q: 2, guess: null, voterId })).body;
  assert.deepEqual([miss.correct, miss.metres, miss.name], [false, 0, null]);
  assert.equal((await answer({ day: today, q: 2, guess: right(2), voterId })).body.metres, 0);
});

test("bad requests are refused, and nobody can write under a member's id", async () => {
  for (const b of [{ q: 9, guess: "x" }, { q: "0", guess: "x" }, { q: 0 }, { q: 0, guess: { $ne: 1 } }, {}]) assert.equal((await answer(b)).status, 400, JSON.stringify(b));
  const memberId = "507f1f77bcf86cd799439011";
  await answer({ day: today, q: 3, guess: right(3), voterId: memberId });
  assert.deepEqual((await get(`?voter=${memberId}`)).body.answered, []);
  await answer({ day: today, q: 3, guess: right(3), voterId: { $gt: "" } });
});

test("an Afghanistan international is told we can't check, not that they're wrong", () => {
  const p = prompt("Took an international hat-trick"), id = L.findPlayer("Rashid Khan", p.ids);
  assert.equal(L.PLAYERS[id].team, "Afghanistan");
  assert.equal(L.cannotCheck(p, id), "afghan");
  assert.ok(!L.cannotCheck(prompt("Hit an IPL hundred"), id));
});

// ── Beat Your Friend ──
const post = (path, body) => fetch(`${api.url}/api/longshot/challenge${path}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }).then(async r => ({ status: r.status, body: await r.json() }));
const board = (code, voter = "") => fetch(`${api.url}/api/longshot/challenge/${code}?voter=${voter}`).then(async r => ({ status: r.status, body: await r.json() }));
const texts = day => L.promptsFor(day).map(p => p.text);
/** Bat a whole over; pick chooses the answer from each prompt's list */
async function bat(voterId, day, pick, challenge) {
  let total = 0;
  for (const [q, p] of L.promptsFor(day).entries()) total += (await answer({ day, q, guess: L.ANSWERS[pick(p.ids)].name, voterId, challenge })).body.metres;
  return total;
}
const HOST = "anon_host-000001", FRIEND = "anon_friend-000001";

test("a challenge needs a finished over and a decent name, and makes one link however often it's tapped", async () => {
  assert.equal((await post("", { day: today, name: "Asha", voterId: HOST })).status, 409);
  await bat(HOST, today, ids => ids[3]);
  for (const name of ["", "   ", "x".repeat(21), 5, null, { $ne: 1 }]) assert.equal((await post("", { day: today, name, voterId: HOST })).status, 400, String(name));
  assert.equal((await post("", { day: today, name: "Asha" })).status, 400);
  assert.equal((await post("", { day: today + 1, name: "Asha", voterId: HOST })).status, 400);
  const made = await Promise.all([1, 2, 3].map(() => post("", { day: today, name: " Asha ", voterId: HOST })));
  assert.equal(new Set(made.map(m => m.body.code)).size, 1);
  assert.match(made[0].body.code, /^[\w-]{10}$/);
  const { body } = await board(made[0].body.code, HOST);
  assert.deepEqual(body.players.map(p => [p.name, p.host, p.you]), [["Asha", true, true]]);
  assert.equal((await get(`?voter=${HOST}`)).body.challenge, made[0].body.code);
});

test("a friend sees the score to beat but no answers until they finish, then both are compared", async () => {
  const { code } = (await post("", { day: today, name: "Asha", voterId: HOST })).body;
  const before = (await board(code, FRIEND)).body;
  assert.deepEqual([before.finished, before.joined, before.players.length], [false, false, 1]);
  assert.ok(before.players[0].total > 60 && !("shots" in before.players[0]));
  assert.ok(!JSON.stringify(before).includes("anon_"), "voter ids must stay private");
  assert.equal((await post(`/${code}/join`, { name: "Ravi", voterId: FRIEND })).status, 409);
  const total = await bat(FRIEND, today, ids => ids.at(-1), code);
  const after = (await post(`/${code}/join`, { name: "Ravi", voterId: FRIEND })).body;
  assert.deepEqual(after.players.map(p => p.name), ["Ravi", "Asha"]);
  assert.equal(after.players[0].total, total);
  assert.equal(after.players[1].shots.length, 6);
  assert.match(boardHeadline(after.players), /^You beat Asha by \d+m$/);
  assert.ok(!JSON.stringify(after).includes("anon_"));
  await post(`/${code}/join`, { name: "Ravi again", voterId: FRIEND });
  const host = (await board(code, HOST)).body;
  assert.equal(host.players.length, 2);
  assert.match(boardHeadline(host.players), /^Ravi beat you by \d+m$/);
});

test("a link opened on a later day still works, keeps the first result and leaves the day's distances alone", async () => {
  // Game 1 was played on an earlier day: put a finished over and its link in the database
  const day = today - 1, code = "earlier-01", p = L.promptsFor(day);
  assert.ok(L.gameNumber(day) >= 1, "needs a day before today");
  for (const x of p) api.db.docs("longshotresults").push({ voterId: "anon_early-0001", day, prompt: x.text, name: L.ANSWERS[x.ids[0]].name, metres: 10 });
  api.db.docs("longshotchallenges").push({ code, day, voterId: "anon_early-0001", prompts: texts(day) });
  api.db.docs("longshotplayers").push({ code, voterId: "anon_early-0001", name: "Early" });
  const tallies = api.db.docs("longshottallies").length;
  await bat("anon_later-0001", day, ids => ids.at(-1), code);
  assert.equal(api.db.docs("longshottallies").length, tallies);
  const first = (await get(`?day=${day}&c=${code}&voter=anon_later-0001`)).body.answered;
  assert.equal(first.length, 6);
  assert.equal((await answer({ day, q: 0, guess: L.ANSWERS[p[0].ids[0]].name, voterId: "anon_later-0001", challenge: code })).body.metres, first.find(a => a.q === 0).metres);
  assert.equal((await post(`/${code}/join`, { name: "Later", voterId: "anon_later-0001" })).body.players[0].name, "Later");
  // Without the link an older over is only practice
  await answer({ day, q: 0, guess: L.ANSWERS[p[0].ids[0]].name, voterId: "anon_practice-01" });
  assert.deepEqual((await get(`?day=${day}&c=${code}&voter=anon_practice-01`)).body.answered, []);
});

test("bad links are refused, and a link whose prompts have changed says so", async () => {
  for (const code of ["nosuchcode", "x", "%24ne", "a".repeat(200)]) assert.equal((await board(code)).status, 404, code);
  assert.equal((await answer({ day: today, q: 0, guess: right(0), challenge: { $ne: null } })).status, 200);
  api.db.docs("longshotchallenges").push({ code: "changed-01", day: today, voterId: HOST, prompts: ["Gone", ...texts(today).slice(1)] });
  assert.equal((await board("changed-01")).body.playable, false);
  assert.equal((await post("/changed-01/join", { name: "Ravi", voterId: FRIEND })).status, 409);
});

test("a challenge is full at fifty", async () => {
  const code = "full-00001";
  api.db.docs("longshotchallenges").push({ code, day: today, voterId: HOST, prompts: texts(today) });
  for (let i = 0; i < 50; i++) api.db.docs("longshotplayers").push({ code, voterId: `anon_full-${i}`, name: `P${i}` });
  assert.equal((await post(`/${code}/join`, { name: "Ravi", voterId: FRIEND })).status, 409);
});

test("headlines, the message to send, and finding an old challenge again", () => {
  const p = (name, total, host, you) => ({ name, total, host, you });
  assert.equal(boardHeadline([p("Me", 50, true, true)]), "Nobody has taken you on yet");
  assert.equal(boardHeadline([p("Host", 80, true, false), p("Me", 80, false, true)]), "Level with Host");
  assert.equal(boardHeadline([p("Third", 200, false, false), p("Host", 80, true, false), p("Me", 50, false, true)]), "Host beat you by 30m");
  assert.equal(challengeText(331, "https://x/longshot?c=1"), "I hit 331m in one over of Long Shot. Can you hit further?\nhttps://x/longshot?c=1");
  rememberChallenge("abc", today - 2);
  assert.equal(recentChallenge(today), "abc");
  assert.equal(recentChallenge(today + 5), null);
  assert.equal(recentChallenge(today - 2), null);
});

test("it still plays when the database fails", async () => {
  api.db.state ? (api.db.state.failing = true) : api.db.fail?.(true);
  const r = await answer({ day: today, q: 4, guess: right(4), voterId: "anon_tester-0005" });
  assert.equal(r.status, 200);
  assert.ok(r.body.correct);
  const c = await post("", { day: today, name: "Asha", voterId: HOST });
  assert.equal(c.status, 503);
  assert.ok(!JSON.stringify(c.body).includes("secret-host"));
});
