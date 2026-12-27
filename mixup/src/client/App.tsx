import { useEffect, useState, type FormEvent } from "react";
import { ROOM_CODE } from "../shared/game";
import { call, visitor } from "./api";
import { Room } from "./Room";
import { GridGame } from "./Grid";
import { go } from "./helpers";
import { Legend, Page } from "./ui";
import { HowTo } from "./Grid";
import { TTT_SITE } from "./site";
import { Match, TeamTable } from "./Match";
import { Today } from "./Today";
import { todaysScore } from "./todayStore";

export function App() {
  const [path, setPath] = useState(location.pathname);
  useEffect(() => {
    const on = () => setPath(location.pathname);
    addEventListener("popstate", on);
    return () => removeEventListener("popstate", on);
  }, []);
  const m = path.match(/^\/r\/([A-Za-z]{5})$/);
  if (m) return <Room key={m[1]} code={m[1].toUpperCase()} />;
  const g = path.match(/^\/g\/([A-Za-z]{5})$/);
  if (g) return <GridGame key={g[1]} code={g[1].toUpperCase()} />;
  if (path === "/match") return <Match />;
  if (path === "/today" && !TTT_SITE) return <Today />;
  return TTT_SITE ? <TicTacToeHome /> : <Home />;
}

function Home() {
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const played = todaysScore();
  async function party() {
    setBusy(true);
    try { go(`/r/${(await call<{ code: string }>("/api/room", { visitor: visitor() })).code}`); }
    catch (err) { setError((err as Error).message); setBusy(false); }
  }
  async function tictactoe(local: boolean) {
    setBusy(true);
    try { go(`/g/${(await call<{ code: string }>("/api/grid", { visitor: visitor(), local })).code}`); }
    catch (err) { setError((err as Error).message); setBusy(false); }
  }
  const join = (e: FormEvent) => {
    e.preventDefault();
    const c = code.trim().toUpperCase();
    if (!ROOM_CODE.test(c)) return setError("Game codes are five letters.");
    // The same code can't be both kinds of game: ask which one it is
    void fetch(`/api/which/${c}`).then(r => r.json()).then((w: { kind?: string }) => {
      if (w.kind === "grid") go(`/g/${c}`);
      else if (w.kind === "room") go(`/r/${c}`);
      else setError("No game with that code.");
    }).catch(() => setError("Couldn't check that code. Try again."));
  };
  return (
    <Page>
      <div className="card hero">
        <h1>Think rare.<br />Don't get run out.</h1>
        <p style={{ margin: 0 }}>The cricket game where the obvious answer scores a single and the deep cut scores six.</p>
      </div>
      <section className="card mode">
        <p className="muted small" style={{ margin: 0 }}>Every day</p>
        <h2>Today's Mix-Up</h2>
        <p className="small" style={{ marginTop: 0 }}>Six prompts, the same for everyone. One answer each: the rarer it is, the more runs. Then share your over.</p>
        <button className="btn" disabled={busy} onClick={() => go("/today")}>
          {played?.done ? `Played today: ${played.runs} runs. See your over` : played ? "Finish today's over" : "Play today's over"}
        </button>
      </section>
      <section className="card mode">
        <p className="muted small" style={{ margin: 0 }}>With friends</p>
        <h2>Mix-Up Party</h2>
        <p className="small" style={{ marginTop: 0 }}>Make a room and send the code. Name as many answers as you can each round. Say the same answer as a friend and it's a wicket: no runs for either of you. Most runs wins.</p>
        <button className="btn" disabled={busy} onClick={() => void party()}>{busy ? "Setting up…" : "Start a party"}</button>
      </section>
      <section className="card">
        <h2>Got a code?</h2>
        <form className="entry" onSubmit={join}>
          <input className="field" value={code} onChange={e => { setCode(e.target.value); setError(""); }} maxLength={5} placeholder="Five letters" aria-label="Game code"
            autoCapitalize="characters" autoComplete="off" style={{ textTransform: "uppercase", letterSpacing: "0.1em" }} />
          <button className="btn" type="submit" disabled={code.trim().length !== 5}>Join</button>
        </form>
        {error && <p className="verdict bad" role="status" style={{ marginBottom: 0 }}>{error}</p>}
      </section>
      <section className="card ttt">
        <p className="muted small" style={{ margin: 0 }}>New</p>
        <h2>Cricket tic-tac-toe</h2>
        <p className="small" style={{ marginTop: 0 }}>Name a player who fits the row and the column to take the square. CSK and Australia? Watson. Three in a row wins.</p>
        <div className="row">
          <button className="btn" disabled={busy} onClick={() => go("/match")}>Random opponent</button>
          <button className="btn quiet" disabled={busy} onClick={() => void tictactoe(false)}>Play a friend online</button>
          <button className="btn quiet" disabled={busy} onClick={() => void tictactoe(true)}>Two players, one phone</button>
        </div>
      </section>
      <section className="card">
        <h2>How scoring works</h2>
        <p className="small" style={{ marginTop: 0 }}>Each prompt has dozens of right answers: "Got Virat Kohli out in an international", "Played for both CSK and MI", "Hit a six at the 2011 World Cup".
          The rarer the answer, the more runs it scores.</p>
        <Legend />
      </section>
    </Page>
  );
}

/** The home page on Cricket Tic-Tac-Toe's own address */
function TicTacToeHome() {
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function start(local: boolean) {
    setBusy(true);
    try { go(`/g/${(await call<{ code: string }>("/api/grid", { visitor: visitor(), local })).code}`); }
    catch (err) { setError((err as Error).message); setBusy(false); }
  }
  const join = (e: FormEvent) => {
    e.preventDefault();
    const c = code.trim().toUpperCase();
    if (ROOM_CODE.test(c)) go(`/g/${c}`); else setError("Game codes are five letters.");
  };
  return (
    <Page>
      <div className="card hero">
        <h1>Cricket<br />Tic-Tac-Toe</h1>
        <p style={{ margin: 0 }}>Name a player who fits the row and the column to take the square. CSK and Australia? Watson. Three in a row wins.</p>
      </div>
      <button className="btn" disabled={busy} onClick={() => go("/match")}>Play a random opponent</button>
      <div className="row" style={{ marginTop: 10 }}>
        <button className="btn quiet" disabled={busy} onClick={() => void start(false)}>{busy ? "Setting up…" : "Play a friend"}</button>
        <button className="btn quiet" disabled={busy} onClick={() => void start(true)}>One phone</button>
      </div>
      <section className="card">
        <h2>Got a code?</h2>
        <form className="entry" onSubmit={join}>
          <input className="field" value={code} onChange={e => { setCode(e.target.value); setError(""); }} maxLength={5} placeholder="Five letters" aria-label="Game code"
            autoCapitalize="characters" autoComplete="off" style={{ textTransform: "uppercase", letterSpacing: "0.1em" }} />
          <button className="btn" type="submit" disabled={code.trim().length !== 5}>Join</button>
        </form>
        {error && <p className="verdict bad" role="status" style={{ marginBottom: 0 }}>{error}</p>}
      </section>
      <TeamTable />
      <HowTo />
    </Page>
  );
}
