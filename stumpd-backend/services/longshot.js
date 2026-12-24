/**
 * Long Shot: a daily trivia game. One over: six prompts with many right answers each; the fewer
 * fans who would think of yours, the further the ball travels (10 to 100 metres).
 *
 * Everything here is pure. index.js owns the routes and the stored answers.
 * Data: data/longshot.json, built by scripts/build_longshot.py.
 */
import { readFileSync } from "fs";
import { WORD_PROMPTS, plain, wordKey } from "./longshotWords.js";

const BOOK = JSON.parse(readFileSync(new URL("../data/longshot.json", import.meta.url), "utf8"));
/** name: what fans call them, card: scorecard name, team: main side, fame: how likely they are to be thought of */
export const PLAYERS = BOOK.players.map(([name, card, team, fame]) => ({ name, card, team, fame }));
export const SHOTS = 6, SECONDS = 25;
const FIRST_DAY = 20808;     // 21 December 2026 is game number 1

/** Everything that can be an answer: the players, then the words and places. Its position is its id. */
export const ANSWERS = PLAYERS.map(({ name, fame }) => ({ name, fame }));

function withPrior(prompt) {
    // Before enough people have played, guess what the crowd would say from how well known each answer is
    const total = prompt.ids.reduce((s, id) => s + ANSWERS[id].fame, 0);
    return { ...prompt, prior: new Map(prompt.ids.map(id => [id, ANSWERS[id].fame / total])) };
}
export const PROMPTS = [
    ...BOOK.prompts.map(({ g, k, q, a, u }) => withPrior({ type: "player", group: g, kind: k, text: q, ids: a, gap: u })),
    ...WORD_PROMPTS.map(({ text, kind, loose, answers }) => withPrior({ type: "word", group: "word", kind, text, loose, ids: answers.map(a => ANSWERS.push(a) - 1) })),
];

// ── Today's over ─────────────────────────────────────────────
export const dayNumber = (now = Date.now()) => Math.floor((now + 5.5 * 3_600_000) / 86_400_000);   // turns over at midnight IST
export const gameNumber = day => day - FIRST_DAY + 1;

// Each day: three words or places, a moment of glory or shame, something about a star, and a name game or a team turn about
const GROUPS = ["word", "moment", "star", "name", "side"];

function shuffled(items, seed) {
    const a = [...items];
    let x = (seed * 2654435761) >>> 0 || 1;
    for (let i = a.length - 1; i > 0; i--) {
        x ^= x << 13; x ^= x >>> 17; x ^= x << 5; x >>>= 0;
        const j = x % (i + 1);
        [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
}
/** Each group's running order, with its kinds spread out evenly so alike prompts don't follow each other */
const ORDER = Object.fromEntries(GROUPS.map(group => {
    const kinds = Map.groupBy(PROMPTS.filter(p => p.group === group), p => p.kind);
    const placed = [...kinds.values()].flatMap((list, k) => shuffled(list, k + 5).map((p, i) => ({ p, at: (i + ((k * 0.618) % 1)) / list.length })));
    return [group, placed.sort((a, b) => a.at - b.at).map(x => x.p)];
}));
/** The same six for everyone on a day. A group runs through all its prompts before any comes back. Always opens with a word. */
export function promptsFor(day) {
    const n = gameNumber(day) - 1;
    const take = (group, at) => ORDER[group][at % ORDER[group].length];
    const last = take(n % 2 ? "side" : "name", Math.floor(n / 2));
    return [take("word", n * 3), ...shuffled([take("word", n * 3 + 1), take("word", n * 3 + 2), take("moment", n), take("star", n), last], day + 77)];
}

// ── Reading what people type ─────────────────────────────────
const clean = s => String(s ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z ]/g, " ").replace(/\s+/g, " ").trim();
const INDEX = PLAYERS.map((p, id) => {
    const full = clean(p.name), card = clean(p.card), words = full.split(" ");
    return { id, full, card, words, last: words[words.length - 1], initials: card.split(" ")[0] + words[0][0], spelled: words.length > 1 && full !== card };
});

const NICKNAMES = { sky: "suryakumar yadav", abd: "ab de villiers", msd: "ms dhoni", mahi: "ms dhoni", hitman: "rohit sharma", bhuvi: "bhuvneshwar kumar", kp: "kevin pietersen", yuvi: "yuvraj singh", sachin: "sachin tendulkar", viru: "virender sehwag", bhajji: "harbhajan singh", jaddu: "ravindra jadeja", "natalie sciver": "nat sciver brunt" };

/** The same word, or one slip of the finger in a longer one */
export function near(a, b) {
    if (a === b) return true;
    if (Math.min(a.length, b.length) < 5 || Math.abs(a.length - b.length) > 1) return false;
    let i = 0;
    while (i < a.length && a[i] === b[i]) i++;
    if (a.length > b.length) return a.slice(i + 1) === b.slice(i);
    if (b.length > a.length) return b.slice(i + 1) === a.slice(i);
    return a.slice(i + 1) === b.slice(i + 1) || (a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2));
}

