/** Cricket tic-tac-toe: name a player who fits the row and the column to claim the square */
import { useEffect, useRef, useState, type FormEvent } from "react";
import { TURN_SECONDS, other, type Mark } from "../shared/grid";
import { saveName, savedName, share, visitor } from "./api";
import { go, useClock, type Feedback } from "./helpers";
import { AnswerBox, Clock, Page } from "./ui";

type Head = { label: string; full: string };
type View = {
  code: string; local: boolean; ranked: boolean; counts: boolean; you: Mark | "both" | null; host: boolean;
  seats: Record<Mark, { name: string; online: boolean; team?: string } | null>;
  phase: "lobby" | "play" | "over"; rows: Head[]; cols: Head[];
  cells: ({ mark: Mark; name: string } | null)[]; turn: Mark; endsAt: number; now: number;
  last: { mark: Mark; text: string; ok: boolean } | null; result: { mark: Mark | null; line: number[]; why?: string } | null;
  score: { X: number; O: number; draws: number }; answers: string[][] | null;
};

export function GridGame({ code }: { code: string }) {
  const [name, setName] = useState(savedName);
  const [joined, setJoined] = useState(() => !!savedName().trim());
  const join = (e: FormEvent) => { e.preventDefault(); if (name.trim()) { saveName(name); setJoined(true); } };
  if (!joined) return (
    <Page back>
      <form className="card hero" onSubmit={join}>
        <p className="muted small" style={{ margin: 0 }}>Tic-tac-toe · {code}</p>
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

function useGrid(code: string, name: string) {
  const [view, setView] = useState<View | null>(null);
  const [status, setStatus] = useState("Connecting…");
  const [offset, setOffset] = useState(0);
  const socket = useRef<WebSocket | null>(null);
  const waiting = useRef<((f: Feedback) => void) | null>(null);
  useEffect(() => {
    let closed = false, retry = 0, timer = 0;
    const open = () => {
      const ws = new WebSocket(`${location.protocol === "https:" ? "wss" : "ws"}://${location.host}/api/grid/${code}?visitor=${visitor()}`);
      socket.current = ws;
      ws.onopen = () => { retry = 0; setStatus(""); ws.send(JSON.stringify({ t: "hello", name })); };
      ws.onmessage = e => {
        const msg = JSON.parse(e.data);
        if (msg.t === "state") {
          setView(msg.state); setOffset(msg.state.now - Date.now());
          waiting.current?.({ text: "", good: true }); waiting.current = null;
        }
        if (msg.t === "error") setStatus(msg.error);
        if (msg.t === "verdict") { waiting.current?.({ text: msg.text, good: msg.ok }); waiting.current = null; }
      };
      ws.onclose = e => {
        if (closed) return;
        if (e.code === 1000 && e.reason === "Game closed") return setStatus("This game has closed. Start a new one from the home page.");
        if (e.code === 1000 && e.reason === "Full") return;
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
  const move = (cell: number, guess: string) => new Promise<Feedback>(resolve => {
    waiting.current = resolve;
    if (!send({ t: "move", cell, guess })) resolve({ text: "You're offline. Hang on…", good: false });
    setTimeout(() => { if (waiting.current === resolve) { waiting.current = null; resolve({ text: "", good: true }); } }, 5000);
  });
  return { view, status, offset, send, move };
}

function Live({ code, name }: { code: string; name: string }) {
  const { view, status, offset, send, move } = useGrid(code, name);
  let body;
  if (!view) body = <p className="muted" role="status">{status || "Joining…"}</p>;
  else if (view.phase === "lobby" && view.ranked) body = <p className="muted" role="status">Waiting for {view.you === "X" ? view.seats.O?.name : view.seats.X?.name} to arrive…</p>;
  else if (view.phase === "lobby") body = <Lobby view={view} name={name} send={send} />;
  else body = <Board view={view} offset={offset} send={send} move={move} />;
  return <Page back>{view && status && <p className="verdict bad" role="alert">{status}</p>}{body}</Page>;
}

function Lobby({ view, name, send }: { view: View; name: string; send: (m: object) => boolean }) {
  const [second, setSecond] = useState("");
  const [note, setNote] = useState("");
  const link = `${location.origin}/g/${view.code}`;
  if (view.local) {
    const start = (e: FormEvent) => { e.preventDefault(); send({ t: "hello", name, second: second.trim() || "Player 2" }); send({ t: "start" }); };
    return (
      <form className="card hero" onSubmit={start}>
        <p className="muted small" style={{ margin: 0 }}>Two players, one phone</p>
        <h1>Who's playing {name}?</h1>
        <label className="lbl">The other player's name
          <input className="field" value={second} onChange={e => setSecond(e.target.value)} maxLength={20} autoFocus placeholder="Player 2" style={{ marginTop: 6, marginBottom: 12 }} />
        </label>
        <p className="small" style={{ marginTop: 0 }}>{name} is X and goes first. Pass the phone after each turn.</p>
        <button className="btn" type="submit">Start</button>
      </form>
    );
  }
  const ready = !!(view.seats.X && view.seats.O);
  return (
    <div>
      <div className="card hero">
        <p className="muted small" style={{ margin: 0 }}>Tic-tac-toe code</p>
        <div className="code">{view.code}</div>
        <p className="small" style={{ margin: "6px 0 12px" }}>Send this to the friend you want to take on.</p>
        <button className="btn quiet" onClick={() => void share(`Cricket Tic-Tac-Toe by Sledgd. Beat me if you can. Code ${view.code}\n${link}`).then(setNote)}>Invite a friend</button>
        {note && <p role="status" className="small" style={{ marginBottom: 0 }}>{note}</p>}
      </div>
      {view.host ? <button className="btn" onClick={() => send({ t: "start" })} disabled={!ready}>{ready ? "Start" : "Waiting for your friend…"}</button>
        : view.you ? <p className="muted">Waiting for {view.seats.X?.name ?? "the host"} to start.</p>
        : <p className="muted">Two people are already playing. You can watch.</p>}
      <section className="card">
        <h2>Players</h2>
        <ul className="players">
          {(["X", "O"] as const).map(m => <li key={m}><span>{view.seats[m]?.name ?? "Waiting…"}{view.you === m ? " (you)" : ""}</span><span className={`mark ${m}`}>{m}</span></li>)}
        </ul>
      </section>
      <HowTo />
    </div>
  );
}

function Board({ view, offset, send, move }: { view: View; offset: number; send: (m: object) => boolean; move: (cell: number, guess: string) => Promise<Feedback> }) {
  const [pick, setPick] = useState<{ turn: string; cell: number } | null>(null);
  const left = useClock(view.endsAt, offset, () => {});
  const myTurn = view.phase === "play" && (view.you === "both" || view.you === view.turn);
  const who = (m: Mark) => view.seats[m]?.name ?? m;
  // A choice only lasts for the turn it was made in
  const turnKey = `${view.turn}-${view.endsAt}`;
  const picked = pick?.turn === turnKey ? pick.cell : null;
  const setPicked = (cell: number) => setPick({ turn: turnKey, cell });
  const over = view.phase === "over";
  const won = view.result?.line ?? [];
  return (
    <div>
      <div className="scoreline">
        {(["X", "O"] as const).map(m => (
          <div key={m} className={`side ${m}${!over && view.turn === m ? " on" : ""}`}>
            <span className={`mark ${m}`}>{m}</span>
            <span className="who">{who(m)}{view.you === m ? " (you)" : ""}{view.seats[m]?.team && <span className="muted small"> · {view.seats[m]!.team}</span>}</span>
            <span className="wins">{view.score[m]}</span>
          </div>
        ))}
      </div>
      {!over && (
        <div style={{ margin: "10px 0" }}>
          <p className="turn">{myTurn ? (view.you === "both" ? `${who(view.turn)}'s turn` : "Your turn") : `${who(view.turn)} is thinking…`}</p>
          <Clock left={left} total={TURN_SECONDS} />
        </div>
      )}
      {over && (
        <div className="card hero" style={{ textAlign: "center" }}>
          <h1 style={{ margin: 0 }}>{view.result?.mark ? `${who(view.result.mark)} wins` : "It's a draw"}</h1>
          {view.result?.why && <p className="muted small" style={{ marginBottom: 0 }}>{view.result.why}</p>}
          {view.counts && view.seats[view.result!.mark!]?.team && <p className="small" style={{ marginBottom: 0 }}>+1 for {view.seats[view.result!.mark!]!.team}</p>}
          {view.ranked && view.result?.mark && !view.counts && <p className="muted small" style={{ marginBottom: 0 }}>Doesn't count on the team table: both players have to name someone</p>}
          {view.last && !view.result?.line.length && view.result?.mark && <p className="muted small" style={{ marginBottom: 0 }}>{who(other(view.result.mark))}: {view.last.text}</p>}
          {view.score.draws > 0 && <p className="muted small" style={{ marginBottom: 0 }}>Draws: {view.score.draws}</p>}
        </div>
      )}
      <div className="grid" role="grid" aria-label="Tic-tac-toe board">
        <div className="corner" />
        {view.cols.map((c, i) => <div key={`c${i}`} className="head" title={c.full}>{c.label}</div>)}
        {view.rows.map((r, ri) => [
          <div key={`r${ri}`} className="head" title={r.full}>{r.label}</div>,
          ...[0, 1, 2].map(ci => {
            const i = ri * 3 + ci, cell = view.cells[i];
            const could = over && !cell ? view.answers?.[i] ?? [] : [];
            return (
              <button key={i} role="gridcell" className={`sq${cell ? ` ${cell.mark}` : ""}${picked === i ? " picked" : ""}${won.includes(i) ? " won" : ""}`}
                disabled={!myTurn || !!cell} onClick={() => setPicked(i)}
                aria-label={cell ? `${cell.name}, ${cell.mark}` : `${r.label} and ${view.cols[ci].label}`}>
                {cell ? <><span className="big">{cell.mark}</span><span className="nm">{cell.name}</span></>
                  : could.length ? <span className="could">{could.join(", ")}</span> : null}
              </button>
            );
          }),
        ])}
      </div>
      {myTurn && picked !== null && (
        <div className="card" style={{ marginTop: 12 }}>
          <p className="small" style={{ marginTop: 0 }}>Name a player: <b>{view.rows[Math.floor(picked / 3)].full}</b> and <b>{view.cols[picked % 3].full.toLowerCase()}</b></p>
          <AnswerBox key={picked} players onGuess={text => move(picked, text)} />
        </div>
      )}
      {myTurn && picked === null && <p className="muted small" style={{ textAlign: "center" }}>Tap a square, then name a player who fits both</p>}
      {view.last && !over && <p className={`verdict ${view.last.ok ? "good" : "bad"}`} role="status">{who(view.last.mark)}: {view.last.text}</p>}
      {myTurn && <button className="btn quiet" style={{ marginTop: 8 }} onClick={() => send({ t: "pass" })}>Can't think of one: pass</button>}
      {over && (
        <>
          <p className="muted small" style={{ textAlign: "center" }}>Empty squares show players who would have taken them</p>
          {view.ranked ? <button className="btn" onClick={() => go("/match")}>Find another opponent</button>
            : view.host ? <button className="btn" onClick={() => send({ t: "again" })}>Play again, new board</button>
            : <p className="muted" style={{ textAlign: "center" }}>Waiting for {who("X")} to start the next one.</p>}
          <button className="btn quiet" style={{ marginTop: 10 }} onClick={() => go("/")}>Home</button>
        </>
      )}
    </div>
  );
}

export function HowTo() {
  return (
    <section className="card">
      <h2>How it works</h2>
      <p className="small" style={{ marginTop: 0 }}>Each square sits under two headings: CSK and Australia, say. On your turn, pick a square and name a player who fits both
        (Shane Watson, Matthew Hayden…). Get it right and the square is yours. Name someone who doesn't fit and your turn is gone.</p>
      <p className="small" style={{ marginBottom: 0 }}>Three in a row wins. Thirty seconds a turn, and each player can only be used once.</p>
    </section>
  );
}
