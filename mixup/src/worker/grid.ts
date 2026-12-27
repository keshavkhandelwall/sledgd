/**
 * Cricket tic-tac-toe: two players on one code (or two people passing one phone). On your turn, pick a
 * square and name a player who fits its row and column. Right: the square is yours. A real player who
 * doesn't fit: your turn is gone. Thirty seconds a turn. One Durable Object per game.
 */
import { DurableObject } from "cloudflare:workers";
import { MAX_GUESS, cleanName, nameError, validVisitor } from "../shared/game";
import { FORFEIT_AFTER, TURN_SECONDS, deadlocked, fits, makeBoard, other, standInSquare, winner, type Board, type FanTeam, type GridCat, type Mark } from "../shared/grid";
import { bank } from "./bank";

interface Seat { visitor: string; name: string; online: boolean; team?: FanTeam }
interface Cell { mark: Mark; player: number; name: string }
interface GridData {
  code: string; host: string; local: boolean;
  seats: { X: Seat | null; O: Seat | null };
  phase: "lobby" | "play" | "over";
  board: Board | null; cells: (Cell | null)[]; turn: Mark; starts: Mark; endsAt: number;
  last: { mark: Mark; text: string; ok: boolean } | null;
  result: { mark: Mark | null; line: number[]; why?: string } | null;
  score: { X: number; O: number; draws: number };
  /** Matched with a stranger: one game, and a win counts for the winner's side */
  ranked?: boolean; credited?: boolean; missed?: { X: number; O: number };
  /** Who has named a player this game: a team win only counts once both sides have actually played */
  played?: { X: boolean; O: boolean };
  /** The seat played by the server when no one else was free, and when it moves next. Never sent to players */
  standIn?: Mark; standInAt?: number;
  touched: number;
}
export interface GridView {
  code: string; local: boolean; you: Mark | "both" | null; host: boolean;
  seats: { X: { name: string; online: boolean; team?: FanTeam } | null; O: { name: string; online: boolean; team?: FanTeam } | null };
  ranked: boolean;
  counts: boolean;
  phase: GridData["phase"]; rows: { label: string; full: string }[]; cols: { label: string; full: string }[];
  cells: ({ mark: Mark; name: string } | null)[]; turn: Mark; endsAt: number; now: number;
  last: GridData["last"]; result: GridData["result"]; score: GridData["score"];
  /** When the game is over: a few names that would have taken each square */
  answers: string[][] | null;
}

const IDLE_MS = 3 * 3_600_000;

export class Grid extends DurableObject<Env> {
  private data: GridData | null = null;

  private async load() {
    this.data ??= (await this.ctx.storage.get<GridData>("grid")) ?? null;
    return this.data;
  }
  private async save() {
    this.data!.touched = Date.now();
    await this.ctx.storage.put("grid", this.data);
  }

  async create(code: string, host: string, local: boolean) {
    if (await this.load()) return false;
    this.data = {
      code, host, local, seats: { X: null, O: null }, phase: "lobby", board: null, cells: Array(9).fill(null),
      turn: "X", starts: "X", endsAt: 0, last: null, result: null, score: { X: 0, O: 0, draws: 0 }, touched: Date.now(),
    };
    await this.save();
    await this.ctx.storage.setAlarm(Date.now() + IDLE_MS);
    return true;
  }

  /** Called by the Arena: two strangers, seats already taken; play starts once both are here */
  async createMatch(code: string, x: { visitor: string; name: string; team: FanTeam }, o: { visitor: string; name: string; team: FanTeam }, standIn?: Mark) {
    if (!(await this.create(code, x.visitor, false))) return false;
    const g = this.data!;
    g.seats = { X: { ...x, online: standIn === "X" }, O: { ...o, online: standIn === "O" } };
    g.ranked = true;
    if (standIn) g.standIn = standIn;
    await this.save();
    return true;
  }

  async exists() { return !!(await this.load()); }

  async fetch(request: Request) {
    if (request.headers.get("Upgrade") !== "websocket") return new Response("Expected a WebSocket", { status: 426 });
    if (!(await this.load())) return new Response("No such game", { status: 404 });
    const visitor = new URL(request.url).searchParams.get("visitor");
    if (!validVisitor(visitor)) return new Response("Bad visitor", { status: 400 });
    const pair = new WebSocketPair();
    this.ctx.acceptWebSocket(pair[1], [visitor]);
    return new Response(null, { status: 101, webSocket: pair[0] });
  }

