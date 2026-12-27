/**
 * Mix-Up's server: every game is a room, alone or with friends. Everything else is the site's files.
 * Answers are marked in the room, so the browser never holds the answer lists.
 */
import { MAX_GUESS, ROOM_CODE, TODAY_BALLS, dayNumber, indiaDay, newCode, validVisitor } from "../shared/game";
import { bank } from "./bank";
import { todaysPrompts } from "./today";

export { Room } from "./room";
export { Grid } from "./grid";
export { Arena } from "./arena";

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });
const fail = (error: string, status = 400) => json({ success: false, error }, status);

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url), path = url.pathname;
    // The answer lists live in the site's files but are only for the Worker
    if (path.startsWith("/_bank")) return new Response("Not found", { status: 404 });
    if (!path.startsWith("/api/")) return env.ASSETS.fetch(request);
    try {
      return await api(request, env, url);
    } catch (err) {
      console.error(path, err);
      return fail("Something went wrong. Try again in a moment.", 500);
    }
  },
} satisfies ExportedHandler<Env>;

async function api(request: Request, env: Env, url: URL): Promise<Response> {
  const path = url.pathname;
  const body = request.method === "POST" ? await request.json().catch(() => ({})) as Record<string, unknown> : {};
  // ── Rooms ──
  if (path === "/api/room" && request.method === "POST") {
    if (!validVisitor(body.visitor)) return fail("Bad request");
    for (let tries = 0; tries < 8; tries++) {
      const code = newCode();
      // A code belongs to one game of either kind, never both
      if (await env.GRID.get(env.GRID.idFromName(code)).exists()) continue;
      if (await env.ROOM.get(env.ROOM.idFromName(code)).create(code, body.visitor)) return json({ success: true, code });
    }
    return fail("Couldn't make a room. Try again.", 503);
  }
  const m = path.match(/^\/api\/room\/([A-Z]{5})$/);
  if (m) {
    if (!ROOM_CODE.test(m[1])) return fail("No such room", 404);
    return env.ROOM.get(env.ROOM.idFromName(m[1])).fetch(request);
  }
  // ── Today's Mix-Up ──
  if (path === "/api/today" && request.method === "GET") {
    const day = indiaDay(), b = await bank(env.ASSETS);
    const balls = await Promise.all((await todaysPrompts(env.ASSETS, day)).map(async id => { const p = await b.prompt(id); return { text: p.text, kind: p.kind }; }));
    return json({ success: true, day, number: dayNumber(day), balls });
  }
  if (path === "/api/today/guess" && request.method === "POST") {
    // Today, or yesterday for an over started just before midnight
    const day = String(body.day), ball = Number(body.ball), guess = typeof body.guess === "string" ? body.guess.slice(0, MAX_GUESS) : "";
    if (![indiaDay(), indiaDay(Date.now() - 3_600_000)].includes(day) || !Number.isInteger(ball) || ball < 0 || ball >= TODAY_BALLS || !guess.trim()) return fail("Bad request");
    const ids = await todaysPrompts(env.ASSETS, day);
    if (!ids[ball]) return fail("Bad request");
    const verdict = (await (await bank(env.ASSETS)).prompt(ids[ball])).judge(guess);
    return json({ success: true, ...verdict });
  }
  // ── Random opponents and the team table ──
  const arena = () => env.ARENA.get(env.ARENA.idFromName("main"));
  if (path === "/api/match") return arena().fetch(request);
  if (path === "/api/teams") return json({ success: true, ...(await arena().table()) });
  // Which kind of game a typed code belongs to
  const w = path.match(/^\/api\/which\/([A-Z]{5})$/);
  if (w && ROOM_CODE.test(w[1])) return json({ success: true, kind: await env.GRID.get(env.GRID.idFromName(w[1])).exists() ? "grid" : await env.ROOM.get(env.ROOM.idFromName(w[1])).exists() ? "room" : null });
  // ── Tic-tac-toe ──
  if (path === "/api/grid" && request.method === "POST") {
    if (!validVisitor(body.visitor)) return fail("Bad request");
    for (let tries = 0; tries < 8; tries++) {
      const code = newCode();
      if (await env.ROOM.get(env.ROOM.idFromName(code)).exists()) continue;
      if (await env.GRID.get(env.GRID.idFromName(code)).create(code, body.visitor, body.local === true)) return json({ success: true, code });
    }
    return fail("Couldn't start a game. Try again.", 503);
  }
  const g = path.match(/^\/api\/grid\/([A-Z]{5})$/);
  if (g) {
    if (!ROOM_CODE.test(g[1])) return fail("No such game", 404);
    return env.GRID.get(env.GRID.idFromName(g[1])).fetch(request);
  }
  return fail("Not found", 404);
}
