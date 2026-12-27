/**
 * Random opponents for cricket tic-tac-toe, and the team table. One Durable Object for everyone:
 * people wait here on a WebSocket, are paired (fans of rival sides first), and are sent to a fresh game.
 * Every win in those games adds one to the winner's side. Nothing else is kept: no names, no history.
 */
import { DurableObject } from "cloudflare:workers";
import { cleanName, nameError, newCode, validVisitor } from "../shared/game";
import { FAN_TEAMS, SAME_TEAM_AFTER_MS, STAND_IN_AFTER_MS, isFanTeam, type FanTeam } from "../shared/grid";

/** First names for the stand-in opponent */
const NAMES = ["Rohan", "Aditya", "Karan", "Vikram", "Arjun", "Siddharth", "Nikhil", "Rahul", "Ankit", "Harsh", "Yash", "Pranav", "Kunal", "Abhishek", "Varun", "Ishaan", "Dev", "Manav", "Sahil", "Tanmay", "Akash", "Ritesh", "Gaurav", "Mohit", "Shreyas", "Aman", "Kabir", "Dhruv", "Sameer", "Parth",
  "Aarav", "Vivaan", "Ayaan", "Reyansh", "Atharv", "Krish", "Shaurya", "Rudra", "Om", "Aryan", "Lakshya", "Advait", "Neel", "Raghav", "Madhav", "Keshav", "Utkarsh", "Saurabh", "Pratik", "Tushar",
  "Vaibhav", "Ashish", "Deepak", "Naveen", "Suresh", "Rajat", "Sumit", "Amit", "Vishal", "Prateek", "Chirag", "Jay", "Hardik", "Ravi", "Mayank", "Shubham", "Anuj", "Nitin", "Rishabh", "Sanket",
  "Omkar", "Tejas", "Aniket", "Mihir", "Hrishikesh", "Karthik", "Arvind", "Srinivas", "Vignesh", "Pradeep", "Rakesh", "Harpreet", "Gurpreet", "Manpreet", "Jaskaran", "Sukhman", "Arnav", "Sourav", "Debashish", "Anirban",
  "Priya", "Ananya", "Sneha", "Riya", "Pooja", "Neha", "Isha", "Tanvi", "Aditi", "Shruti", "Kavya", "Diya", "Meera", "Simran", "Nidhi"];
/** Names handed out lately, so the same one doesn't come round again soon */
const recent: string[] = [];

/** A name the way people type their own: mostly a first name, sometimes lower case, with a number or an initial */
function standInName(r: () => number) {
  let first = NAMES[r() % NAMES.length];
  for (let i = 0; i < 10 && recent.includes(first); i++) first = NAMES[r() % NAMES.length];
  recent.push(first);
  if (recent.length > 60) recent.shift();
  const style = r() % 100, n = 1 + (r() % 99);
  if (style < 45) return first;
  if (style < 65) return first.toLowerCase();
  if (style < 75) return `${first.toLowerCase()}${n}`;
  if (style < 82) return `${first}_${String(n).padStart(2, "0")}`;
  if (style < 94) return `${first} ${"ABCDGJKMNPRSTV"[r() % 14]}`;
  return first.toUpperCase();
}

interface Waiting { visitor: string; name: string; team: FanTeam; since: number }
/** Not a real visitor id (those are UUIDs), so nobody can take this seat */
export const STAND_IN = "stand-in";

export class Arena extends DurableObject<Env> {
  async table(): Promise<{ wins: Record<FanTeam, number>; losses: Record<FanTeam, number> }> {
    const all = async (key: string) => {
      const n = (await this.ctx.storage.get<Record<string, number>>(key)) ?? {};
      return Object.fromEntries(Object.keys(FAN_TEAMS).map(t => [t, n[t] ?? 0])) as Record<FanTeam, number>;
    };
    return { wins: await all("wins"), losses: await all("losses") };
  }

  /** Called by a game when it finishes with a winner: one win for one side, one loss for the other */
  async result(winner: string | null, loser: string | null) {
    for (const [team, key] of [[winner, "wins"], [loser, "losses"]] as const) {
      if (!team || !isFanTeam(team)) continue;
      const n = (await this.ctx.storage.get<Record<string, number>>(key)) ?? {};
      n[team] = (n[team] ?? 0) + 1;
      await this.ctx.storage.put(key, n);
    }
  }

