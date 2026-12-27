import { useState } from "react";
import { share } from "./api";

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
