import { useCallback, useEffect, useRef, useState } from "react";
import type { CSSProperties, FormEvent } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { BottomNav } from "../components/Navigation";
import { authFetch } from "../services/auth";
import { SHOTS, boardHeadline, boardName, challengeText, guestId, loadLongShot, longShotStreak, recentChallenge, rememberChallenge, saveBoardName, saveShots, shareText, suggest, totalOf } from "../game/longshot";
import type { Board, Shot } from "../game/longshot";

interface Game { day: number; number: number; today: number; seconds: number; prompts: { text: string; type: "player" | "word"; answers: number }[]; names: string[]; answered: Omit<Shot, "text">[]; challenge: string | null }
interface Landed extends Shot { percent: number | null }

const ground = "linear-gradient(170deg, #14304f 0%, #1c4a63 48%, #24703f 48.2%, #174d2b 100%)";
const primary: CSSProperties = { padding: "14px 24px", borderRadius: 100, border: "none", background: "var(--accent)", color: "var(--on-accent)", fontFamily: "var(--font-main)", fontSize: 15, fontWeight: 800, cursor: "pointer" };
const quiet: CSSProperties = { ...primary, background: "none", border: "1px solid var(--border-strong)", color: "var(--text-primary)" };
const card: CSSProperties = { background: "var(--bg-card)", border: "1px solid var(--border)", borderRadius: 18 };

/** The ball's path: 0 to 100 metres from left to right, with the rope at 65. */
function Flight({ metres }: { metres: number }) {
  const x = (m: number) => 24 + m * 2.92, base = 118, end = x(metres), top = base - 24 - metres * 0.82;
  const path = `M24 ${base - 6} Q ${(24 + end) / 2} ${top * 2 - base} ${end} ${base}`;
  return (
    <svg viewBox="0 0 340 146" role="img" aria-label={metres ? `The ball travelled ${metres} metres` : "No shot"} style={{ display: "block", width: "100%" }}>
      <style>{`@keyframes ls-fly{from{stroke-dashoffset:1}to{stroke-dashoffset:0}}@keyframes ls-land{0%,85%{opacity:0}100%{opacity:1}}
        @media (prefers-reduced-motion: reduce){.ls-a{animation:none!important}}`}</style>
      <line x1="14" x2="326" y1={base} y2={base} stroke="rgba(255,255,255,0.35)" strokeWidth="1.5" />
      {[25, 50, 75, 100].map(m => (
        <g key={m}>
          <line x1={x(m)} x2={x(m)} y1={base} y2={base + 6} stroke="rgba(255,255,255,0.5)" />
          <text x={x(m)} y={base + 20} textAnchor="middle" fontSize="11" fill="rgba(255,255,255,0.85)">{m}m</text>
        </g>
      ))}
      <line x1={x(65)} x2={x(65)} y1={base - 7} y2={base} stroke="#fff" strokeWidth="4" strokeLinecap="round" />
      <path d={`M24 ${base} v-20 M19 ${base} v-14 M29 ${base} v-14`} stroke="#f2d9a6" strokeWidth="2.5" strokeLinecap="round" />
      {metres > 0 && <>
        <path className="ls-a" d={path} pathLength={1} fill="none" stroke="#fff" strokeWidth="2.5" strokeDasharray="1" strokeLinecap="round" style={{ animation: "ls-fly 0.9s ease-out both" }} />
        <circle className="ls-a" cx={end} cy={base - 3} r="5.5" fill="#d8453b" stroke="#fff" strokeWidth="1.5" style={{ animation: "ls-land 0.95s linear both" }} />
      </>}
    </svg>
  );
}

