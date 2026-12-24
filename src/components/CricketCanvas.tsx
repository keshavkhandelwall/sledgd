import { useEffect, useRef } from "react";
import type { Dir, Fielder, Length, Line, Outcome } from "../game/engine";
import { HIT_MS, RUN_UP, meterAt } from "../game/scene";
import type { Scene } from "../game/scene";

const W = 360, H = 380;

const LINE_X: Record<Line, number> = { leg: -1, middle: 0, off: 1 };
const BOUNCE: Record<Length, number> = { short: 0.45, good: 0.64, full: 0.82, yorker: 0.96 };
const RISE: Record<Length, number> = { short: 74, good: 46, full: 24, yorker: 6 };
const clamp01 = (x: number) => Math.max(0, Math.min(1, x));

/** A point on the pitch: z runs from the bowler (0) to the batter (1) */
const ground = (z: number) => { const p = Math.pow(z, 1.8); return { y: 138 + 200 * p, s: 0.3 + 0.7 * p }; };

export default function CricketCanvas({ scene, field, meter, target }: {
  scene: Scene; field: Fielder[];
  /** Bowling: the accuracy meter, swinging since this time */
  meter?: { since: number; stopped?: number };
  /** Bowling: where the player is aiming */
  target?: { line: Line; length: Length };
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const props = useRef({ scene, field, meter, target });
  useEffect(() => { props.current = { scene, field, meter, target }; });

  useEffect(() => {
    const canvas = ref.current!, c = canvas.getContext("2d")!;
    const dpr = Math.min(3, window.devicePixelRatio || 1);
    canvas.width = W * dpr; canvas.height = H * dpr;
    c.scale(dpr, dpr);
    const accent = getComputedStyle(document.documentElement).getPropertyValue("--accent").trim() || "#e36f47";
    let frame = 0;
    const draw = () => {
      const p = props.current, now = performance.now();
      c.clearRect(0, 0, W, H);
      if (p.scene.kind === "ball") drawPitch(c, p.scene, now, accent, p.field, p.target);
      else drawField(c, p.field, accent, p.scene.kind === "result" ? { out: p.scene.out, t: clamp01((now - p.scene.start) / HIT_MS) } : undefined);
      if (p.meter) drawMeter(c, p.meter.stopped ?? meterAt(p.meter.since, now), accent);
      frame = requestAnimationFrame(draw);
    };
    draw();
    return () => cancelAnimationFrame(frame);
  }, []);

  return <canvas ref={ref} aria-hidden="true" style={{ width: "100%", display: "block", borderRadius: 18, aspectRatio: `${W} / ${H}`, background: "#1d5b34" }} />;
}

type C = CanvasRenderingContext2D;
function disc(c: C, x: number, y: number, r: number, fill: string) { c.fillStyle = fill; c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill(); }
function limb(c: C, x1: number, y1: number, x2: number, y2: number, width: number, colour: string) {
  c.strokeStyle = colour; c.lineWidth = width; c.lineCap = "round"; c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke();
}

// ── Behind the batter ────────────────────────────────────────
function drawPitch(c: C, scene: Extract<Scene, { kind: "ball" }>, now: number, accent: string, field: Fielder[], target?: { line: Line; length: Length }) {
  const sky = c.createLinearGradient(0, 0, 0, 112);
  sky.addColorStop(0, "#0b1524"); sky.addColorStop(1, "#24415c");
  c.fillStyle = sky; c.fillRect(0, 0, W, 112);
  c.fillStyle = "#16263a"; c.fillRect(0, 70, W, 36);
  for (let i = 0; i < 150; i++) disc(c, (i * 47) % W, 75 + ((i * 29) % 28), 1.4, ["#4b6785", "#8093a8", "#a8763f", "#6a4a5e"][i % 4]);
  c.fillStyle = accent; c.fillRect(0, 105, W, 3);
  const grass = c.createLinearGradient(0, 108, 0, H);
  grass.addColorStop(0, "#2a7a45"); grass.addColorStop(1, "#1d5b34");
  c.fillStyle = grass; c.fillRect(0, 108, W, H - 108);
  c.fillStyle = "#cdb183"; c.beginPath(); c.moveTo(162, 132); c.lineTo(198, 132); c.lineTo(258, H); c.lineTo(102, H); c.fill();
  c.strokeStyle = "rgba(255,255,255,0.8)"; c.lineWidth = 2; c.beginPath(); c.moveTo(108, 345); c.lineTo(252, 345); c.stroke();

  if (target) {
    const g = ground(BOUNCE[target.length]);
    c.strokeStyle = "#fff"; c.lineWidth = 2; c.beginPath();
    c.ellipse(180 + LINE_X[target.line] * 24 * g.s, g.y, 17 * g.s, 7 * g.s, 0, 0, Math.PI * 2); c.stroke();
  }
  stumps(c, 180, 136, 0.34);

  const released = scene.start + RUN_UP, z = (now - released) / scene.ball.ms;
  const run = clamp01((now - scene.start) / RUN_UP);
  bowler(c, 163, 118 + run * 16, run, now);

  // The computer's or your own swing starts a touch before contact, so bat and ball meet
  const swing = scene.swing ? clamp01((now - scene.swing.at) / 170) : 0;
  stumps(c, 180, 372, 1);
  batter(c, 132, 352, swing, scene.swing?.dir ?? "straight");

  if (z >= 0 && z < 1.25) {
    const b = BOUNCE[scene.ball.length], g = ground(Math.min(z, 1.2));
    // It moves in the air or off the pitch, and ends on its line
    const drift = scene.ball.move * (1 - clamp01(z));
    const x = 180 + (LINE_X[scene.ball.line] + drift) * 24 * g.s;
    const up = z < b
      ? 62 * (1 - z / b) * (1 + 0.35 * (z / b))
      : RISE[scene.ball.length] * Math.sin(clamp01((z - b) / (1.35 - b)) * Math.PI * 0.62);
    if (z > b) { const m = ground(b); disc(c, 180 + (LINE_X[scene.ball.line] + scene.ball.move * (1 - b)) * 24 * m.s, m.y, 3 * m.s, "rgba(90,60,30,0.45)"); }
    c.fillStyle = "rgba(0,0,0,0.3)"; c.beginPath(); c.ellipse(x, g.y, 7 * g.s, 2.6 * g.s, 0, 0, Math.PI * 2); c.fill();
    disc(c, x, g.y - up * g.s - 6 * g.s, 7.5 * g.s, "#d8322a");
    disc(c, x - 2 * g.s, g.y - up * g.s - 8 * g.s, 2 * g.s, "rgba(255,255,255,0.55)");
    // Timing ring: closes on the bat at the moment to hit
    if (!scene.swing && z < 1.05) {
      c.strokeStyle = z > 0.93 ? "#fff" : "rgba(255,255,255,0.4)"; c.lineWidth = z > 0.93 ? 3.5 : 2;
      c.beginPath(); c.arc(180, 322, 15 + 62 * Math.max(0, 1 - z), 0, Math.PI * 2); c.stroke();
      c.setLineDash([3, 4]); c.strokeStyle = "rgba(255,255,255,0.7)"; c.lineWidth = 1.5; c.beginPath(); c.arc(180, 322, 15, 0, Math.PI * 2); c.stroke(); c.setLineDash([]);
    }
  }
  miniMap(c, field);
}

function stumps(c: C, x: number, y: number, s: number) {
  for (const dx of [-8, 0, 8]) limb(c, x + dx * s, y, x + dx * s, y - 42 * s, 3.4 * s, "#f3e3bd");
  limb(c, x - 9 * s, y - 43 * s, x + 9 * s, y - 43 * s, 2.4 * s, "#fff");
}
function bowler(c: C, x: number, y: number, run: number, now: number) {
  const step = run < 1 ? Math.sin(now / 55) * 5 : 0, arm = run < 0.7 ? 0.6 : 0.6 + (run - 0.7) * 14;
  limb(c, x, y, x - 3 + step, y + 15, 3, "#e8edf2"); limb(c, x, y, x + 3 - step, y + 15, 3, "#e8edf2");
  limb(c, x, y - 14, x, y, 6, "#3f77b5"); disc(c, x, y - 19, 4, "#b98255");
  limb(c, x, y - 12, x + Math.sin(arm) * 12, y - 12 - Math.cos(arm) * -12, 2.6, "#b98255");
}
function batter(c: C, x: number, y: number, swing: number, dir: Dir) {
  limb(c, x - 6, y - 38, x - 10, y, 12, "#eef1f4"); limb(c, x + 6, y - 38, x + 10, y, 12, "#eef1f4");
  limb(c, x, y - 76, x, y - 40, 24, "#c8472f"); disc(c, x + 3, y - 97, 12, "#7e2418"); limb(c, x + 3, y - 99, x + 18, y - 97, 4, "#7e2418");
  const hx = x + 18, hy = y - 52;
  limb(c, x + 4, y - 72, hx, hy, 8, "#c8472f");
  // Bat: raised, then down through the line of the ball and around to where the shot went
  const angle = 2.7 + ({ leg: -1.5, straight: 0.1, off: 1.2 }[dir] - 2.7) * swing;
  limb(c, hx, hy, hx + Math.sin(angle) * 48, hy + Math.cos(angle) * 48, 9, "#e3c58d");
}
function miniMap(c: C, field: Fielder[]) {
  c.fillStyle = "rgba(9,20,14,0.72)"; c.beginPath(); c.arc(312, 158, 40, 0, Math.PI * 2); c.fill();
  c.strokeStyle = "rgba(255,255,255,0.55)"; c.lineWidth = 1; c.stroke();
  for (const p of field) { const q = spot(p.a, p.d, 312, 158, 37); disc(c, q.x, q.y, 2.4, "#ffd76a"); }
  disc(c, 312, 158, 2.4, "#fff");
}

// ── From above ───────────────────────────────────────────────
const spot = (a: number, d: number, cx = 180, cy = 196, R = 158) => ({ x: cx + Math.sin((a * Math.PI) / 180) * d * R, y: cy - Math.cos((a * Math.PI) / 180) * d * R });

function drawField(c: C, field: Fielder[], accent: string, hit?: { out: Outcome; t: number }) {
  c.fillStyle = "#15482a"; c.fillRect(0, 0, W, H);
  c.save(); c.beginPath(); c.arc(180, 196, 164, 0, Math.PI * 2); c.clip();
  for (let i = 0; i < 12; i++) { c.fillStyle = i % 2 ? "#28753f" : "#2d8047"; c.fillRect(0, 28 + i * 28, W, 28); }
  c.restore();
  c.strokeStyle = "#fff"; c.lineWidth = 3; c.beginPath(); c.arc(180, 196, 162, 0, Math.PI * 2); c.stroke();
  c.setLineDash([4, 6]); c.strokeStyle = "rgba(255,255,255,0.35)"; c.lineWidth = 1.5; c.beginPath(); c.arc(180, 196, 84, 0, Math.PI * 2); c.stroke(); c.setLineDash([]);
  c.fillStyle = "#cdb183"; c.fillRect(174, 152, 12, 48);
  c.fillStyle = "rgba(255,255,255,0.55)"; c.font = "700 11px system-ui, sans-serif"; c.textAlign = "center";
  c.fillText("LEG SIDE", 42, 372); c.fillText("OFF SIDE", 318, 372);

  const end = hit && spot(hit.out.a, hit.out.d);
  for (const p of field) {
    const q = spot(p.a, p.d);
    // Whoever the ball went to comes to meet it
    if (hit && end && hit.out.fielder && (p.name === hit.out.fielder || p.name.endsWith(hit.out.fielder))) {
      q.x += (end.x - q.x) * hit.t; q.y += (end.y - q.y) * hit.t;
    }
    disc(c, q.x, q.y + 1.5, 6, "rgba(0,0,0,0.3)"); disc(c, q.x, q.y, 5.5, "#ffd76a");
    if (!hit && p.d > 0.35) { c.fillStyle = "rgba(255,255,255,0.75)"; c.font = "600 9px system-ui, sans-serif"; c.fillText(p.name, Math.max(34, Math.min(326, q.x)), q.y + 16); }
  }
  disc(c, 180, 196, 5.5, "#fff");

  if (hit && end && hit.out.d > 0) {
    const ease = 1 - Math.pow(1 - hit.t, hit.out.air ? 1.4 : 2.2);
    const x = 180 + (end.x - 180) * ease, y = 196 + (end.y - 196) * ease;
    const height = hit.out.air ? Math.sin(ease * Math.PI * (hit.out.runs === 6 ? 0.8 : 1)) * 46 * Math.max(0.35, hit.out.d) : 0;
    limb(c, 180, 196, x, y, 2, hit.out.wicket ? "rgba(255,90,80,0.8)" : hit.out.runs >= 4 ? accent : "rgba(255,255,255,0.7)");
    if (height) disc(c, x, y, 3, "rgba(0,0,0,0.35)");
    disc(c, x, y - height, 4.5 + height / 14, "#e23b31");
  }
}

function drawMeter(c: C, at: number, accent: string) {
  const x0 = 60, w = 240, y = 350;
  c.fillStyle = "rgba(6,12,9,0.8)"; c.beginPath(); c.roundRect(x0 - 10, y - 12, w + 20, 34, 12); c.fill();
  const zone = (half: number, colour: string) => { c.fillStyle = colour; c.fillRect(180 - (w / 2) * half, y, w * half, 10); };
  zone(1, "#9c3a30"); zone(0.5, "#c9993a"); zone(0.2, "#43a85a");
  c.fillStyle = "#fff"; c.fillRect(180 + (w / 2) * at - 2, y - 6, 4, 22);
  c.strokeStyle = accent; c.lineWidth = 1; c.strokeRect(x0, y, w, 10);
}
