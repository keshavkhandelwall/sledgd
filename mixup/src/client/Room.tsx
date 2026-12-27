import { useEffect, useRef, useState, type FormEvent } from "react";
import { PACKS, TIER_NAMES, type Pack } from "../shared/game";
import { saveName, savedName, share, visitor } from "./api";
import { feedback, go, useClock, type Feedback } from "./helpers";
import { AnswerBox, Clock, Legend, Page, Tier } from "./ui";
import { ShareCard } from "./ShareCard";

type View = {
  code: string; you: string; host: boolean; players: { name: string; score: number; online: boolean; host: boolean; you: boolean; done: boolean; found: number }[];
  settings: { packs: Pack[]; rounds: number; seconds: number }; phase: "lobby" | "round" | "reveal" | "final"; round: number; prompt: string | null; kind: string | null;
  endsAt: number; now: number; mine: { key: string; name: string; tier: number }[] | null;
  reveal: { name: string; you: boolean; runs: number; answers: { key: string; name: string; tier: number; runs: number; mixup: string[] }[] }[] | null;
  history: { prompt: string; runs: number[] }[] | null;
};

export function Room({ code }: { code: string }) {
  const [name, setName] = useState(savedName);
  const [joined, setJoined] = useState(() => !!savedName().trim());
  const join = (e: FormEvent) => { e.preventDefault(); if (name.trim()) { saveName(name); setJoined(true); } };
  if (!joined) return (
    <Page back>
      <form className="card hero" onSubmit={join}>
        <p className="muted small" style={{ margin: 0 }}>Game {code}</p>
        <h1>What's your name?</h1>
        <label className="lbl">Your name
          <input className="field" value={name} onChange={e => setName(e.target.value)} maxLength={20} autoFocus autoComplete="nickname" style={{ marginTop: 6, marginBottom: 12 }} />
        </label>
        <button className="btn" type="submit" disabled={!name.trim()}>Let's go</button>
      </form>
    </Page>
  );
  return <Live code={code} name={name.trim()} />;
}

/** The connection: reconnects by itself, and every message from the server is the whole room */
function useRoom(code: string, name: string) {
  const [view, setView] = useState<View | null>(null);
  const [status, setStatus] = useState("Connecting…");
  const [offset, setOffset] = useState(0);
  const socket = useRef<WebSocket | null>(null);
  const waiting = useRef(new Map<string, (f: { status: string; name?: string }) => void>());
  useEffect(() => {
    let closed = false, retry = 0, timer = 0;
    const open = () => {
      const ws = new WebSocket(`${location.protocol === "https:" ? "wss" : "ws"}://${location.host}/api/room/${code}?visitor=${visitor()}`);
      socket.current = ws;
      ws.onopen = () => { retry = 0; setStatus(""); ws.send(JSON.stringify({ t: "hello", name })); };
      ws.onmessage = e => {
        const msg = JSON.parse(e.data);
        if (msg.t === "state") { setView(msg.state); setOffset(msg.state.now - Date.now()); }
        if (msg.t === "error") setStatus(msg.error);
        if (msg.t === "verdict") { waiting.current.get(msg.text)?.(msg); waiting.current.delete(msg.text); }
      };
      ws.onclose = e => {
        if (closed) return;
        if (e.code === 1000 && e.reason === "Room closed") return setStatus("This game has closed. Start a new one from the home page.");
                setStatus("Reconnecting…");
        timer = window.setTimeout(open, Math.min(8000, 500 * 2 ** retry++));
      };
    };
    open();
    return () => { closed = true; clearTimeout(timer); socket.current?.close(); };
  }, [code, name]);
  const send = (msg: object) => {
    if (socket.current?.readyState !== WebSocket.OPEN) return false;
    socket.current.send(JSON.stringify(msg));
    return true;
  };
  const guess = (text: string) => new Promise<{ status: string; name?: string }>(resolve => {
    waiting.current.set(text, resolve);
    if (!send({ t: "guess", text })) resolve({ status: "offline" });
    setTimeout(() => { if (waiting.current.delete(text)) resolve({ status: "offline" }); }, 5000);
  });
  return { view, status, offset, send, guess };
}