/** The over so far: a circle per ball with its metres */
function Over({ shots, now }: { shots: Shot[]; now?: number }) {
  return (
    <ol aria-label="This over" style={{ display: "grid", gridTemplateColumns: `repeat(${SHOTS}, 1fr)`, gap: 8, listStyle: "none", margin: "0 0 18px", padding: 0 }}>
      {Array.from({ length: SHOTS }, (_, q) => {
        const s = shots.find(x => x.q === q), playing = q === now;
        return (
          <li key={q} aria-label={`Ball ${q + 1}: ${s ? (s.metres ? `${s.metres} metres` : "dot ball") : playing ? "now" : "to come"}`} style={{
            aspectRatio: "1", maxWidth: 58, width: "100%", justifySelf: "center", boxSizing: "border-box", borderRadius: "50%", display: "grid", placeItems: "center", fontSize: 15, fontWeight: 800, fontVariantNumeric: "tabular-nums",
            background: s ? (s.metres >= 65 ? "var(--accent)" : "var(--bg-card)") : "none", color: s && s.metres >= 65 ? "var(--on-accent)" : "var(--text-primary)",
            border: playing ? "2px solid var(--accent)" : `1px ${s ? "solid" : "dashed"} var(--border-strong)`,
          }}>{s ? (s.metres || <span style={{ width: 7, height: 7, borderRadius: "50%", background: "currentColor" }} />) : ""}</li>
        );
      })}
    </ol>
  );
}

const verdict = (m: number) => m === 0 ? "Dot ball, out of time" : m < 30 ? "Pushed for one" : m < 65 ? "Down to the rope" : m < 80 ? "Six" : m < 92 ? "Into the stands" : "Out of the ground";

/** Long Shot on the Play and Home pages */
export function LongShotCard() {
  const navigate = useNavigate();
  const [save] = useState(loadLongShot);
  const [today] = useState(() => Math.floor((Date.now() + 5.5 * 3_600_000) / 86_400_000));
  const shots = save.day === today ? save.shots.filter(s => s.text) : [], streak = longShotStreak(save, today), done = shots.length >= SHOTS;
  return (
    <button onClick={() => navigate("/longshot")} style={{ width: "100%", textAlign: "left", cursor: "pointer", fontFamily: "var(--font-main)", color: "#fff", border: "none", borderRadius: 20, padding: 20, background: "linear-gradient(150deg, #1d5170 0%, #132c49 100%)" }}>
      <span style={{ display: "flex", justifyContent: "space-between", gap: 12, fontSize: 12, fontWeight: 700, color: "rgba(255,255,255,0.85)" }}>
        <span>Daily trivia</span>
        <span>{streak ? `${streak} ${streak === 1 ? "day" : "days"} in a row` : ""}</span>
      </span>
      <span style={{ display: "block", fontFamily: "var(--font-display)", fontSize: 25, fontWeight: 800, letterSpacing: "-0.03em", margin: "12px 0 6px" }}>Long Shot</span>
      <span style={{ display: "block", fontSize: 14, lineHeight: 1.5, color: "rgba(255,255,255,0.9)" }}>
        {done ? `You hit ${totalOf(shots)}m in today's over. A new one at midnight.` : "One over, six balls. Give answers nobody else will think of. How far can you hit?"}
      </span>
      <span style={{ display: "inline-block", marginTop: 16, padding: "11px 20px", borderRadius: 100, background: "#fff", color: "#132c49", fontSize: 13, fontWeight: 800 }}>{done ? "See your over" : shots.length ? "Carry on" : "Face today's over"}</span>
    </button>
  );
}

export default function LongShot() {
  const [params] = useSearchParams();
  const day = params.get("day") ?? "", code = params.get("c") ?? "";
  // A new day is a new game: start from scratch rather than carrying state across
  return <Round key={`${day}|${code}`} dayParam={day} code={code} />;
}

