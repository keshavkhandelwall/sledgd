/**
 * A game: alone, or with up to 20 friends on one code. The host picks the packs, rounds and
 * clock. Everyone sees the same prompt at the same moment; answers two players share are mix-ups.
 * One Durable Object per room, talking over WebSockets that can sleep between messages.
 */
import { DurableObject } from "cloudflare:workers";
import { MAX_ANSWERS, MAX_GUESS, PACKS, PACK_WEIGHT, ROOM_MAX_PLAYERS, SOLO_ONLY, cleanName, nameError, scoreRound, validVisitor, type Graded, type Pack, type Scored } from "../shared/game";
import { bank } from "./bank";

export interface RoomPlayer { visitor: string; name: string; score: number; online: boolean }
export interface RoomSettings { packs: Pack[]; rounds: number; seconds: number }
interface RoomData {
  code: string; host: string; players: RoomPlayer[]; settings: RoomSettings;
  phase: "lobby" | "round" | "reveal" | "final";
  round: number; prompt: { id: number; text: string; kind: string } | null; endsAt: number;
  answers: Record<string, Graded[]>; done: string[]; scored: Record<string, Scored[]> | null; used: number[]; touched: number;
  /** Each round's scored answers per player, for the share card at the end */
  history?: Record<string, { prompt: string; runs: number[] }[]>;
}
/** What one player is sent: their own answers while the round runs, everyone's at the reveal */
export interface RoomView {
  code: string; you: string; host: boolean; players: { name: string; score: number; online: boolean; host: boolean; you: boolean; done: boolean; found: number }[];
  settings: RoomSettings; phase: RoomData["phase"]; round: number; prompt: string | null; kind: string | null; endsAt: number; now: number;
  mine: Graded[] | null; reveal: { name: string; you: boolean; answers: Scored[]; runs: number }[] | null;
  /** Your rounds so far, once the game is over */
  history: { prompt: string; runs: number[] }[] | null;
}

const ROUNDS = [3, 5, 8, 10], SECONDS = [30, 40, 60];
const GRACE_MS = 1500;
const IDLE_MS = 3 * 3_600_000;       // a room nobody has touched for three hours is cleared

export class Room extends DurableObject<Env> {
  private data: RoomData | null = null;

  private async load() {
    this.data ??= (await this.ctx.storage.get<RoomData>("room")) ?? null;
    return this.data;
  }
  private async save() {
    this.data!.touched = Date.now();
    await this.ctx.storage.put("room", this.data);
  }

  /** Called once by the Worker when the code is handed out */
  async exists() { return !!(await this.load()); }

  async create(code: string, host: string) {
    if (await this.load()) return false;
    this.data = {
      code, host, players: [], settings: { packs: ["all"], rounds: 5, seconds: 40 }, phase: "lobby", round: 0, prompt: null, endsAt: 0,
      answers: {}, done: [], scored: null, used: [], touched: Date.now(), history: {},
    };
    await this.save();
    await this.ctx.storage.setAlarm(Date.now() + IDLE_MS);
    return true;
  }

  async fetch(request: Request) {
    if (request.headers.get("Upgrade") !== "websocket") return new Response("Expected a WebSocket", { status: 426 });
    if (!(await this.load())) return new Response("No such room", { status: 404 });
    const visitor = new URL(request.url).searchParams.get("visitor");
    if (!validVisitor(visitor)) return new Response("Bad visitor", { status: 400 });
    const pair = new WebSocketPair();
    this.ctx.acceptWebSocket(pair[1], [visitor]);
    return new Response(null, { status: 101, webSocket: pair[0] });
  }