function Live({ code, name }: { code: string; name: string }) {
  const { view, status, offset, send, guess } = useRoom(code, name);
  let body;
  if (!view) body = <p className="muted" role="status">{status || "Joining…"}</p>;
  else if (view.phase === "lobby") body = <Lobby view={view} send={send} />;
  else if (view.phase === "round") body = <RoomRound key={view.round} view={view} offset={offset} send={send} guess={guess} />;
  else body = <RoomReveal view={view} send={send} />;
  return <Page back>{view && status && <p className="verdict bad" role="alert">{status}</p>}{body}</Page>;
}

function Lobby({ view, send }: { view: View; send: (m: object) => void }) {
  const [note, setNote] = useState("");
  const link = `${location.origin}/r/${view.code}`;
  const s = view.settings;
  const toggle = (p: Pack) => {
    const packs = p === "all" ? ["all"] : s.packs.includes(p) ? s.packs.filter(x => x !== p) : [...s.packs.filter(x => x !== "all"), p];
    send({ t: "settings", packs: packs.length ? packs : ["all"], rounds: s.rounds, seconds: s.seconds });
  };
  return (
    <div>
      <div className="card hero">
        <p className="muted small" style={{ margin: 0 }}>Mix-Up Party · game code</p>
        <div className="code">{view.code}</div>
        <p className="small" style={{ margin: "6px 0 12px" }}>Send the code to your friends and start once they are in. Up to 20 can play.</p>
        <button className="btn quiet" onClick={() => void share(`Join my Mix-Up Party on Sledgd. Code ${view.code}\n${link}`).then(setNote)}>Invite friends</button>
        {note && <p role="status" className="small" style={{ marginBottom: 0 }}>{note}</p>}
      </div>
      {view.host ? <button className="btn" onClick={() => send({ t: "start" })}>{view.players.length > 1 ? `Start with ${view.players.length} players` : "Start"}</button>
        : <p className="muted">Waiting for the host to start.</p>}
      <section className="card">
        <h2>Players ({view.players.length} of 20)</h2>
        <ul className="players">
          {view.players.map((p, i) => <li key={i}><span>{p.name}{p.you ? " (you)" : ""}{p.host ? " · host" : ""}</span><span className="muted small">{p.online ? "" : "away"}</span></li>)}
        </ul>
      </section>
      <section className="card">
        <h2>Prompts</h2>
        <div className="packs">
          {(Object.keys(PACKS) as Pack[]).map(p => (
            <button key={p} aria-pressed={s.packs.includes(p)} disabled={!view.host} onClick={() => toggle(p)}>{PACKS[p]}</button>
          ))}
        </div>
        <div className="row" style={{ marginTop: 14 }}>
          <label className="lbl">Rounds
            <select className="field" value={s.rounds} disabled={!view.host} onChange={e => send({ t: "settings", ...s, rounds: Number(e.target.value) })} style={{ marginTop: 6 }}>
              {[3, 5, 8, 10].map(n => <option key={n} value={n}>{n}</option>)}
            </select>
          </label>
          <label className="lbl">Seconds a round
            <select className="field" value={s.seconds} disabled={!view.host} onChange={e => send({ t: "settings", ...s, seconds: Number(e.target.value) })} style={{ marginTop: 6 }}>
              {[30, 40, 60].map(n => <option key={n} value={n}>{n}</option>)}
            </select>
          </label>
        </div>
      </section>
      <ul style={{ paddingLeft: 20, lineHeight: 1.6 }}>
        <li>Each round, name as many right answers as you can before the clock runs out.</li>
        <li>Rare answers score more: a single for the obvious one, up to six for a deep cut.</li>
        <li>Same answer as someone else? That's a wicket: neither of you scores it.</li>
        <li>Most runs after the last round wins.</li>
      </ul>
    </div>
  );
}