function Round({ dayParam, code }: { dayParam: string; code: string }) {
  const navigate = useNavigate();
  const [game, setGame] = useState<Game | null>(null);
  const [board, setBoard] = useState<Board | null>(null);         // the challenge this link is for
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [shots, setShots] = useState<Shot[]>([]);
  const [current, setCurrent] = useState<number | null>(null);   // prompt being played
  const [landed, setLanded] = useState<Landed | null>(null);      // result on screen
  const daily = !!game && game.number === game.today;

  useEffect(() => {
    let gone = false;
    const voter = `voter=${encodeURIComponent(guestId())}`;
    const load = async () => {
      let day = dayParam;
      if (code) {
        const res = await authFetch(`/api/longshot/challenge/${encodeURIComponent(code)}?${voter}`), found = await res.json();
        if (gone) return;
        if (!found.success) return setError(found.error || "That challenge didn't load.");
        if (!found.playable && !found.finished) return setError("The prompts have changed since this link was made, so this over can't be played any more.");
        setBoard(found);
        day = String(found.day);
      }
      const res = await authFetch(`/api/longshot?${voter}${day ? `&day=${encodeURIComponent(day)}` : ""}${code ? `&c=${encodeURIComponent(code)}` : ""}`);
      const data = await res.json();
      if (gone) return;
      if (!data.success) return setError(data.error || "Long Shot didn't load.");
      const local = loadLongShot(), isToday = data.number === data.today;
      // The server's copy wins; this device fills in anything that wasn't stored
      const had: Shot[] = (data as Game).answered.map(a => ({ ...a, text: data.prompts[a.q].text }));
      if (isToday && local.day === data.day) for (const s of local.shots) if (s.text && data.prompts[s.q]?.text === s.text && !had.some(h => h.q === s.q)) had.push(s);
      if (isToday && had.length) saveShots(data.day, had);
      setError("");
      setShots(had);
      setGame(data);
    };
    load().catch(() => { if (!gone) setError("Couldn't reach Sledgd. Check your connection and try again."); });
    return () => { gone = true; };
  }, [dayParam, code, attempt]);

  const land = useCallback((result: Landed) => {
    setLanded(result);
    setShots(before => {
      const next = [...before.filter(s => s.q !== result.q), { q: result.q, text: result.text, name: result.name, metres: result.metres }];
      if (game && daily) saveShots(game.day, next);
      return next;
    });
  }, [game, daily]);

  const nextUp = game ? game.prompts.findIndex((_, q) => !shots.some(s => s.q === q)) : -1;
  const goOn = () => { setLanded(null); setCurrent(nextUp === -1 ? null : nextUp); window.scrollTo(0, 0); };

  let body;
  if (error) body = (
    <div style={{ ...card, padding: 22 }}>
      <p style={{ margin: "0 0 16px", fontSize: 15 }}>{error}</p>
      <button style={primary} onClick={() => { setError(""); setAttempt(n => n + 1); }}>Try again</button>
    </div>
  );
  else if (board && !board.playable) body = <Challenge day={board.day} total={0} code={code} />;   // played before the prompts changed: only the scoreboard still makes sense
  else if (!game) body = <p role="status" style={{ color: "var(--text-secondary)", fontSize: 15 }}>Loading the prompts…</p>;
  else if (landed) body = <LandedView landed={landed} shots={shots} last={nextUp === -1} onNext={goOn} />;
  else if (current !== null) body = <Question key={current} game={game} shots={shots} q={current} code={code} onLand={land} />;
  else if (nextUp === -1) body = <Scorecard game={game} shots={shots} daily={daily} code={code || game.challenge || ""} />;
  else body = <Intro game={game} started={shots.length} daily={daily} board={board} onStart={goOn} />;

  return (
    <div style={{ minHeight: "100vh", background: "var(--page-bg)", color: "var(--text-primary)", fontFamily: "var(--font-main)", paddingBottom: current === null ? 120 : 40 }}>
      <div style={{ maxWidth: 560, margin: "0 auto", padding: "18px 20px 0" }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, marginBottom: 16 }}>
          <button onClick={() => navigate("/play")} style={{ background: "none", border: "none", padding: "10px 0", color: "var(--text-secondary)", fontFamily: "var(--font-main)", fontSize: 14, fontWeight: 700, cursor: "pointer" }}>Back to Play</button>
          {game && <span style={{ fontSize: 14, fontWeight: 800, fontVariantNumeric: "tabular-nums" }}>{totalOf(shots)}m</span>}
        </div>
        {body}
      </div>
      {current === null && <BottomNav active="play" />}
    </div>
  );
}

