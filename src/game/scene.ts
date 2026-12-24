import type { Delivery, Dir, Outcome } from "./engine.ts";

/** The bowler's run-up, in ms */
export const RUN_UP = 750;
/** How long the ball takes to reach the field position on screen */
export const HIT_MS = 1250;

/** What the canvas is showing. Times are performance.now() values, so taps and drawing share one clock. */
export type Scene =
  | { kind: "field" }
  | { kind: "ball"; start: number; ball: Delivery; swing?: { at: number; dir: Dir } }
  | { kind: "result"; start: number; out: Outcome };

/** When the ball reaches the bat */
export const arrival = (scene: Extract<Scene, { kind: "ball" }>) => scene.start + RUN_UP + scene.ball.ms;

/** Meter position at a moment, -1..1. The middle is a perfect ball. */
export const meterAt = (since: number, now: number) => Math.sin(((now - since) / 1250) * Math.PI * 2 - Math.PI / 2);