function RoomRound({ view, offset, send, guess }: { view: View; offset: number; send: (m: object) => void; guess: (t: string) => Promise<{ status: string; name?: string }> }) {
  const left = useClock(view.endsAt, offset, () => {});
  const players = view.kind === "player", me = view.players.find(p => p.you);
  async function onGuess(text: string): Promise<Feedback> {
    const r = await guess(text);
    return r.status === "offline" ? { text: "Not connected. Trying again…", good: false } : feedback(r.status, r.name, text, players);
  }
  return (
    <div>
      <p className="muted small" style={{ margin: 0 }}>Round {view.round} of {view.settings.rounds}</p>
      <p className="prompt">{view.prompt}</p>
      <Clock left={left} total={view.settings.seconds} />
      <div style={{ height: 12 }} />
      <AnswerBox players={players} onGuess={onGuess} disabled={left <= 0 || me?.done} />
      <ul className="chips" aria-label="Your answers">{view.mine?.map(a => <li key={a.key}>{a.name}</li>)}</ul>
      <button className="btn quiet" disabled={me?.done} onClick={() => send({ t: "done" })}>{me?.done ? "Waiting for the others" : view.players.length > 1 ? "I'm done" : "Next"}</button>
      {view.players.length > 1 && <section className="card">
        <ul className="players">
          {view.players.map((p, i) => <li key={i}><span>{p.name}{p.you ? " (you)" : ""}</span><span className="muted">{p.found} {p.done ? "· done" : ""}</span></li>)}
        </ul>
      </section>}
    </div>
  );
}

function RoomReveal({ view, send }: { view: View; send: (m: object) => void }) {
  const final = view.phase === "final", last = view.round >= view.settings.rounds;
  const table = [...view.players].sort((a, b) => b.score - a.score);
  const solo = view.players.length === 1;
  return (
    <div>
      {final ? (
        <div className="card hero">
          <p className="muted small" style={{ margin: 0 }}>{solo ? `${view.settings.rounds} rounds` : "Final scores"}</p>
          {solo ? <><div className="total">{table[0]?.score ?? 0}</div><p style={{ margin: "4px 0 0" }}>runs</p></>
            : <h1>{table[0] ? `${table[0].you ? "You win" : `${table[0].name} wins`}` : "Game over"}</h1>}
        </div>
      ) : null}
      {final && view.history && <ShareCard total={view.players.find(p => p.you)?.score ?? 0} rounds={view.history} />}
      {!final && (
        <>
          <p className="muted small" style={{ margin: 0 }}>Round {view.round} of {view.settings.rounds}</p>
          <p className="prompt">{view.prompt}</p>
        </>
      )}
      {!solo && <section className="card">
        <h2>{final ? "Table" : "Scores so far"}</h2>
        <ol className="players">
          {table.map((p, i) => <li key={i}><span>{i + 1}. {p.name}{p.you ? " (you)" : ""}</span><span>{p.score}</span></li>)}
        </ol>
      </section>}
      {!final && view.reveal?.map((p, i) => (
        <section className="card" key={i}>
          <h2 style={{ fontSize: 18 }}>{solo ? `This round: ${p.runs} runs` : `${p.name}${p.you ? " (you)" : ""}: ${p.runs} runs`}{solo && <span className="muted small"> · {table[0]?.score ?? 0} in all</span>}</h2>
          {p.answers.length ? (
            <ul className="answers">
              {p.answers.map(a => (
                <li key={a.key}>
                  <span className={a.mixup.length ? "gone" : ""}>{a.name}{a.mixup.length > 0 && <span className="muted small"> · wicket: {a.mixup.join(", ")} said it too</span>}</span>
                  <Tier tier={a.tier} out={a.mixup.length > 0} />
                </li>
              ))}
            </ul>
          ) : <p className="muted" style={{ margin: 0 }}>No answers.</p>}
        </section>
      ))}
      {!final && <Legend />}
      <div style={{ height: 16 }} />
      {view.host ? (
        final ? <div className="row"><button className="btn" onClick={() => send({ t: "again" })}>Play again</button><button className="btn quiet" onClick={() => go("/")}>Leave</button></div>
          : <button className="btn" onClick={() => send({ t: "next" })}>{last ? "See the final scores" : "Next round"}</button>
      ) : <p className="muted">{final ? "The host can start another game." : "Waiting for the host."}</p>}
      {!solo && <p className="muted small">Scores: {TIER_NAMES.join(", ").toLowerCase()} are 1, 2, 3, 4 and 6 runs. A wicket scores nothing.</p>}
    </div>
  );
}
