import { useEffect, useState } from "react";
import { RUNS, TODAY_SECONDS, TODAY_TRIES, untilTomorrow } from "../shared/game";
import { call } from "./api";
import { NOTHING, SQUARE, SQUARE_KEY, feedback, go, useClock, type Feedback } from "./helpers";
import { ShareButtons } from "./ShareButtons";
import { keep, load, total, type Ball } from "./todayStore";
import { AnswerBox, Clock, Legend, Page, Tier } from "./ui";

type Day = { day: string; number: number; balls: { text: string; kind: string }[] };
const square = (b: Ball | undefined) => (b?.answer ? SQUARE[RUNS[b.answer.tier]] : NOTHING);

export function Today() {
  const [day, setDay] = useState<Day | null>(null);
  const [error, setError] = useState("");
  const [balls, setBalls] = useState<Ball[]>([]);
  useEffect(() => {
    call<Day>("/api/today").then(d => { setDay(d); setBalls(load(d.day)); }, (e: Error) => setError(e.message));
  }, []);
  const save = (next: Ball[]) => { setBalls(next); if (day) keep(day.day, next); };

  if (!day) return <Page back>{error ? <p className="verdict bad" role="alert">{error}</p> : <p className="muted" role="status">Loading today's over…</p>}</Page>;
  const done = balls.length >= day.balls.length && balls.every(b => b.over);
  const current = balls.length && !balls[balls.length - 1].over ? balls.length - 1 : -1;

  const start = () => save([...balls, { startedAt: Date.now(), tries: 0, answer: null, over: false }]);
  const update = (i: number, change: Partial<Ball>) => save(balls.map((b, j) => (j === i ? { ...b, ...change } : b)));

  return (
    <Page back>
      {done ? <Result day={day} balls={balls} />
        : current >= 0 ? <Delivery key={current} day={day} index={current} ball={balls[current]} balls={balls} update={c => update(current, c)} />
        : balls.length === 0 ? <Intro day={day} start={start} />
        : <Between day={day} balls={balls} next={start} />}
    </Page>
  );
}

function Over({ balls, of }: { balls: Ball[]; of: number }) {
  return (
    <p className="over" aria-label="Your over so far">
      {Array.from({ length: of }, (_, i) => <span key={i} className={balls[i]?.over ? "" : "dim"}>{balls[i]?.over ? square(balls[i]) : "·"}</span>)}
    </p>
  );
}

function Intro({ day, start }: { day: Day; start: () => void }) {
  return (
    <div>
      <div className="card hero">
        <p className="muted small" style={{ margin: 0 }}>Today's Mix-Up #{day.number}</p>
        <h1>One over.<br />Six answers.</h1>
        <p className="small" style={{ margin: "6px 0 0" }}>Everyone gets the same six prompts today. You get one answer on each, and {TODAY_SECONDS} seconds to find it.
          The rarer your answer, the more it scores. Three wrong names and it's a dot ball.</p>
      </div>
      <button className="btn" onClick={start}>Bowl the first ball</button>
      <p className="muted small" style={{ textAlign: "center" }}>One go a day. A new over at midnight.</p>
      <Legend />
    </div>
  );
}

function Delivery({ day, index, ball, balls, update }: { day: Day; index: number; ball: Ball; balls: Ball[]; update: (c: Partial<Ball>) => void }) {
  const prompt = day.balls[index], players = prompt.kind === "player";
  const endsAt = ball.startedAt + TODAY_SECONDS * 1000;
  const left = useClock(endsAt, 0, () => update({ over: true }));
  async function onGuess(text: string): Promise<Feedback> {
    if (ball.over || left <= 0) return feedback("over", undefined, text, players);
    let r: { status: string; name?: string; tier?: number };
    try { r = await call("/api/today/guess", { day: day.day, ball: index, guess: text }); }
    catch { return { text: "Couldn't check that. Try again.", good: false }; }
    if (r.status === "right") {
      update({ answer: { name: r.name!, tier: r.tier! }, over: true });
      return { text: `${r.name}. ${RUNS[r.tier!]} run${RUNS[r.tier!] > 1 ? "s" : ""}.`, good: true };
    }
    if (r.status === "unknown") return feedback(r.status, r.name, text, players);
    const tries = ball.tries + 1;
    update({ tries, over: tries >= TODAY_TRIES });
    const f = feedback(r.status, r.name, text, players);
    return tries >= TODAY_TRIES ? { text: `${f.text} That's ${TODAY_TRIES} wrong: dot ball.`, good: false } : { text: `${f.text} ${TODAY_TRIES - tries} left.`, good: false };
  }
  return (
    <div>
      <p className="muted small" style={{ margin: 0 }}>Ball {index + 1} of {day.balls.length}</p>
      <Over balls={balls} of={day.balls.length} />
      <p className="prompt">{prompt.text}</p>
      <Clock left={left} total={TODAY_SECONDS} />
      <div style={{ height: 12 }} />
      <AnswerBox players={players} onGuess={onGuess} disabled={ball.over || left <= 0} />
    </div>
  );
}

function Between({ day, balls, next }: { day: Day; balls: Ball[]; next: () => void }) {
  const last = balls[balls.length - 1], i = balls.length - 1;
  return (
    <div>
      <p className="muted small" style={{ margin: 0 }}>Ball {i + 1} of {day.balls.length}</p>
      <Over balls={balls} of={day.balls.length} />
      <p className="prompt">{day.balls[i].text}</p>
      <div className="card">
        {last.answer ? <p className="answer-line"><span>{last.answer.name}</span><Tier tier={last.answer.tier} /></p>
          : <p style={{ margin: 0 }}>Dot ball. No runs.</p>}
      </div>
      <button className="btn" onClick={next}>Next ball</button>
    </div>
  );
}

function Result({ day, balls }: { day: Day; balls: Ball[] }) {
  const runs = total(balls), deep = balls.filter(b => b.answer && RUNS[b.answer.tier] === 6).length;
  const text = [`Today's Mix-Up #${day.number}: ${runs} run${runs === 1 ? "" : "s"}`, "", balls.map(square).join(""), "", `Think rare. ${location.origin}/today`].join("\n");
  return (
    <div>
      <div className="card hero">
        <p className="muted small" style={{ margin: 0 }}>Today's Mix-Up #{day.number}</p>
        <div className="total">{runs}</div>
        <p style={{ margin: "4px 0 0" }}>runs off the over{deep ? `, ${deep} deep cut${deep > 1 ? "s" : ""}` : ""}</p>
      </div>
      <section className="card share">
        <p className="over big">{balls.map((b, i) => <span key={i}>{square(b)}</span>)}</p>
        <p className="muted small key">{SQUARE_KEY}</p>
        <ShareButtons text={text} />
      </section>
      <section className="card">
        <h2>Your over</h2>
        <ol className="answers">
          {day.balls.map((p, i) => (
            <li key={i}>
              <span><span className="muted small">{p.text}</span><br />{balls[i]?.answer?.name ?? <span className="muted">Dot ball</span>}</span>
              {balls[i]?.answer ? <Tier tier={balls[i].answer!.tier} /> : <span className="tier out">0</span>}
            </li>
          ))}
        </ol>
      </section>
      <NextOver />
      <button className="btn quiet" onClick={() => go("/")}>Play Mix-Up Party with friends</button>
    </div>
  );
}

function NextOver() {
  const [left, setLeft] = useState(untilTomorrow);
  useEffect(() => { const id = setInterval(() => setLeft(untilTomorrow()), 30_000); return () => clearInterval(id); }, []);
  const h = Math.floor(left / 3_600_000), m = Math.floor((left % 3_600_000) / 60_000);
  return <p className="muted small" style={{ textAlign: "center" }}>Next over in {h ? `${h}h ` : ""}{m}m</p>;
}