function Intro({ game, started, daily, board, onStart }: { game: Game; started: number; daily: boolean; board: Board | null; onStart: () => void }) {
  const navigate = useNavigate();
  const [name, setName] = useState(boardName);
  const [earlier] = useState(() => (daily && !board ? recentChallenge(game.day) : null));
  const host = board?.players.find(p => p.host);
  const begin = (e: FormEvent) => { e.preventDefault(); if (board) saveBoardName(name); onStart(); };
  const rules = (
    <ul style={{ paddingLeft: 20, margin: "20px 0", fontSize: 15, lineHeight: 1.6 }}>
      <li>Six balls, one over. Each ball is a prompt with {game.seconds} seconds to answer.</li>
      <li>The answer everyone gives goes 10 metres. One hardly anyone thinks of goes close to 100.</li>
      <li>A wrong answer costs you nothing but time, so have another go.</li>
    </ul>
  );
  return (
    <div>
      <div style={{ background: ground, color: "#fff", borderRadius: 22, padding: "24px 22px 14px" }}>
        <h1 style={{ fontFamily: "var(--font-display)", fontSize: 38, letterSpacing: "-0.04em", lineHeight: 1.05, margin: 0, overflowWrap: "anywhere" }}>{host ? `${host.name} hit ${host.total}m` : "Long Shot"}</h1>
        <p style={{ margin: "8px 0 0", fontSize: 14, color: "rgba(255,255,255,0.9)" }}>{host ? `Same six balls. Can you hit further?${board && board.players.length > 1 ? ` ${board.players.length - 1} ${board.players.length === 2 ? "friend has" : "friends have"} tried.` : ""}` : daily ? `Game ${game.number}` : `Game ${game.number}, practice only`}</p>
        <Flight metres={92} />
      </div>
      {board ? <div style={{ height: 18 }} /> : rules}
      <form onSubmit={begin}>
        {board && <NameBox name={name} onChange={setName} />}
        <button type="submit" disabled={!!board && !name.trim()} style={{ ...primary, width: "100%", opacity: board && !name.trim() ? 0.55 : 1 }}>{started ? `Carry on from ball ${started + 1}` : "Take guard"}</button>
      </form>
      {earlier && <button style={{ ...quiet, width: "100%", marginTop: 10 }} onClick={() => navigate(`/longshot?c=${earlier}`)}>See how your last challenge went</button>}
      {board && rules}
      <SmallPrint />
    </div>
  );
}

function NameBox({ name, onChange }: { name: string; onChange: (n: string) => void }) {
  return (
    <label style={{ display: "block", fontSize: 14, fontWeight: 700, marginBottom: 12 }}>Your name, for the scoreboard
      <input value={name} onChange={e => onChange(e.target.value)} maxLength={20} autoComplete="nickname" style={{ display: "block", boxSizing: "border-box", width: "100%", marginTop: 6, padding: "13px 16px", borderRadius: 14, border: "1px solid var(--border-strong)", background: "var(--bg-card)", color: "var(--text-primary)", fontFamily: "var(--font-main)", fontSize: 16 }} />
    </label>
  );
}

/** Send text to the phone's share sheet, or copy it. Resolves to what to tell the player. */
async function sendText(text: string) {
  try {
    if (navigator.share && matchMedia("(pointer: coarse)").matches) { await navigator.share({ text }); return ""; }
    await navigator.clipboard.writeText(text);
    return "Copied. Paste it in a chat.";
  } catch (err) {
    return err instanceof DOMException && err.name === "AbortError" ? "" : "Couldn't copy it from this browser.";
  }
}

