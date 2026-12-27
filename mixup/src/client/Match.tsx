/** Random opponents: pick your IPL side, wait for a rival fan, play. Every win counts for your side. */
import { useEffect, useState, type FormEvent } from "react";
import { FAN_TEAMS, isFanTeam, type FanTeam } from "../shared/grid";
import { saveName, savedName, visitor } from "./api";
import { go } from "./helpers";
import { Page } from "./ui";

const savedTeam = (): FanTeam | null => { try { const t = localStorage.getItem("ttt_team"); return isFanTeam(t) ? t : null; } catch { return null; } };
const saveTeam = (t: FanTeam) => { try { localStorage.setItem("ttt_team", t); } catch { /* storage blocked */ } };

export function Match() {
  const [team, setTeam] = useState<FanTeam | null>(savedTeam);
  const [name, setName] = useState(savedName);
  const [searching, setSearching] = useState(false);
  const pickTeam = (t: FanTeam) => { setTeam(t); saveTeam(t); };
  const find = (e: FormEvent) => { e.preventDefault(); if (team && name.trim()) { saveName(name); setSearching(true); } };
  if (searching && team) return <Searching team={team} name={name.trim()} cancel={() => setSearching(false)} />;
  return (
    <Page back>
      <form className="card hero" onSubmit={find}>
        <p className="muted small" style={{ margin: 0 }}>Random opponent</p>
        <h1>Pick your side</h1>
        <p className="small" style={{ marginTop: 0 }}>You'll be matched with a fan of another team. Win, and it counts for your side.</p>
        <div className="teams">
          {(Object.keys(FAN_TEAMS) as FanTeam[]).map(t => (
            <button type="button" key={t} aria-pressed={team === t} onClick={() => pickTeam(t)} title={FAN_TEAMS[t]}>{t}</button>
          ))}
        </div>
        <label className="lbl" style={{ marginTop: 14, display: "block" }}>Your name
          <input className="field" value={name} onChange={e => setName(e.target.value)} maxLength={20} autoComplete="nickname" style={{ marginTop: 6, marginBottom: 12 }} />
        </label>
        <button className="btn" type="submit" disabled={!team || !name.trim()}>{team ? `Find an opponent for ${team}` : "Pick a team first"}</button>
      </form>
      <TeamTable />
    </Page>
  );
}

function Searching({ team, name, cancel }: { team: FanTeam; name: string; cancel: () => void }) {
  const [note, setNote] = useState("Looking for an opponent…");
  const [secs, setSecs] = useState(0);
  useEffect(() => {
    const started = Date.now();
    const tick = setInterval(() => setSecs(Math.floor((Date.now() - started) / 1000)), 1000);
    const q = new URLSearchParams({ visitor: visitor(), team, name });
    const ws = new WebSocket(`${location.protocol === "https:" ? "wss" : "ws"}://${location.host}/api/match?${q}`);
    let done = false;
    ws.onmessage = e => {
      const msg = JSON.parse(e.data);
      if (msg.t === "matched") { done = true; go(`/g/${msg.code}`); }
      if (msg.t === "error") setNote(msg.error);
    };
    ws.onclose = e => { if (!done && e.reason !== "Replaced") setNote("Lost the connection. Go back and try again."); };
    return () => { done = true; clearInterval(tick); ws.close(); };
  }, [team, name]);
  return (
    <Page back>
      <div className="card hero" style={{ textAlign: "center" }}>
        <p className="muted small" style={{ margin: 0 }}>Playing for {FAN_TEAMS[team]}</p>
        <h1 style={{ margin: "8px 0" }}>{note}</h1>
        <p className="code" style={{ fontSize: 48, margin: 0 }}>{secs}s</p>
        <p className="small muted" style={{ marginBottom: 0 }}>Rival fans are matched first. If none turns up, you'll get anyone who's free.</p>
      </div>
      <button className="btn quiet" onClick={cancel}>Cancel</button>
      <TeamTable />
    </Page>
  );
}

/** Wins for each side, and nothing else */
export function TeamTable() {
  const [table, setTable] = useState<{ wins: Record<string, number>; losses: Record<string, number> } | null>(null);
  useEffect(() => {
    let live = true;
    const load = () => fetch("/api/teams").then(r => r.json()).then(d => { if (live && d.success) setTable({ wins: d.wins, losses: d.losses ?? {} }); }).catch(() => {});
    void load();
    const id = setInterval(load, 15000);
    return () => { live = false; clearInterval(id); };
  }, []);
  const rows = Object.keys(table?.wins ?? {}).map(t => {
    const w = table!.wins[t] ?? 0, l = table!.losses[t] ?? 0;
    return { t, w, l, pct: w + l ? Math.round((w / (w + l)) * 100) : null };
  }).sort((a, b) => b.w - a.w || (b.pct ?? -1) - (a.pct ?? -1));
  return (
    <section className="card">
      <h2>Team table</h2>
      {!table ? <p className="muted small">Loading…</p> : (
        <table className="standings">
          <thead><tr><th scope="col">Team</th><th scope="col" title="Won">W</th><th scope="col" title="Lost">L</th><th scope="col">Win %</th></tr></thead>
          <tbody>
            {rows.map(r => (
              <tr key={r.t}><th scope="row">{FAN_TEAMS[r.t as FanTeam]}</th><td>{r.w}</td><td>{r.l}</td><td>{r.pct === null ? "–" : `${r.pct}%`}</td></tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}