  async webSocketMessage(ws: WebSocket, raw: string | ArrayBuffer) {
    const room = await this.load();
    if (!room || typeof raw !== "string" || raw.length > 2000) return;
    const visitor = this.ctx.getTags(ws)[0];
    let msg: { t?: string; [k: string]: unknown };
    try { msg = JSON.parse(raw); } catch { return; }
    const me = room.players.find(p => p.visitor === visitor), isHost = visitor === room.host;
    const tell = (error: string) => ws.send(JSON.stringify({ t: "error", error }));

    switch (msg.t) {
      case "hello": {
        const name = cleanName(msg.name), bad = nameError(name);
        if (bad) return tell(bad);
        if (me) { me.name = name; me.online = true; }
        else {
          // Phase one is single player: only the person who started the game can play in it
          if (SOLO_ONLY && visitor !== room.host) {
            tell("Mix-Up is single player for now. Start your own game from the home page.");
            ws.close(1000, "Solo");
            return;
          }
          if (room.players.length >= ROOM_MAX_PLAYERS) return tell("This room is full");
          if (room.phase === "final") return tell("This game has finished. Ask the host to start another.");
          room.players.push({ visitor, name, score: 0, online: true });
        }
        break;
      }
      case "settings": {
        if (!isHost || room.phase !== "lobby") return;
        const packs = (Array.isArray(msg.packs) ? msg.packs : []).filter((p): p is Pack => typeof p === "string" && Object.hasOwn(PACKS, p));
        room.settings = {
          packs: packs.length ? [...new Set(packs)] : ["all"],
          rounds: ROUNDS.includes(Number(msg.rounds)) ? Number(msg.rounds) : room.settings.rounds,
          seconds: SECONDS.includes(Number(msg.seconds)) ? Number(msg.seconds) : room.settings.seconds,
        };
        break;
      }
      case "start":
      case "next": {
        if (!isHost || !(room.phase === "lobby" || room.phase === "reveal")) return;
        if (room.phase === "reveal" && room.round >= room.settings.rounds) { room.phase = "final"; break; }
        const err = await this.startRound();
        if (err) return tell(err);
        break;
      }
      case "again": {
        if (!isHost || room.phase !== "final") return;
        Object.assign(room, { phase: "lobby", round: 0, prompt: null, answers: {}, done: [], scored: null, history: {} });
        for (const p of room.players) p.score = 0;
        break;
      }
      case "guess": {
        if (!me || room.phase !== "round" || Date.now() > room.endsAt + GRACE_MS || room.done.includes(visitor)) return;
        const guess = typeof msg.text === "string" ? msg.text.slice(0, MAX_GUESS) : "";
        const mine = (room.answers[visitor] ??= []);
        const verdict = (await (await bank(this.env.ASSETS)).prompt(room.prompt!.id)).judge(guess);
        if (verdict.status !== "right") return ws.send(JSON.stringify({ t: "verdict", text: guess, ...verdict }));
        if (mine.some(a => a.key === verdict.key)) return ws.send(JSON.stringify({ t: "verdict", text: guess, status: "again", name: verdict.name }));
        if (mine.length >= MAX_ANSWERS) return;
        mine.push({ key: verdict.key, name: verdict.name, tier: verdict.tier });
        ws.send(JSON.stringify({ t: "verdict", text: guess, status: "right", name: verdict.name }));
        break;
      }
      case "done": {
        if (!me || room.phase !== "round" || room.done.includes(visitor)) return;
        room.done.push(visitor);
        if (room.players.filter(p => p.online).every(p => room.done.includes(p.visitor))) this.reveal();
        break;
      }
      case "leave": {
        room.players = room.players.filter(p => p.visitor !== visitor);
        if (isHost && room.players.length) room.host = room.players[0].visitor;
        break;
      }
      default:
        return;
    }
    await this.save();
    this.broadcast();
  }

  async webSocketClose(ws: WebSocket) {
    const room = await this.load();
    if (!room) return;
    const visitor = this.ctx.getTags(ws)[0];
    const still = this.ctx.getWebSockets(visitor).some(s => s !== ws && s.readyState === WebSocket.OPEN);
    const p = room.players.find(x => x.visitor === visitor);
    if (p && !still) {
      p.online = false;
      // The host walked off: hand over to someone still here
      if (visitor === room.host) {
        const next = room.players.find(x => x.online);
        if (next) room.host = next.visitor;
      }
      await this.save();
      this.broadcast();
    }
  }
  async webSocketError(ws: WebSocket) { await this.webSocketClose(ws); }

  async alarm() {
    const room = await this.load();
    if (!room) return;
    if (room.phase === "round" && Date.now() >= room.endsAt) {
      this.reveal();
      await this.save();
      this.broadcast();
    }
    if (Date.now() - room.touched > IDLE_MS) {
      for (const ws of this.ctx.getWebSockets()) ws.close(1000, "Room closed");
      await this.ctx.storage.deleteAll();
      this.data = null;
      return;
    }
    await this.ctx.storage.setAlarm(room.phase === "round" ? room.endsAt : room.touched + IDLE_MS);
  }