  async fetch(request: Request) {
    if (request.headers.get("Upgrade") !== "websocket") return new Response("Expected a WebSocket", { status: 426 });
    const q = new URL(request.url).searchParams;
    const visitor = q.get("visitor"), team = q.get("team"), name = cleanName(q.get("name"));
    if (!validVisitor(visitor) || !isFanTeam(team) || nameError(name)) return new Response("Bad request", { status: 400 });
    // The same device searching twice: the old search gives way
    for (const old of this.ctx.getWebSockets(visitor)) old.close(1000, "Replaced");
    const pair = new WebSocketPair();
    this.ctx.acceptWebSocket(pair[1], [visitor]);
    pair[1].serializeAttachment({ visitor, name, team, since: Date.now() } satisfies Waiting);
    // Pair up just after the connection is handed back (alarms can lag by seconds, so don't wait for one)
    this.ctx.waitUntil(new Promise<void>(done => setTimeout(() => void this.pairUp().finally(done), 100)));
    return new Response(null, { status: 101, webSocket: pair[0] });
  }

  async webSocketMessage() { /* nothing to say while waiting */ }
  async webSocketClose(ws: WebSocket) { try { ws.close(); } catch { /* already closed */ } }

  async alarm() { await this.pairUp(); }

  private waiting() {
    return this.ctx.getWebSockets()
      .filter(ws => ws.readyState === WebSocket.OPEN)
      .map(ws => ({ ws, who: ws.deserializeAttachment() as Waiting }))
      .sort((a, b) => a.who.since - b.who.since);
  }

  /** One pairing pass at a time: two overlapping passes could put the same person in two games */
  private queue: Promise<void> = Promise.resolve();
  private pairUp() {
    this.queue = this.queue.then(() => this.pairUpOnce()).catch(err => console.error("pairing", err));
    return this.queue;
  }

  /** Pair the longest waiting first: with a rival side if there is one, with anyone once they've waited a while */
  private async pairUpOnce() {
    const queue = this.waiting(), taken = new Set<WebSocket>();
    const now = Date.now();
    for (const a of queue) {
      if (taken.has(a.ws)) continue;
      const free = queue.filter(b => b !== a && !taken.has(b.ws) && b.who.visitor !== a.who.visitor);
      const b = free.find(x => x.who.team !== a.who.team)
        ?? free.find(x => now - a.who.since >= SAME_TEAM_AFTER_MS && now - x.who.since >= SAME_TEAM_AFTER_MS);
      if (!b) continue;
      taken.add(a.ws).add(b.ws);
      const code = await this.startGame(a.who, b.who);
      for (const { ws } of [a, b]) {
        ws.send(JSON.stringify(code ? { t: "matched", code } : { t: "error", error: "Couldn't start a game. Try again." }));
        ws.close(1000, code ? "Matched" : "Failed");
      }
    }
    // Waited half a minute with nobody free: play the stand-in
    for (const a of queue) {
      if (taken.has(a.ws) || now - a.who.since < STAND_IN_AFTER_MS) continue;
      taken.add(a.ws);
      const code = await this.startGame(a.who, this.standIn(a.who.team), true);
      a.ws.send(JSON.stringify(code ? { t: "matched", code } : { t: "error", error: "Couldn't start a game. Try again." }));
      a.ws.close(1000, code ? "Matched" : "Failed");
    }
    const left = queue.filter(x => !taken.has(x.ws));
    for (const { ws } of left) ws.send(JSON.stringify({ t: "waiting", others: left.length - 1 }));
    // Look again soon: same-side pairs after a short wait, the stand-in after half a minute
    if (left.length > 1) await this.ctx.storage.setAlarm(Date.now() + 3000);
    else if (left.length === 1) await this.ctx.storage.setAlarm(Math.max(Date.now() + 1000, left[0].who.since + STAND_IN_AFTER_MS));
  }

  private standIn(versus: FanTeam): Waiting {
    const r = () => crypto.getRandomValues(new Uint32Array(1))[0];
    const teams = (Object.keys(FAN_TEAMS) as FanTeam[]).filter(t => t !== versus);
    return { visitor: STAND_IN, name: standInName(r), team: teams[r() % teams.length], since: Date.now() };
  }

  private async startGame(a: Waiting, b: Waiting, standIn = false) {
    for (let tries = 0; tries < 5; tries++) {
      const code = newCode();
      if (await this.env.ROOM.get(this.env.ROOM.idFromName(code)).exists()) continue;
      // Who goes first is a coin toss
      const [x, o] = crypto.getRandomValues(new Uint8Array(1))[0] & 1 ? [a, b] : [b, a];
      if (await this.env.GRID.get(this.env.GRID.idFromName(code)).createMatch(code, x, o, standIn ? (x === b ? "X" : "O") : undefined)) return code;
    }
    return null;
  }
}