/** Beat Your Friend, under a finished over: make a link, or see who has hit further */
function Challenge({ day, total, code }: { day: number; total: number; code: string }) {
  const [board, setBoard] = useState<Board | null>(null);
  const [name, setName] = useState(boardName);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(!!code);

  const call = useCallback(async (path: string, body?: object) => {
    setBusy(true);
    try {
      const url = `/api/longshot/challenge${path}`;
      const res = await (body ? authFetch(url, { method: "POST", body: JSON.stringify({ ...body, voterId: guestId() }) }) : authFetch(`${url}?voter=${encodeURIComponent(guestId())}`));
      const data = await res.json();
      if (!data.success) throw new Error(data.error);
      setBoard(data);
      rememberChallenge(data.code, data.day);
      return data as Board;
    } catch (err) {
      setNote(err instanceof Error && !(err instanceof TypeError) && err.message ? err.message : "Couldn't reach Sledgd. Try again.");
      return null;
    } finally { setBusy(false); }
  }, []);

  // Arriving with a link: go straight on the board under the name given at the start
  useEffect(() => {
    if (!code) return;
    const known = boardName();
    void Promise.resolve().then(() => call(`/${code}`)).then(b => { if (b && !b.joined && b.finished && known) void call(`/${code}/join`, { name: known }); });
  }, [code, call]);

  const link = (b: Board) => challengeText(b.players.find(p => p.you)?.total ?? total, `${location.origin}/longshot?c=${b.code}`);
  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!name.trim() || busy) return;
    setNote("");
    saveBoardName(name);
    if (code) return void call(`/${code}/join`, { name });
    const made = await call("", { day, name });
    if (made) setNote(await sendText(link(made)));
  }

  return (
    <section aria-label="Beat your friend" style={{ ...card, padding: 18, margin: "16px 0" }}>
      <h2 style={{ fontFamily: "var(--font-display)", fontSize: 22, letterSpacing: "-0.02em", margin: "0 0 6px" }}>{board?.joined ? boardHeadline(board.players) : "Beat your friend"}</h2>
      {!board && busy ? <p style={{ fontSize: 14, margin: 0 }}>Loading the scoreboard…</p>
        : board?.joined ? <>
          <ol style={{ listStyle: "none", margin: "10px 0 14px", padding: 0 }}>
            {board.players.map((p, i) => (
              <li key={i} style={{ borderTop: i ? "1px solid var(--border)" : "none" }}>
                <details>
                  <summary style={{ display: "flex", justifyContent: "space-between", gap: 12, padding: "12px 0", cursor: "pointer", fontSize: 16, fontWeight: 700 }}>
                    <span style={{ minWidth: 0, overflowWrap: "anywhere" }}>{i + 1}. {p.name}{p.you ? " (you)" : ""} <span style={{ fontSize: 13, fontWeight: 600, color: "var(--text-secondary)", textDecoration: "underline", whiteSpace: "nowrap" }}>see answers</span></span>
                    <span style={{ fontVariantNumeric: "tabular-nums", fontWeight: 800 }}>{p.total}m</span>
                  </summary>
                  <ol style={{ margin: "0 0 12px", paddingLeft: 22, fontSize: 14, lineHeight: 1.7 }}>{p.shots?.map((s, q) => <li key={q}>{s.name ?? "Dot ball"}, {s.metres}m</li>)}</ol>
                </details>
              </li>
            ))}
          </ol>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
            <button style={{ ...primary, flex: "1 1 150px" }} onClick={() => void sendText(link(board)).then(setNote)}>Send the link</button>
            <button style={{ ...quiet, flex: "1 1 110px" }} disabled={busy} onClick={() => { setNote(""); void call(`/${board.code}`); }}>{busy ? "Checking…" : "Refresh"}</button>
          </div>
        </> : <form onSubmit={e => void submit(e)}>
          <p style={{ fontSize: 14, lineHeight: 1.5, margin: "0 0 14px" }}>{code ? "Add your name to see how you compare." : "Send a friend the same six balls and see who hits further."}</p>
          <NameBox name={name} onChange={setName} />
          <button type="submit" disabled={busy || !name.trim()} style={{ ...primary, width: "100%", opacity: busy || !name.trim() ? 0.55 : 1 }}>{code ? "Show the scoreboard" : "Challenge a friend"}</button>
        </form>}
      <p role="status" style={{ minHeight: note ? 20 : 0, fontSize: 14, margin: note ? "10px 0 0" : 0 }}>{note}</p>
    </section>
  );
}

