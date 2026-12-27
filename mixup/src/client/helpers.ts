/** Helpers the screens share: moving between pages, the round clock, and what to say after a guess */
import { useEffect, useRef, useState } from "react";

export function go(path: string) {
  history.pushState(null, "", path);
  dispatchEvent(new PopStateEvent("popstate"));
  scrollTo(0, 0);
}

/** Seconds left, ticking; calls onZero once */
export function useClock(endsAt: number, offset: number, onZero: () => void) {
  const [now, setNow] = useState(() => Date.now() + offset);
  const fired = useRef(false), zero = useRef(onZero);
  useEffect(() => { zero.current = onZero; });
  useEffect(() => {
    fired.current = false;
    const tick = () => {
      const t = Date.now() + offset;
      setNow(t);
      if (t >= endsAt && !fired.current) { fired.current = true; zero.current(); }
    };
    tick();
    const id = setInterval(tick, 250);
    return () => clearInterval(id);
  }, [endsAt, offset]);
  return Math.max(0, endsAt - now);
}

export interface Feedback { text: string; good: boolean }

/** What to tell someone after a guess */
export function feedback(status: string, name: string | undefined, typed: string, players: boolean): Feedback {
  switch (status) {
    case "right": return { text: `${name}. In.`, good: true };
    case "wrong": return { text: `${name} doesn't fit this one.`, good: false };
    case "again": return { text: `You already have ${name}.`, good: false };
    case "unknown": return { text: players ? `We don't know "${typed}". Try their full name.` : `"${typed}" isn't on our list.`, good: false };
    case "over": return { text: "Time's up for this one.", good: false };
    case "full": return { text: "That's the most answers a round can take.", good: false };
    case "tries": return { text: "Too many guesses this round.", good: false };
    default: return { text: "Couldn't check that. Try again.", good: false };
  }
}

/** One square per answer, coloured like the run badges: the rarer the answer, the hotter the square */
export const SQUARE: Record<number, string> = { 1: "⬜", 2: "🟦", 3: "🟪", 4: "🟧", 6: "🟥" };
export const NOTHING = "⬛";
export const SQUARE_KEY = "⬜ 1 · 🟦 2 · 🟪 3 · 🟧 4 · 🟥 6 (deep cut)";
