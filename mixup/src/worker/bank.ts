/**
 * The question bank, read from /_bank in the site's files (built by scripts/build_bank.py) plus Sledgd's
 * Long Shot word lists. Only the Worker reads it: index.ts refuses outside requests for /_bank.
 */
import { WORD_PROMPTS } from "../../../stumpd-backend/services/longshotWords.js";
import { PlayerIndex, judgeWord, wordKey, type PlayerRow, type Verdict, type WordAnswer } from "../shared/match";
import type { Pack } from "../shared/game";
import type { GridCat } from "../shared/grid";

export interface Prompt { id: number; text: string; kind: "player" | "word"; size: number; judge(guess: string): Verdict }
/** [id, shard, pack, kind, women, answers, well known] */
type Row = [number, number, string, string, number, number, number];

const WORDS = WORD_PROMPTS as { text: string; loose: boolean; answers: WordAnswer[] }[];
type WordPrompt = (typeof WORDS)[number] & { pack: "words" | "teams"; women?: boolean };
/** A country prompt from teams.json: answers most obvious first, each [shown name, other spellings...] */
interface TeamRow { t: string; k: string; w: number; a: string[][] }
const teamPrompt = (row: TeamRow): WordPrompt => ({
  text: row.t, loose: false, pack: "teams", women: row.w === 1,
  answers: row.a.map(([name, ...also], i, all) => ({
    name, fame: Math.pow(0.01, all.length > 1 ? i / (all.length - 1) : 0),
    keys: [...new Set([name, ...also].map(wordKey).filter(Boolean))], phrases: [],
  })),
});

async function stableId(text: string) {
  const digest = new Uint8Array(await crypto.subtle.digest("SHA-1", new TextEncoder().encode(text)));
  return ((digest[0] << 24) | (digest[1] << 16) | (digest[2] << 8) | digest[3]) >>> 0;
}

export class Bank {
  private shards = new Map<number, Promise<Record<string, { t: string; a: [number, number][] }>>>();
  private prompts = new Map<number, Prompt>();

  private constructor(
    private assets: Fetcher, readonly players: PlayerIndex, readonly rows: Row[],
    private words: Map<number, WordPrompt>,
  ) {}

  static async load(assets: Fetcher) {
    const [players, rows, teams] = await Promise.all(["players", "index", "teams"].map(name => read(assets, `/_bank/${name}.json`)));
    const words = new Map<number, WordPrompt>([
      ...await Promise.all(WORDS.map(async w => [await stableId(`word:${w.text}`), { ...w, pack: "words" as const }] as const)),
      ...await Promise.all((teams as TeamRow[]).map(async t => [await stableId(`team:${t.t}`), teamPrompt(t)] as const)),
    ]);
    return new Bank(assets, new PlayerIndex(players as PlayerRow[]), rows as Row[], words);
  }

  async prompt(id: number): Promise<Prompt> {
    const known = this.prompts.get(id);
    if (known) return known;
    const word = this.words.get(id);
    let made: Prompt;
    if (word) {
      made = { id, text: word.text, kind: "word", size: word.answers.length, judge: guess => judgeWord(word.answers, word.loose, guess) };
    } else {
      const row = this.rows.find(r => r[0] === id);
      if (!row) throw new Error(`no prompt ${id}`);
      let shard = this.shards.get(row[1]);
      if (!shard) this.shards.set(row[1], shard = read(this.assets, `/_bank/prompts-${row[1]}.json`) as Promise<Record<string, { t: string; a: [number, number][] }>>);
      const data = (await shard)[String(id)], answers = new Map(data.a);
      made = { id, text: data.t, kind: "player", size: answers.size, judge: guess => this.players.judge(guess, answers) };
    }
    this.prompts.set(id, made);
    return made;
  }

  /** Prompts a game can draw from: the well-known ones, and the rest */
  private grid: Promise<GridCat[]> | null = null;
  /** Tic-tac-toe headings, read the first time a board is needed */
  gridCats() {
    this.grid ??= read(this.assets, "/_bank/grid.json") as Promise<GridCat[]>;
    return this.grid;
  }

  /** The prompts in these packs, grouped by pack so a game can lean towards the popular ones */
  idsFor(packs: Pack[]): Map<string, { known: number[]; deep: number[] }> {
    const all = packs.includes("all"), want = new Set(packs);
    const out = new Map<string, { known: number[]; deep: number[] }>();
    const group = (pack: string) => out.get(pack) ?? out.set(pack, { known: [], deep: [] }).get(pack)!;
    for (const [id, , pack, , women, , known] of this.rows)
      if (all || want.has(pack as Pack) || (women === 1 && want.has("women"))) group(pack)[known ? "known" : "deep"].push(id);
    for (const [id, w] of this.words)
      if (all || want.has(w.pack) || (w.women && want.has("women"))) group(w.pack).known.push(id);
    return out;
  }
}

async function read(assets: Fetcher, path: string): Promise<unknown> {
  // The host is ignored in production; the dev server only trusts localhost
  const res = await assets.fetch(new Request(`http://localhost${path}`));
  if (!res.ok) throw new Error(`${path}: ${res.status}`);
  return res.json();
}

let loading: Promise<Bank> | null = null;
export function bank(assets: Fetcher) {
  loading ??= Bank.load(assets).catch(err => { loading = null; throw err; });
  return loading;
}