  private markOf(visitor: string): Mark | "both" | null {
    const g = this.data!;
    if (g.local) return visitor === g.host ? "both" : null;
    return g.seats.X?.visitor === visitor ? "X" : g.seats.O?.visitor === visitor ? "O" : null;
  }

  async webSocketMessage(ws: WebSocket, raw: string | ArrayBuffer) {
    const g = await this.load();
    if (!g || typeof raw !== "string" || raw.length > 2000) return;
    const visitor = this.ctx.getTags(ws)[0];
    let msg: { t?: string; [k: string]: unknown };
    try { msg = JSON.parse(raw); } catch { return; }
    const tell = (error: string) => ws.send(JSON.stringify({ t: "error", error }));
    const mine = this.markOf(visitor), isHost = visitor === g.host;

    switch (msg.t) {
      case "hello": {
        const name = cleanName(msg.name), bad = nameError(name);
        if (bad) return tell(bad);
        if (g.local) {
          if (!isHost) { tell("This match is already in progress. Start your own from the home page."); ws.close(1000, "Full"); return; }
          const second = cleanName(msg.second) || "Player 2";
          g.seats = { X: { visitor, name, online: true }, O: { visitor, name: nameError(second) ? "Player 2" : second, online: true } };
          break;
        }
        const seat = (["X", "O"] as const).find(m => g.seats[m]?.visitor === visitor) ?? (g.ranked ? undefined : (["X", "O"] as const).find(m => !g.seats[m]));
        // Both seats taken by other people: no watching, just say so
        if (!seat) {
          tell("This match is already in progress. Start your own from the home page.");
          ws.close(1000, "Full");
          return;
        }
        g.seats[seat] = { ...g.seats[seat], visitor, name: g.ranked ? g.seats[seat]!.name : name, online: true };
        // A matched game starts as soon as both players are here
        if (g.ranked && g.phase === "lobby" && g.seats.X?.online && g.seats.O?.online) await this.newBoard(false);
        break;
      }
      case "start":
      case "again": {
        if (!isHost || g.ranked || (msg.t === "start" ? g.phase !== "lobby" : g.phase !== "over")) return;
        if (!g.seats.X || !g.seats.O) return tell("Waiting for someone to join");
        await this.newBoard(msg.t === "again");
        break;
      }
      case "move": {
        if (g.phase !== "play" || !mine || (mine !== "both" && mine !== g.turn)) return;
        const cell = Number(msg.cell), guess = typeof msg.guess === "string" ? msg.guess.slice(0, MAX_GUESS) : "";
        if (!Number.isInteger(cell) || cell < 0 || cell > 8 || g.cells[cell]) return;
        const b = await bank(this.env.ASSETS), cats = await b.gridCats();
        const row = cats[g.board!.rows[Math.floor(cell / 3)]], col = cats[g.board!.cols[cell % 3]];
        const used = new Set(g.cells.filter(Boolean).map(c => c!.player));
        const valid = new Map(fits(row, col).filter(id => !used.has(id)).map(id => [id, 0]));
        const id = b.players.find(guess, valid);
        if (id === null) return ws.send(JSON.stringify({ t: "verdict", ok: false, text: `Nobody called "${guess.trim()}" in our records. Still your turn.` }));
        const name = b.players.players[id][0];
        if (used.has(id)) return ws.send(JSON.stringify({ t: "verdict", ok: false, text: `${name} is already on the board. Still your turn.` }));
        if (g.missed) g.missed[g.turn] = 0;
        g.played = { X: false, O: false, ...g.played, [g.turn]: true };
        if (valid.has(id)) {
          g.cells[cell] = { mark: g.turn, player: id, name };
          g.last = { mark: g.turn, text: `${name}: ${row.label} and ${col.label}`, ok: true };
        } else {
          g.last = { mark: g.turn, text: `${name} doesn't fit ${row.label} and ${col.label}`, ok: false };
        }
        await this.nextTurn();
        break;
      }
      case "pass": {
        if (g.phase !== "play" || !mine || (mine !== "both" && mine !== g.turn)) return;
        if (g.missed) g.missed[g.turn] = 0;
        g.last = { mark: g.turn, text: "Passed", ok: false };
        await this.nextTurn();
        break;
      }
      case "leave": {
        if (g.local) break;
        for (const m of ["X", "O"] as const) if (g.seats[m]?.visitor === visitor && g.phase === "lobby") g.seats[m] = null;
        break;
      }
      default:
        return;
    }
    await this.save();
    await this.credit();
    await this.broadcast();
    if (g.phase === "play") await this.ctx.storage.setAlarm(this.wakeAt());
  }

