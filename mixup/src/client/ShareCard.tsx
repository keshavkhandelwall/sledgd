import { useState } from "react";
import { share } from "./api";
import { NOTHING, SQUARE, SQUARE_KEY } from "./helpers";

const MOST = 12;
type Round = { prompt: string; runs: number[] };

/** "🟥🟧⬜⬜" for one round, rarest first, long rounds cut short */
function squares(runs: number[]) {
  if (!runs.length) return NOTHING;
  const sorted = [...runs].sort((a, b) => b - a);
  const shown = sorted.slice(0, MOST).map(r => SQUARE[r] ?? NOTHING).join("");
  return sorted.length > MOST ? `${shown} +${sorted.length - MOST}` : shown;
}

function shareText(total: number, rounds: Round[], link: string) {
  const lines = rounds.map((r, i) => `R${i + 1} ${squares(r.runs)} ${r.runs.reduce((n, x) => n + x, 0)}`);
  const sixes = rounds.reduce((n, r) => n + r.runs.filter(x => x === 6).length, 0);
  return [
    `Mix-Up Party by Sledgd: ${total} runs${sixes ? `, ${sixes} deep cut${sixes > 1 ? "s" : ""}` : ""}`,
    "",
    ...lines,
    "",
    `Think rare. Can you beat it? ${link}`,
  ].join("\n");
}

/** Share sheet on phones, plus WhatsApp, X and a plain copy */
export function ShareButtons({ text, label = "Share your score" }: { text: string; label?: string }) {
  const [note, setNote] = useState("");
  const enc = encodeURIComponent(text);
  const copy = () => navigator.clipboard.writeText(text).then(() => setNote("Copied. Paste it anywhere."), () => setNote("Couldn't copy from this browser."));
  return (
    <>
      <button className="btn" onClick={() => void share(text).then(setNote)}>{label}</button>
      <div className="row share-to">
        <a className="btn quiet" href={`https://wa.me/?text=${enc}`} target="_blank" rel="noopener noreferrer">WhatsApp</a>
        <a className="btn quiet" href={`https://x.com/intent/post?text=${enc}`} target="_blank" rel="noopener noreferrer">X</a>
        <button className="btn quiet" onClick={() => void copy()}>Copy</button>
      </div>
      {note && <p role="status" className="small" style={{ marginBottom: 0 }}>{note}</p>}
    </>
  );
}

/** The end of a party: your rounds as squares, ready to share */
export function ShareCard({ total, rounds }: { total: number; rounds: Round[] }) {
  return (
    <section className="card share">
      <h2>Your innings</h2>
      <ol className="grid-rounds">
        {rounds.map((r, i) => (
          <li key={i} title={r.prompt}>
            <span className="muted small">R{i + 1}</span>
            <span className="squares">{squares(r.runs)}</span>
            <span className="runs">{r.runs.reduce((n, x) => n + x, 0)}</span>
          </li>
        ))}
      </ol>
      <p className="muted small key">{SQUARE_KEY}</p>
      <ShareButtons text={shareText(total, rounds, location.origin)} />
    </section>
  );
}
