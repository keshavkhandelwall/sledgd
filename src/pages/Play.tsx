import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { BottomNav } from "../components/Navigation";
import { LongShotCard } from "./LongShot";
import { TeamBadge } from "../components/cricket";
import { goalText, plural, youBat } from "../game/engine";
import type { Scenario } from "../game/engine";
import { currentStreak, loadProgress } from "../game/progress";
import { PACKS, SCENARIOS, dayNumber, scenarioOfTheDay } from "../game/scenarios";

export function Stars({ n, size = 16 }: { n: number; size?: number }) {
  return (
    <span role="img" aria-label={`${n} of 3 stars`} style={{ display: "inline-flex", gap: 3 }}>
      {[1, 2, 3].map(i => (
        <svg key={i} width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" fill={i <= n ? "#f2b63c" : "none"} stroke={i <= n ? "#f2b63c" : "currentColor"} strokeWidth="1.8" strokeLinejoin="round" opacity={i <= n ? 1 : 0.35}>
          <path d="M12 2.8l2.9 5.9 6.5.9-4.7 4.6 1.1 6.4-5.8-3-5.8 3 1.1-6.4L2.6 9.6l6.5-.9z" />
        </svg>
      ))}
    </span>
  );
}

const LEVEL = { 1: "Easy", 2: "Medium", 3: "Hard" };

/** Today's scenario, shown on the Play page and on Home so there is always something new. */
export function TodayCard() {
  const navigate = useNavigate();
  const [progress] = useState(loadProgress);
  const s = scenarioOfTheDay(), streak = currentStreak(progress), done = progress.lastDay === dayNumber();
  return (
    <button onClick={() => navigate(`/play/${s.id}`)} style={{
      width: "100%", textAlign: "left", cursor: "pointer", fontFamily: "var(--font-main)", color: "#fff", border: "none", borderRadius: 20, padding: 20,
      background: "linear-gradient(150deg, #2b7d47 0%, #174d2b 100%)",
    }}>
      <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12, fontWeight: 700, color: "rgba(255,255,255,0.85)" }}>
        <span>Today's scenario</span>
        <span>{done ? "Played today" : streak ? "Keep your streak" : ""}{streak ? ` · ${plural(streak, "day")}` : ""}</span>
      </div>
      <div style={{ fontFamily: "var(--font-display)", fontSize: 25, fontWeight: 800, letterSpacing: "-0.03em", lineHeight: 1.15, margin: "12px 0 6px" }}>{s.title}</div>
      <div style={{ fontSize: 14, lineHeight: 1.5, color: "rgba(255,255,255,0.9)" }}>{s.you} v {s.them}. {goalText(s)}.</div>
      <div style={{ display: "inline-block", marginTop: 16, padding: "11px 20px", borderRadius: 100, background: "#fff", color: "#174d2b", fontSize: 13, fontWeight: 800 }}>{done ? "Play again" : youBat(s) ? "Go in to bat" : "Take the ball"}</div>
    </button>
  );
}

export default function Play() {
  const navigate = useNavigate();
  const [progress] = useState(loadProgress);
  const total = SCENARIOS.reduce((n, s) => n + (progress.stars[s.id] ?? 0), 0);

  return (
    <div style={{ minHeight: "100vh", background: "var(--page-bg)", color: "var(--text-primary)", fontFamily: "var(--font-main)", paddingBottom: 120 }}>
      <div style={{ maxWidth: 640, margin: "0 auto", padding: "22px 20px 0" }}>
        <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", marginBottom: 16 }}>
          <h1 style={{ fontFamily: "var(--font-display)", fontSize: 30, letterSpacing: "-0.03em", margin: 0 }}>Play</h1>
          <span style={{ fontSize: 13, color: "var(--text-secondary)" }}>{total} of {SCENARIOS.length * 3} stars</span>
        </div>

        <LongShotCard />
        <div style={{ height: 12 }} />
        <TodayCard />

        <button onClick={() => navigate("/unbeaten")} style={{
          width: "100%", marginTop: 12, padding: "16px 20px", borderRadius: 20, textAlign: "left", cursor: "pointer", fontFamily: "var(--font-main)",
          background: "var(--bg-card)", border: "1px solid var(--border)", color: "var(--text-primary)", display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12,
        }}>
          <span>
            <span style={{ display: "block", fontSize: 16, fontWeight: 800 }}>14-0</span>
            <span style={{ fontSize: 13, color: "var(--text-secondary)" }}>Draft an IPL side and see if it goes unbeaten</span>
          </span>
          <span aria-hidden="true" style={{ color: "var(--accent)", fontWeight: 800 }}>→</span>
        </button>

        {PACKS.map(pack => (
          <section key={pack.id} style={{ marginTop: 30 }}>
            <h2 style={{ fontFamily: "var(--font-display)", fontSize: 20, letterSpacing: "-0.02em", margin: 0 }}>{pack.name}</h2>
            <p style={{ fontSize: 13, color: "var(--text-secondary)", margin: "3px 0 12px" }}>{pack.blurb}</p>
            <div style={{ background: "var(--bg-card)", border: "1px solid var(--border)", borderRadius: 18, overflow: "hidden" }}>
              {SCENARIOS.filter(s => s.pack === pack.id).map((s, i) => <Row key={s.id} s={s} first={i === 0} stars={progress.stars[s.id] ?? 0} onClick={() => navigate(`/play/${s.id}`)} />)}
            </div>
          </section>
        ))}
        <p style={{ fontSize: 12, color: "var(--text-muted)", margin: "24px 0 0" }}>All scenarios are made up. Stars and streaks are saved on this device.</p>
      </div>
      <BottomNav active="play" />
    </div>
  );
}

function Row({ s, first, stars, onClick }: { s: Scenario; first: boolean; stars: number; onClick: () => void }) {
  return (
    <button onClick={onClick} style={{
      width: "100%", display: "flex", alignItems: "center", gap: 12, padding: "14px 16px", textAlign: "left", cursor: "pointer", background: "none",
      border: "none", borderTop: first ? "none" : "1px solid var(--border)", color: "var(--text-primary)", fontFamily: "var(--font-main)",
    }}>
      <TeamBadge teamName={s.you} size={34} />
      <span style={{ flex: 1, minWidth: 0 }}>
        <span style={{ display: "block", fontSize: 14, fontWeight: 800 }}>{s.title}</span>
        <span style={{ display: "block", fontSize: 12, color: "var(--text-secondary)", marginTop: 2, lineHeight: 1.4 }}>{goalText(s)}</span>
      </span>
      <span style={{ textAlign: "right", flexShrink: 0 }}>
        <Stars n={stars} size={14} />
        <span style={{ display: "block", fontSize: 11, color: "var(--text-muted)", marginTop: 3 }}>{youBat(s) ? "Bat" : "Bowl"} · {LEVEL[s.level]}</span>
      </span>
    </button>
  );
}