function SmallPrint() {
  const link = { color: "var(--text-secondary)" };
  return (
    <p style={{ fontSize: 12, lineHeight: 1.6, color: "var(--text-secondary)", margin: "20px 0 0" }}>
      International records start around 2002, and a few older matches are missing. IPL records run from 2008 to 2025. Afghanistan men's matches aren't in our data. Lists of words and places are our own, so they won't have everything. Distances begin as our estimate and follow real answers as more people play.
      {" "}International data from <a style={link} href="https://cricsheet.org" target="_blank" rel="noreferrer">Cricsheet</a>, used under the <a style={link} href="https://opendatacommons.org/licenses/by/1-0/" target="_blank" rel="noreferrer">ODC Attribution License</a>.
    </p>
  );
}

function Question({ game, shots, q, code, onLand }: { game: Game; shots: Shot[]; q: number; code: string; onLand: (r: Landed) => void }) {
  const [typed, setTyped] = useState("");
  const [note, setNote] = useState("");
  const [tried, setTried] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [stuck, setStuck] = useState(false);     // time is up but the server couldn't be told
  const [left, setLeft] = useState(game.seconds);
  const deadline = useRef(0), sending = useRef(false), over = useRef(false);
  const box = useRef<HTMLInputElement>(null);
  const prompt = game.prompts[q], player = prompt.type === "player";
  const shortest = player ? 3 : 1;      // "SG" is a bat, "4" is a number

  const send = useCallback(async (guess: string | null) => {
    if (sending.current || over.current) return;
    sending.current = true;
    setBusy(true);
    setStuck(false);
    try {
      const res = await authFetch("/api/longshot/answer", { method: "POST", body: JSON.stringify({ day: game.day, q, guess, voterId: guestId(), challenge: code || undefined }) });
      const data = await res.json();
      if (!data.success) throw new Error(data.error);
      if (data.correct || guess === null) {
        over.current = true;
        onLand({ q, text: prompt.text, name: data.name, metres: data.metres, percent: data.percent ?? null });
        return;
      }
      setNote(data.reason === "unknown" ? (player ? `We don't know "${guess.trim()}". Try their full name.` : `"${guess.trim()}" isn't on our list. Try another.`)
        : data.reason === "afghan" ? `We can't check ${data.name}: Afghanistan men's matches aren't in our data. Try someone else.`
        : data.reason === "initials" ? `We only have initials for ${data.name}, so we can't check. Try someone else.`
        : `${data.name} doesn't fit, going by our records. Try someone else.`);
      if (data.name) setTried(t => [...t, data.name]);
      setTyped("");
      box.current?.focus();
    } catch (err) {
      if (guess === null) setStuck(true);
      else setNote(err instanceof Error && err.message.startsWith("You're going") ? err.message : "That didn't go through. Send it again.");
    } finally {
      sending.current = false;
      setBusy(false);
    }
  }, [game.day, q, code, prompt.text, player, onLand]);

  useEffect(() => {
    if (!deadline.current) deadline.current = Date.now() + game.seconds * 1000;
    let told = false;
    const timer = setInterval(() => {
      const ms = deadline.current - Date.now();
      setLeft(Math.max(0, Math.ceil(ms / 1000)));
      // A guess already on its way gets its answer first
      if (ms <= 0 && !told && !sending.current) { told = true; void send(null); }
    }, 200);
    return () => clearInterval(timer);
  }, [game.seconds, send]);

  const submit = (e: FormEvent) => { e.preventDefault(); if (typed.trim().length >= shortest && left > 0) void send(typed); };
  const options = player ? suggest(game.names, typed, tried) : [], hurry = left <= 5;
  return (
    <div>
      <Over shots={shots} now={q} />
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", fontSize: 14, color: "var(--text-secondary)" }}>
        <span>{q === SHOTS - 1 ? "Last ball" : `Ball ${q + 1} of ${SHOTS}`}</span>
        <span role="timer" aria-label={`${left} seconds left`} style={{ fontFamily: "var(--font-display)", fontSize: 30, fontWeight: 800, fontVariantNumeric: "tabular-nums", color: hurry ? "var(--live)" : "var(--text-primary)" }}>{left}</span>
      </div>
      <div aria-hidden="true" style={{ height: 6, borderRadius: 6, background: "var(--border)", overflow: "hidden", margin: "8px 0 22px" }}>
        <div style={{ height: "100%", width: "100%", transformOrigin: "left", transform: `scaleX(${left / game.seconds})`, background: hurry ? "var(--live)" : "var(--accent)", transition: "transform 0.25s linear" }} />
      </div>
      <h1 style={{ fontFamily: "var(--font-display)", fontSize: 28, lineHeight: 1.2, letterSpacing: "-0.03em", margin: "0 0 6px", textWrap: "balance" }}>{prompt.text}</h1>
      <p style={{ fontSize: 14, color: "var(--text-secondary)", margin: "0 0 18px" }}>{player ? `${prompt.answers} right answers` : `${prompt.answers} answers on our list`}</p>
      <form onSubmit={submit} style={{ display: "flex", gap: 8 }}>
        <input ref={box} autoFocus value={typed} onChange={e => setTyped(e.target.value)} maxLength={60} aria-label={player ? "Player name" : "Your answer"} placeholder={player ? "Player name" : "Your answer"} autoComplete="off" autoCorrect="off" spellCheck={false} enterKeyHint="go" disabled={left === 0}
          style={{ flex: 1, minWidth: 0, padding: "14px 16px", borderRadius: 14, border: "1px solid var(--border-strong)", background: "var(--bg-card)", color: "var(--text-primary)", fontFamily: "var(--font-main)", fontSize: 17 }} />
        <button type="submit" disabled={busy || typed.trim().length < shortest || left === 0} style={{ ...primary, borderRadius: 14, opacity: busy || typed.trim().length < shortest ? 0.55 : 1 }}>Hit it</button>
      </form>
      <p role="status" style={{ minHeight: 22, margin: "10px 2px", fontSize: 14, lineHeight: 1.45 }}>{note}</p>
      {options.length > 0 && left > 0 && (
        <div style={{ ...card, overflow: "hidden" }}>
          {options.map((n, i) => (
            <button key={n} type="button" disabled={busy} onClick={() => void send(n)} style={{ display: "block", width: "100%", textAlign: "left", padding: "13px 16px", background: "none", border: "none", borderTop: i ? "1px solid var(--border)" : "none", color: "var(--text-primary)", fontFamily: "var(--font-main)", fontSize: 15, cursor: "pointer" }}>{n}</button>
          ))}
        </div>
      )}
      {stuck && <div style={{ marginTop: 12 }}>
        <p style={{ fontSize: 14, margin: "0 0 12px" }}>Time's up, but we couldn't reach Sledgd.</p>
        <button style={primary} onClick={() => void send(null)}>Try again</button>
      </div>}
    </div>
  );
}