/**
 * Which player was meant, or null. Exact names win, then first name + surname, then a single name.
 * When several fit ("Sharma"), take one that answers the prompt, the best known first.
 */
export function findPlayer(guess, validIds = []) {
    const typed = clean(guess).slice(0, 60), g = Object.hasOwn(NICKNAMES, typed) ? NICKNAMES[typed] : typed, parts = g.split(" ");
    if (g.length < 3) return null;
    const valid = new Set(validIds);
    // Players are stored best known first, so the lowest id is the best known
    const best = list => (list.find(x => valid.has(x.id)) ?? list[0])?.id ?? null;
    const exact = INDEX.filter(x => x.full === g || x.card === g);
    if (exact.length) return best(exact);
    if (parts.length > 1) {
        const whole = INDEX.filter(x => near(x.full, g));
        if (whole.length) return best(whole);
        const surname = INDEX.filter(x => x.full.endsWith(` ${g}`));   // "de Villiers"
        if (surname.length) return best(surname);
        // "Swapnil Asnodkar" for SA Asnodkar: the surname, and a first letter among the initials
        const first = parts[0], last = parts[parts.length - 1];
        return best(INDEX.filter(x => (near(x.last, last) || x.words.slice(1).includes(last))
            && (x.spelled && first.length > 2 ? near(x.words[0], first) : x.initials.includes(first[0]))));
    }
    const word = INDEX.filter(x => x.words.includes(g));
    return best(word.length ? word : INDEX.filter(x => x.words.some(w => near(w, g))));
}

/** Letters only, spaces out, first match; near misses of a letter count too */
export function findWord(prompt, guess) {
    const key = wordKey(String(guess).slice(0, 60)), within = ` ${plain(String(guess).slice(0, 60))} `;
    if (!key) return null;
    const has = test => prompt.ids.find(id => ANSWERS[id].keys.some(test)) ?? null;
    const id = has(k => k === key) ?? has(k => near(k, key));
    if (id !== null || !prompt.loose) return id;
    // "the umpire was awful": the longest answer inside what they typed
    let best = null, length = 0;
    for (const i of prompt.ids) for (const p of ANSWERS[i].phrases) if (p.length > length && within.includes(` ${p} `)) { best = i; length = p.length; }
    return best;
}
/** The answer meant, right or wrong; null when we can't tell */
export const findAnswer = (prompt, guess) => (prompt.type === "word" ? findWord(prompt, guess) : findPlayer(guess, prompt.ids));

/**
 * Why a player who isn't on the list might still be right, or null.
 * "afghan": Cricsheet withholds Afghanistan's men's matches. "initials": the prompt is about first names and we only have theirs as letters.
 */
export function cannotCheck(prompt, id) {
    if (prompt.type === "word" || prompt.ids.includes(id)) return null;
    if (prompt.gap === 1 && PLAYERS[id].team === "Afghanistan") return "afghan";
    if (prompt.gap === 2 && !INDEX[id].spelled && /^[A-Z]+$/.test(PLAYERS[id].name.split(" ")[0])) return "initials";
    return null;
}

// ── Scoring ──────────────────────────────────────────────────
const PRIOR_WEIGHT = 60;     // our estimate counts as much as this many real players
/** How much of the crowd names this player: our estimate, giving way to real answers as they come in */
function shares(prompt, counts = {}) {
    let total = PRIOR_WEIGHT;
    for (const id of prompt.ids) total += counts[id] || 0;
    return id => (prompt.prior.get(id) * PRIOR_WEIGHT + (counts[id] || 0)) / total;
}
function scorer(prompt, counts) {
    const share = shares(prompt, counts);
    const top = Math.max(...prompt.ids.map(share));
    return id => Math.round(100 - 90 * Math.pow(share(id) / top, 0.4));
}
/** 10 metres for the answer everyone gives, approaching 100 for one almost nobody does */
export const metresFor = (prompt, id, counts) => scorer(prompt, counts)(id);

/** Names offered while typing. Every player is in it, so it gives nothing away. */
export const NAMES = [...new Set(PLAYERS.map(p => p.name))];
