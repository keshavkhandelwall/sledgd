import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { go, type Feedback } from "./helpers";
import { RUNS, TIER_NAMES } from "../shared/game";
import { playerNames, suggest } from "./api";
import { TTT_SITE } from "./site";


export function Page({ children, back }: { children: ReactNode; back?: boolean }) {
  return (
    <div className="page">
      <header className="top">
        <a className="brand" href="/" onClick={e => { e.preventDefault(); go("/"); }} aria-label={TTT_SITE ? "Sledgd presents Cricket Tic-Tac-Toe" : "Sledgd presents Mix-Up"}>
          <small>Sledgd presents</small>
          {TTT_SITE ? <span className="name">Tic<span>-</span>Tac<span>-</span>Toe</span> : <span className="name">Mix<span>-</span>Up</span>}
        </a>
        {back && <button className="back" onClick={() => go("/")}>Home</button>}
      </header>
      {children}
      <Credit />
    </div>
  );
}

export function Credit() {
  return (
    <p className="foot">
      International records start around 2002 and miss a few matches; Afghanistan men's matches aren't in our data. League records start when each league
      does. Who counts as an obvious answer is our estimate from how often players have played and starred.{" "}
      Match data from <a href="https://cricsheet.org" target="_blank" rel="noreferrer">Cricsheet</a>, used under the{" "}
      <a href="https://opendatacommons.org/licenses/by/1-0/" target="_blank" rel="noreferrer">ODC Attribution License</a>.{" "}
      Birthplaces, birthdays, families and honours come from <a href="https://www.wikidata.org" target="_blank" rel="noreferrer">Wikidata</a>, which misses some players.
    </p>
  );
}

export const Tier = ({ tier, out }: { tier: number; out?: boolean }) =>
  out ? <span className="tier out" title="Wicket: someone else said it too">W</span> : <span className={`tier t${tier}`} title={TIER_NAMES[tier]}>{RUNS[tier]}</span>;

export function Legend() {
  return (
    <div className="legend" aria-label="How answers score">
      {TIER_NAMES.map((name, t) => <span key={t}><Tier tier={t} /> {name}</span>)}
    </div>
  );
}


export function Clock({ left, total }: { left: number; total: number }) {
  const secs = Math.ceil(left / 1000);
  return (
    <div>
      <div className={`clock${secs <= 5 ? " low" : ""}`} role="progressbar" aria-label="Time left" aria-valuemin={0} aria-valuemax={total} aria-valuenow={secs}>
        <div style={{ width: `${Math.min(100, (100 * left) / (total * 1000))}%` }} />
      </div>
      <div className="clockline"><span className="muted small">Time left</span><span>{secs}s</span></div>
    </div>
  );
}

/** Where answers are typed. Player prompts suggest names; Enter sends what was typed. */
export function AnswerBox({ players, onGuess, disabled }: { players: boolean; onGuess: (text: string) => Promise<Feedback>; disabled?: boolean }) {
  const [typed, setTyped] = useState("");
  const [note, setNote] = useState<Feedback | null>(null);
  const [list, setList] = useState<string[]>([]);
  const box = useRef<HTMLInputElement>(null);
  useEffect(() => { if (players) void playerNames().then(setList); }, [players]);
  useEffect(() => { box.current?.focus(); }, []);
  const options = players ? suggest(list, typed) : [];
  async function send(text: string) {
    if (!text.trim() || disabled) return;
    setTyped("");
    box.current?.focus();
    setNote(await onGuess(text.trim()));
  }
  const submit = (e: FormEvent) => { e.preventDefault(); void send(typed); };
  return (
    <div>
      <form className="entry" onSubmit={submit}>
        <input ref={box} className="field" value={typed} onChange={e => setTyped(e.target.value)} maxLength={60} disabled={disabled}
          placeholder={players ? "Type a player" : "Type an answer"} aria-label="Your answer" autoComplete="off" autoCorrect="off" autoCapitalize="words" spellCheck={false} enterKeyHint="send" />
        <button className="btn" type="submit" disabled={disabled || !typed.trim()}>Go</button>
      </form>
      {options.length > 0 && (
        <ul className="suggest">
          {options.map(o => <li key={o}><button type="button" onClick={() => void send(o)}>{o}</button></li>)}
        </ul>
      )}
      <p className={`verdict ${note?.good ? "good" : "bad"}`} role="status" aria-live="polite">{note?.text}</p>
    </div>
  );
}

