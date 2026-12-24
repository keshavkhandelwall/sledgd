import { useEffect, useState, type FormEvent } from "react";
import { ROOM_CODE } from "../shared/game";
import { call, visitor } from "./api";
import { Room } from "./Room";
import { go } from "./helpers";
import { Legend, Page } from "./ui";

export function App() {
  const [path, setPath] = useState(location.pathname);
  useEffect(() => {
    const on = () => setPath(location.pathname);
    addEventListener("popstate", on);
    return () => removeEventListener("popstate", on);
  }, []);
  const m = path.match(/^\/r\/([A-Za-z]{5})$/);
  if (m) return <Room key={m[1]} code={m[1].toUpperCase()} />;
  return <Home />;
}

function Home() {
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function play() {
    setBusy(true);
    try { go(`/r/${(await call<{ code: string }>("/api/room", { visitor: visitor() })).code}`); }
    catch (err) { setError((err as Error).message); setBusy(false); }
  }
  const join = (e: FormEvent) => {
    e.preventDefault();
    const c = code.trim().toUpperCase();
    if (ROOM_CODE.test(c)) go(`/r/${c}`); else setError("Game codes are five letters.");
  };
  return (
    <Page>
      <div className="card hero">
        <h1>Think rare.<br />Don't get run out.</h1>
        <p style={{ margin: 0 }}>The cricket game where the obvious answer scores a single and the deep cut scores six.</p>
      </div>
      <button className="btn" disabled={busy} onClick={() => void play()}>{busy ? "Setting up…" : "Play"}</button>
      <p className="muted small" style={{ textAlign: "center" }}>Play alone, or share the code and take on friends</p>
      <section className="card">
        <h2>Got a code?</h2>
        <form className="entry" onSubmit={join}>
          <input className="field" value={code} onChange={e => { setCode(e.target.value); setError(""); }} maxLength={5} placeholder="Five letters" aria-label="Game code"
            autoCapitalize="characters" autoComplete="off" style={{ textTransform: "uppercase", letterSpacing: "0.1em" }} />
          <button className="btn" type="submit" disabled={code.trim().length !== 5}>Join</button>
        </form>
        {error && <p className="verdict bad" role="status" style={{ marginBottom: 0 }}>{error}</p>}
      </section>
      <section className="card">
        <h2>How it works</h2>
        <p className="small" style={{ marginTop: 0 }}>Each prompt has dozens of right answers: "Got Virat Kohli out in an international", "Played for both CSK and MI", "Hit a six at the 2011 World Cup".
          Name as many as you can before the clock runs out. The rarer the answer, the more runs it scores.</p>
        <p className="small">Playing friends? Give the same answer as someone else and it's a mix-up: you're both run out.</p>
        <Legend />
      </section>
    </Page>
  );
}
