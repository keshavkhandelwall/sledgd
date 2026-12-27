/**
 * Today's Mix-Up: the same six prompts for everyone, new each day (India time). One answer a ball, and
 * the rarer it is the more it scores. Nothing is stored here: the day's prompts are worked out from
 * the date, so any Worker anywhere picks the same ones.
 */
import { PACK_WEIGHT, TODAY_BALLS, dayNumber } from "../shared/game";
import { bank } from "./bank";

const picked = new Map<string, Promise<number[]>>();

/** A small seeded generator: the same day always rolls the same numbers */
function seeded(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** The day's prompt ids, in order */
export function todaysPrompts(assets: Fetcher, day: string) {
  let p = picked.get(day);
  if (!p) {
    p = choose(assets, day).catch(err => { picked.delete(day); throw err; });
    picked.set(day, p);
    if (picked.size > 4) picked.delete(picked.keys().next().value!);
  }
  return p;
}

async function choose(assets: Fetcher, day: string) {
  const b = await bank(assets);
  const random = seeded(dayNumber(day) * 2654435761);
  // Well-known prompts only, never an overseas league's: everyone plays these, so they should be fair
  const groups = [...b.idsFor(["all"])]
    .filter(([pack]) => pack !== "leagues")
    .map(([pack, g]) => ({ pack, ids: [...g.known].sort((x, y) => x - y), weight: PACK_WEIGHT[pack as keyof typeof PACK_WEIGHT] ?? 5 }))
    .filter(g => g.ids.length)
    .sort((x, y) => x.pack.localeCompare(y.pack));
  const total = groups.reduce((n, g) => n + g.weight, 0);
  const out: number[] = [], packs: string[] = [];
  for (let tries = 0; out.length < TODAY_BALLS && tries < 400; tries++) {
    let roll = random() * total;
    const group = groups.find(g => (roll -= g.weight) < 0) ?? groups[0];
    const id = group.ids[Math.floor(random() * group.ids.length)];
    if (out.includes(id)) continue;
    // Plenty of right answers, so there's a rare one to find
    if ((await b.prompt(id)).size < 20) continue;
    // At most two from one pack, so the over has some variety
    if (packs.filter(p => p === group.pack).length >= 2) continue;
    out.push(id);
    packs.push(group.pack);
  }
  return out;
}
