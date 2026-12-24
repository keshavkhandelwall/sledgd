/**
 * Mix-Up's server: every game is a room, alone or with friends. Everything else is the site's files.
 * Answers are marked in the room, so the browser never holds the answer lists.
 */
import { ROOM_CODE, validVisitor } from "../shared/game";

export { Room } from "./room";

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });
const fail = (error: string, status = 400) => json({ success: false, error }, status);

function randomCode(alphabet: string, length: number) {
  const bytes = crypto.getRandomValues(new Uint8Array(length));
  return [...bytes].map(b => alphabet[b % alphabet.length]).join("");
}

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
    for (let tries = 0; tries < 5; tries++) {
      const code = randomCode("ABCDEFGHJKLMNPQRSTUVWXYZ", 5);
      const stub = env.ROOM.get(env.ROOM.idFromName(code));
      if (await stub.create(code, body.visitor)) return json({ success: true, code });
    }
    return fail("Couldn't make a room. Try again.", 503);
  }
  const m = path.match(/^\/api\/room\/([A-Z]{5})$/);
  if (m) {
    if (!ROOM_CODE.test(m[1])) return fail("No such room", 404);
    return env.ROOM.get(env.ROOM.idFromName(m[1])).fetch(request);
  }
  return fail("Not found", 404);
}