  /** Next alarm: the stand-in's move, the turn clock, or the idle clean-up */
  private wakeAt() {
    const g = this.data!;
    if (g.phase !== "play") return g.touched + IDLE_MS;
    return g.turn === g.standIn && g.standInAt ? Math.min(g.standInAt, g.endsAt) : g.endsAt;
  }

  /** The stand-in takes its turn like a person would: usually right, sometimes not */
  private async standInMove() {
    const g = this.data!;
    const b = await bank(this.env.ASSETS), cats = await b.gridCats();
    const cat = (i: number) => [cats[g.board!.rows[Math.floor(i / 3)]], cats[g.board!.cols[i % 3]]] as const;
    const used = new Set(g.cells.filter(Boolean).map(c => c!.player));
    const fitting = (i: number) => fits(...cat(i)).filter(id => !used.has(id));
    const open = g.cells.map((c, i) => !c && fitting(i).length > 0);
    const random = () => crypto.getRandomValues(new Uint32Array(1))[0] / 2 ** 32;
    const cell = standInSquare(g.cells.map(c => c?.mark ?? null), g.turn, open, random);
    const roll = random();
    g.standInAt = undefined;
    if (cell === null || roll < 0.05) {
      g.last = { mark: g.turn, text: "Passed", ok: false };
    } else {
      const [row, col] = cat(cell);
      if (roll < 0.2) {
        // A well-known name from the row who doesn't fit the column
        const colIds = new Set(col.ids);
        const wrong = row.ids.filter(id => !colIds.has(id) && !used.has(id)).slice(0, 15);
        const id = wrong[Math.floor(random() * wrong.length)];
        if (id === undefined) g.last = { mark: g.turn, text: "Passed", ok: false };
        else g.last = { mark: g.turn, text: `${b.players.players[id][0]} doesn't fit ${row.label} and ${col.label}`, ok: false };
      } else {
        const options = fitting(cell).slice(0, 10);
        const id = options[Math.floor(random() * options.length)];
        const name = b.players.players[id][0];
        g.cells[cell] = { mark: g.turn, player: id, name };
        g.last = { mark: g.turn, text: `${name}: ${row.label} and ${col.label}`, ok: true };
      }
      g.played = { X: false, O: false, ...g.played, [g.turn]: true };
    }
    if (g.missed) g.missed[g.turn] = 0;
    await this.nextTurn();
  }

  /** When the stand-in's turn comes round: think for a few seconds, longer now and then */
  private scheduleStandIn() {
    const g = this.data!;
    if (g.phase !== "play" || g.turn !== g.standIn) return;
    const [a, b] = Array.from(crypto.getRandomValues(new Uint32Array(2)), n => n / 2 ** 32);
    // Mostly 3.5 to 14.5 seconds; one turn in seven, 17 to 25. Always inside the 30-second clock
    g.standInAt = Date.now() + (a < 0.15 ? 17_000 + b * 8_000 : 3_500 + b * 11_000);
  }

  /** A matched game's win goes on the team table, once */
  private async credit() {
    const g = this.data!;
    if (!counts(g) || g.credited) return;
    // The stand-in's side never gets a win or a loss: only the real player's result is recorded
    const side = (m: Mark) => (m === g.standIn ? null : g.seats[m]?.team ?? null);
    const won = g.result!.mark!;
    g.credited = true;
    await this.save();
    await this.env.ARENA.get(this.env.ARENA.idFromName("main")).result(side(won), side(other(won)));
  }

  private async newBoard(rematch: boolean) {
    const g = this.data!;
    const cats = await (await bank(this.env.ASSETS)).gridCats();
    const random = () => crypto.getRandomValues(new Uint32Array(1))[0] / 2 ** 32;
    g.board = makeBoard(cats, random);
    g.cells = Array(9).fill(null);
    if (rematch) g.starts = other(g.starts);
    g.turn = g.starts;
    g.last = null;
    g.result = null;
    g.missed = { X: 0, O: 0 };
    g.played = { X: false, O: false };
    g.phase = "play";
    g.endsAt = Date.now() + TURN_SECONDS * 1000;
    this.scheduleStandIn();
  }