function LandedView({ landed, shots, last, onNext }: { landed: Landed; shots: Shot[]; last: boolean; onNext: () => void }) {
  const { metres, name, percent, text } = landed;
  return (
    <div>
      <Over shots={shots} />
      <p style={{ fontSize: 14, color: "var(--text-secondary)", margin: "0 0 12px" }}>{text}</p>
      <div style={{ background: ground, color: "#fff", borderRadius: 22, padding: "22px 20px 12px" }}>
        <div role="status">
          <div style={{ fontFamily: "var(--font-display)", fontSize: 58, fontWeight: 800, letterSpacing: "-0.05em", lineHeight: 1, fontVariantNumeric: "tabular-nums" }}>{metres}m</div>
          <div style={{ fontSize: 16, fontWeight: 700, marginTop: 6 }}>{name ? `${name}. ${verdict(metres)}.` : `${verdict(0)}.`}</div>
        </div>
        <Flight metres={metres} />
      </div>
      <p style={{ fontSize: 15, margin: "16px 0" }}>
        {percent !== null && `${percent < 1 ? "Fewer than 1% of players" : `${percent}% of players`} gave that answer. `}{last ? "That's the over." : `${totalOf(shots)}m so far.`}
      </p>
      <button autoFocus style={{ ...primary, width: "100%" }} onClick={onNext}>{last ? "See your over" : "Next ball"}</button>
    </div>
  );
}

