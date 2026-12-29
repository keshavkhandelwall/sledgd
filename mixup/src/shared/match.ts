/**
 * Reading what people type. Players: exact names first, then first name and surname, then a surname,
 * forgiving one slip of the finger. Words: the same, and for chatty prompts an answer inside a sentence.
 * Ported from Sledgd's Long Shot so both games accept the same spellings.
 */

/** [display name, scorecard name, country, "m" | "w"], best known first */
export type PlayerRow = [string, string, string, string];
export interface WordAnswer { name: string; fame: number; keys: string[]; phrases: string[] }

export type Verdict =
  | { status: "right"; key: string; name: string; tier: number }
  | { status: "wrong"; name: string }
  | { status: "unknown" };

const clean = (s: unknown) => String(s ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z ]/g, " ").replace(/\s+/g, " ").trim();
export const plain = (s: unknown) => String(s ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/&/g, " and ").replace(/['’]/g, "")
  .replace(/[^a-z0-9]+/g, " ").trim().replace(/^(a|an|the) (?=.)/, "");
export const wordKey = (s: unknown) => plain(s).replace(/ /g, "").replace(/(?<=\w{3})(?<!s)s$/, "");

const NICKNAMES: Record<string, string> = {
  sky: "suryakumar yadav", abd: "ab de villiers", msd: "ms dhoni", mahi: "ms dhoni", thala: "ms dhoni", hitman: "rohit sharma", bhuvi: "bhuvneshwar kumar",
  kp: "kevin pietersen", yuvi: "yuvraj singh", sachin: "sachin tendulkar", viru: "virender sehwag", bhajji: "harbhajan singh", jaddu: "ravindra jadeja",
  "natalie sciver": "nat sciver brunt", "billy root": "wt root", "king kohli": "virat kohli", gabbar: "shikhar dhawan", "universe boss": "chris gayle", "mr ipl": "suresh raina",
};

/** The same word, or one slip of the finger in a longer one */
export function near(a: string, b: string) {
  if (a === b) return true;
  if (Math.min(a.length, b.length) < 5 || Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  if (a.length > b.length) return a.slice(i + 1) === b.slice(i);
  if (b.length > a.length) return b.slice(i + 1) === a.slice(i);
  return a.slice(i + 1) === b.slice(i + 1) || (a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2));
}

interface Entry { id: number; full: string; card: string; words: string[]; last: string; initials: string; spelled: boolean }

export class PlayerIndex {
  readonly entries: Entry[];
  readonly players: PlayerRow[];
  constructor(players: PlayerRow[]) {
    this.players = players;
    this.entries = players.map(([name, card], id) => {
      const full = clean(name.replace(/\s*\(.*\)$/, "")), c = clean(card), words = full.split(" ");
      return { id, full, card: c, words, last: words[words.length - 1], initials: c.split(" ")[0] + words[0][0], spelled: words.length > 1 && full !== c };
    });
  }

  /** Which player was meant, or null. When several fit ("Sharma"), one that answers the prompt wins, then the best known. */
  find(guess: string, valid: Map<number, number>): number | null {
    const typed = clean(guess).slice(0, 60), g = Object.hasOwn(NICKNAMES, typed) ? NICKNAMES[typed] : typed, parts = g.split(" ");
    if (g.length < 3) return null;
    const best = (list: Entry[]) => (list.find(x => valid.has(x.id)) ?? list[0])?.id ?? null;
    const exact = this.entries.filter(x => x.full === g || x.card === g);
    if (exact.length) return best(exact);
    if (parts.length > 1) {
      const whole = this.entries.filter(x => near(x.full, g));
      if (whole.length) return best(whole);
      const surname = this.entries.filter(x => x.full.endsWith(` ${g}`));          // "de Villiers"
      if (surname.length) return best(surname);
      const first = parts[0], last = parts[parts.length - 1];
      // "Barinder Sran" for BB Sran: the surname, and a first letter among the initials
      return best(this.entries.filter(x => (near(x.last, last) || x.words.slice(1).includes(last))
        && (x.spelled && first.length > 2 ? near(x.words[0], first) : x.initials.includes(first[0]))));
    }
    const word = this.entries.filter(x => x.words.includes(g));
    return best(word.length ? word : this.entries.filter(x => x.words.some(w => near(w, g))));
  }

  judge(guess: string, answers: Map<number, number>): Verdict {
    const id = this.find(guess, answers);
    if (id === null) return { status: "unknown" };
    const name = this.players[id][0], tier = answers.get(id);
    return tier === undefined ? { status: "wrong", name } : { status: "right", key: `p${id}`, name, tier };
  }
}

/** Word prompts: answers come best known first; the tier follows the position in the list */
export function judgeWord(answers: WordAnswer[], loose: boolean, guess: string): Verdict {
  const key = wordKey(String(guess).slice(0, 60)), within = ` ${plain(String(guess).slice(0, 60))} `;
  if (!key) return { status: "unknown" };
  const has = (test: (k: string) => boolean) => answers.findIndex(a => a.keys.some(test));
  let i = has(k => k === key);
  if (i === -1) i = has(k => near(k, key));
  if (i === -1 && loose) {
    // "the umpire was awful": the longest answer inside what they typed
    let length = 0;
    answers.forEach((a, n) => { for (const p of a.phrases) if (p.length > length && within.includes(` ${p} `)) { i = n; length = p.length; } });
  }
  return i === -1 ? { status: "unknown" } : { status: "right", key: `w${i}`, name: answers[i].name, tier: wordTier(i, answers.length) };
}

/** First fifth of a list are singles, last fifth sixes */
export const wordTier = (position: number, size: number) => Math.min(4, Math.floor((5 * position) / Math.max(1, size)));