  private async nextTurn() {
    const g = this.data!;
    const marks = g.cells.map(c => c?.mark ?? null);
    const won = winner(marks);
    let stuck = false;
    if (!won && !g.cells.every(Boolean)) {
      // Which empty squares can still be answered with someone not already on the board
      const b = await bank(this.env.ASSETS), cats = await b.gridCats();
      const used = new Set(g.cells.filter(Boolean).map(c => c!.player));
      const open = g.cells.map((c, i) => !c && fits(cats[g.board!.rows[Math.floor(i / 3)]], cats[g.board!.cols[i % 3]]).some(id => !used.has(id)));
      stuck = deadlocked(marks, open);
    }
    if (won || stuck || g.cells.every(Boolean)) {
      g.result = won ? { mark: won.mark, line: won.line } : { mark: null, line: [], why: stuck ? "Nobody can make three in a row any more" : undefined };
      if (won) g.score[won.mark] += 1;
      else g.score.draws += 1;
      g.phase = "over";
      return;
    }
    g.turn = other(g.turn);
    g.endsAt = Date.now() + TURN_SECONDS * 1000;
    this.scheduleStandIn();
  }

  async webSocketClose(ws: WebSocket) {
    const g = await this.load();
    if (!g) return;
    const visitor = this.ctx.getTags(ws)[0];
    if (this.ctx.getWebSockets(visitor).some(s => s !== ws && s.readyState === WebSocket.OPEN)) return;
    for (const m of ["X", "O"] as const) if (g.seats[m]?.visitor === visitor) g.seats[m]!.online = false;
    await this.save();
    await this.broadcast();
  }
  async webSocketError(ws: WebSocket) { await this.webSocketClose(ws); }

  async alarm() {
    const g = await this.load();
    if (!g) return;
    if (g.phase === "play" && g.turn === g.standIn && g.standInAt && Date.now() >= g.standInAt - 250 && Date.now() < g.endsAt - 250) {
      await this.standInMove();
      await this.save();
      await this.credit();
      await this.broadcast();
    } else if (g.phase === "play" && Date.now() >= g.endsAt - 250) {
      g.last = { mark: g.turn, text: "Out of time", ok: false };
      const missed = g.missed ? ++g.missed[g.turn] : 0;
      // Gone quiet for several turns in a row (or gone altogether): the other player takes the game
      if (!g.local && missed >= FORFEIT_AFTER) {
        const by = other(g.turn);
        g.result = { mark: by, line: [] };
        g.score[by] += 1;
        g.last = { mark: g.turn, text: `Missed ${FORFEIT_AFTER} turns in a row`, ok: false };
        g.phase = "over";
      } else await this.nextTurn();
      await this.save();
      await this.credit();
      await this.broadcast();
    }
    if (Date.now() - g.touched > IDLE_MS) {
      for (const ws of this.ctx.getWebSockets()) ws.close(1000, "Game closed");
      await this.ctx.storage.deleteAll();
      this.data = null;
      return;
    }
    await this.ctx.storage.setAlarm(this.wakeAt());
  }

  private async broadcast() {
    const g = this.data!;
    let answers: string[][] | null = null;
    let heads: { rows: GridCat[]; cols: GridCat[] } = { rows: [], cols: [] };
    if (g.board) {
      const b = await bank(this.env.ASSETS), cats = await b.gridCats();
      heads = { rows: g.board.rows.map(i => cats[i]), cols: g.board.cols.map(i => cats[i]) };
      if (g.phase === "over") {
        answers = Array.from({ length: 9 }, (_, cell) =>
          fits(heads.rows[Math.floor(cell / 3)], heads.cols[cell % 3]).slice(0, 3).map(id => b.players.players[id][0]));
      }
    }
    for (const ws of this.ctx.getWebSockets()) {
      try { ws.send(JSON.stringify({ t: "state", state: this.view(this.ctx.getTags(ws)[0], heads, answers) })); } catch { /* gone */ }
    }
  }

  private view(visitor: string, heads: { rows: GridCat[]; cols: GridCat[] }, answers: string[][] | null): GridView {
    const g = this.data!;
    const seat = (s: Seat | null) => (s ? { name: s.name, online: s.online, team: s.team } : null);
    const head = (c: GridCat) => ({ label: c.label, full: c.full });
    return {
      code: g.code, local: g.local, ranked: !!g.ranked, counts: counts(g), you: this.markOf(visitor), host: visitor === g.host,
      seats: { X: seat(g.seats.X), O: seat(g.seats.O) }, phase: g.phase,
      rows: heads.rows.map(head), cols: heads.cols.map(head),
      cells: g.cells.map(c => (c ? { mark: c.mark, name: c.name } : null)), turn: g.turn, endsAt: g.endsAt, now: Date.now(),
      last: g.last, result: g.result, score: g.score, answers,
    };
  }
}

/** A finished matched game goes on the team table only if someone won and both sides named at least one player */
function counts(g: GridData) {
  return !!g.ranked && g.phase === "over" && !!g.result?.mark && !!g.played?.X && !!g.played?.O;
}