  private async startRound() {
    const room = this.data!;
    const b = await bank(this.env.ASSETS);
    const fresh = (ids: number[]) => ids.filter(id => !room.used.includes(id));
    const random = () => crypto.getRandomValues(new Uint32Array(1))[0];
    // First the pack, weighted so IPL turns up most and overseas leagues least; then the prompt
    const groups = [...b.idsFor(room.settings.packs)]
      .map(([pack, g]) => ({ pack, known: fresh(g.known), deep: fresh(g.deep), weight: PACK_WEIGHT[pack as keyof typeof PACK_WEIGHT] ?? 5 }))
      .filter(g => g.known.length + g.deep.length);
    let roll = random() % Math.max(1, groups.reduce((n, g) => n + g.weight, 0));
    const group = groups.find(g => (roll -= g.weight) < 0) ?? groups[0];
    // Four rounds in five from the well-known prompts; the fifth can be a deep cut (never an overseas league's)
    const deepCut = random() % 5 === 0 && group?.pack !== "leagues";
    let pool = group ? (deepCut && group.deep.length) || !group.known.length ? group.deep : group.known : [];
    if (!pool.length) pool = groups.flatMap(g => [...g.known, ...g.deep]);
    if (!pool.length) return "No prompts left in these packs";
    // Skip prompts with very few answers: a game needs room to manoeuvre
    let pick = 0;
    for (let tries = 0; tries < 12; tries++) {
      pick = pool[random() % pool.length];
      if ((await b.prompt(pick)).size >= 15) break;
    }
    const prompt = await b.prompt(pick);
    room.used.push(pick);
    room.round += 1;
    room.prompt = { id: prompt.id, text: prompt.text, kind: prompt.kind };
    room.phase = "round";
    room.endsAt = Date.now() + room.settings.seconds * 1000;
    room.answers = {};
    room.done = [];
    room.scored = null;
    await this.ctx.storage.setAlarm(room.endsAt);
    return null;
  }

  private reveal() {
    const room = this.data!;
    const names = Object.fromEntries(room.players.map(p => [p.visitor, p.name]));
    const everyone = Object.fromEntries(room.players.map(p => [p.visitor, room.answers[p.visitor] ?? []]));
    room.scored = scoreRound(everyone, names);
    room.history ??= {};
    for (const p of room.players) {
      const mine = room.scored[p.visitor] ?? [];
      p.score += mine.reduce((n, a) => n + a.runs, 0);
      (room.history[p.visitor] ??= []).push({ prompt: room.prompt?.text ?? "", runs: mine.map(a => a.runs) });
    }
    room.phase = "reveal";
  }

  private view(visitor: string): RoomView {
    const room = this.data!;
    const show = room.phase === "reveal" || room.phase === "final";
    return {
      code: room.code, you: visitor, host: visitor === room.host,
      players: room.players.map(p => ({ name: p.name, score: p.score, online: p.online, host: p.visitor === room.host, you: p.visitor === visitor, done: room.done.includes(p.visitor), found: room.answers[p.visitor]?.length ?? 0 })),
      settings: room.settings, phase: room.phase, round: room.round, prompt: room.prompt?.text ?? null, kind: room.prompt?.kind ?? null,
      endsAt: room.endsAt, now: Date.now(),
      mine: room.phase === "round" ? room.answers[visitor] ?? [] : null,
      reveal: show && room.scored ? room.players.map(p => ({ name: p.name, you: p.visitor === visitor, answers: room.scored![p.visitor] ?? [], runs: (room.scored![p.visitor] ?? []).reduce((n, a) => n + a.runs, 0) }))
        .sort((a, b) => b.runs - a.runs) : null,
      history: room.phase === "final" ? room.history?.[visitor] ?? [] : null,
    };
  }

  private broadcast() {
    for (const ws of this.ctx.getWebSockets()) {
      try { ws.send(JSON.stringify({ t: "state", state: this.view(this.ctx.getTags(ws)[0]) })); } catch { /* gone */ }
    }
  }
}