function Scorecard({ game, shots, daily, code }: { game: Game; shots: Shot[]; daily: boolean; code: string }) {
  const navigate = useNavigate();
  const [copied, setCopied] = useState("");
  const total = totalOf(shots), save = loadLongShot(), streak = longShotStreak(save);
  const share = async () => setCopied(await sendText(shareText(game.number, shots, `${location.origin}/longshot`)));
  return (
    <div>
      <div style={{ background: ground, color: "#fff", borderRadius: 22, padding: 22 }}>
        <p style={{ margin: 0, fontSize: 14, color: "rgba(255,255,255,0.9)" }}>{daily || code ? `Long Shot, game ${game.number}` : `Game ${game.number}, practice only`}</p>
        <h1 style={{ fontFamily: "var(--font-display)", fontSize: 58, letterSpacing: "-0.05em", lineHeight: 1, margin: "10px 0 0" }}>{total}m</h1>
        <p style={{ margin: "34px 0 0", fontSize: 14 }}>in one over{daily && streak > 1 ? `. ${streak} days in a row` : ""}{daily && save.best > total ? `. Your best is ${save.best}m` : ""}</p>
      </div>
      <div style={{ height: 18 }} />
      <Over shots={shots} />
      {(daily || code) && <Challenge key={code} day={game.day} total={total} code={code} />}
      <ol style={{ ...card, listStyle: "none", margin: "16px 0", padding: 0 }}>
        {game.prompts.map((p, q) => {
          const s = shots.find(x => x.q === q);
          return (
            <li key={q} style={{ display: "flex", justifyContent: "space-between", gap: 14, padding: "13px 16px", borderTop: q ? "1px solid var(--border)" : "none" }}>
              <span style={{ minWidth: 0 }}>
                <span style={{ display: "block", fontSize: 13, color: "var(--text-secondary)", lineHeight: 1.4 }}>{p.text}</span>
                <span style={{ fontSize: 15, fontWeight: 700 }}>{s?.name ?? "Dot ball"}</span>
              </span>
              <span style={{ fontSize: 16, fontWeight: 800, fontVariantNumeric: "tabular-nums", alignSelf: "center" }}>{s?.metres ?? 0}m</span>
            </li>
          );
        })}
      </ol>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
        <button style={{ ...quiet, flex: "1 1 160px" }} onClick={() => void share()}>Share your over</button>
        {game.number > 1 && <button style={{ ...quiet, flex: "1 1 160px" }} onClick={() => navigate(`/longshot?day=${game.day - 1}`)}>Play an older over</button>}
        {!daily && <button style={{ ...quiet, flex: "1 1 160px" }} onClick={() => navigate("/longshot")}>Play today's over</button>}
      </div>
      <p role="status" style={{ minHeight: 20, fontSize: 14, margin: "10px 0 0" }}>{copied}</p>
      {daily && <p style={{ fontSize: 14, margin: "6px 0 0" }}>A new over at midnight, India time.</p>}
      <SmallPrint />
    </div>
  );
}
