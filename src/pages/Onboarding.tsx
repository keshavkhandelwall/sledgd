import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { TeamBadge } from "../components/cricket";
import { TEAMS } from "../data/teams";


export default function Onboarding() {
  const navigate = useNavigate();
  const [step, setStep] = useState<1|2|3>(1);
  const [username, setUsername] = useState("");
  const [usernameError, setUsernameError] = useState("");
  const [favTeam, setFavTeam] = useState("");

  function handleUsernameNext() {
    const u = username.trim().replace(/\s+/g, "_").toLowerCase();
    if (u.length < 3) { setUsernameError("At least 3 characters"); return; }
    if (!/^[a-z0-9_]+$/.test(u)) { setUsernameError("Only letters, numbers, underscores"); return; }
    setUsernameError("");
    localStorage.setItem("sledgd_username", u);
    setStep(2);
  }

  function handleTeamNext() {
    if (favTeam) localStorage.setItem("sledgd_fav_team", favTeam);
    setStep(3);
  }

  function handleFinish() {
    localStorage.setItem("sledgd_onboarded", "true");
    navigate("/home");
  }

  return (
    <div style={{ minHeight: "100vh", background: "var(--page-bg)", color: "var(--text-primary)", fontFamily: "var(--font-main)", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", padding: "24px" }}>
      {/* Progress dots */}
      <div style={{ display: "flex", gap: 8, marginBottom: 40 }}>
        {[1,2,3].map(i => (
          <div key={i} style={{ width: i === step ? 24 : 8, height: 8, borderRadius: 100, background: i === step ? "var(--accent)" : i < step ? "var(--accent-border)" : "rgb(var(--fg) / 0.1)", transition: "all 0.3s" }} />
        ))}
      </div>

      <div style={{ width: "100%", maxWidth: 400 }}>

        {/* STEP 1 — Username */}
        {step === 1 && (
          <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
            <div>
              <div style={{ fontSize: 28, fontWeight: 900, letterSpacing: "-0.02em", marginBottom: 8 }}>Pick your username</div>
              <div style={{ fontSize: 13, color: "rgb(var(--fg) / 0.4)" }}>This is how other fans will see you</div>
            </div>
            <div>
              <div style={{ display: "flex", alignItems: "center", background: "var(--bg-card)", border: `1px solid ${usernameError ? "#E53935" : "rgb(var(--fg) / 0.1)"}`, borderRadius: 14, padding: "14px 16px", gap: 8 }}>
                <span style={{ color: "rgb(var(--fg) / 0.3)", fontSize: 14, fontWeight: 700 }}>@</span>
                <input
                  value={username}
                  onChange={e => { setUsername(e.target.value); setUsernameError(""); }}
                  onKeyDown={e => e.key === "Enter" && handleUsernameNext()}
                  placeholder="rohit_fan99"
                  autoFocus
                  style={{ flex: 1, background: "none", border: "none", outline: "none", color: "var(--text-primary)", fontSize: 16, fontWeight: 700, fontFamily: "inherit" }}
                />
              </div>
              {usernameError && <div style={{ fontSize: 11, color: "#E53935", marginTop: 6, marginLeft: 4 }}>{usernameError}</div>}
            </div>
            <button onClick={handleUsernameNext} style={{ padding: "16px", background: "var(--accent)", border: "none", borderRadius: 14, color: "var(--on-accent)", fontSize: 14, fontWeight: 800, cursor: "pointer", letterSpacing: "0.06em" }}>
              Continue →
            </button>
          </div>
        )}

        {/* STEP 2 — Fav team */}
        {step === 2 && (
          <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
            <div>
              <div style={{ fontSize: 28, fontWeight: 900, letterSpacing: "-0.02em", marginBottom: 8 }}>Your favourite team?</div>
              <div style={{ fontSize: 13, color: "rgb(var(--fg) / 0.4)" }}>We'll personalise your experience</div>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 10 }}>
              {TEAMS.map(t => (
                <button key={t.code} onClick={() => setFavTeam(t.code)} style={{
                  padding: "16px 8px 12px", borderRadius: 16, cursor: "pointer",
                  background: favTeam === t.code ? "color-mix(in srgb, var(--accent) 12%, transparent)" : "rgb(var(--fg) / 0.03)",
                  border: `1.5px solid ${favTeam === t.code ? "var(--accent)" : "rgb(var(--fg) / 0.06)"}`,
                  display: "flex", flexDirection: "column", alignItems: "center", gap: 8,
                  transition: "all 0.2s cubic-bezier(0.4, 0, 0.2, 1)",
                  transform: favTeam === t.code ? "scale(1.05)" : "scale(1)",
                  boxShadow: favTeam === t.code ? "0 8px 24px color-mix(in srgb, var(--accent) 20%, transparent)" : "none",
                }}>
                  <TeamBadge teamName={t.code} size={36} />
                  <span style={{ fontSize: 10, fontWeight: 900, color: favTeam === t.code ? "var(--accent)" : "rgb(var(--fg) / 0.5)", letterSpacing: "0.08em" }}>{t.code}</span>
                </button>
              ))}
            </div>
            <div style={{ display: "flex", gap: 10 }}>
              <button onClick={() => setStep(1)} style={{ flex: 1, padding: "14px", background: "var(--bg-card)", border: "1px solid rgb(var(--fg) / 0.08)", borderRadius: 14, color: "rgb(var(--fg) / 0.4)", fontSize: 13, fontWeight: 700, cursor: "pointer" }}>Back</button>
              <button onClick={handleTeamNext} style={{ flex: 2, padding: "14px", background: "var(--accent)", border: "none", borderRadius: 14, color: "var(--on-accent)", fontSize: 13, fontWeight: 800, cursor: "pointer" }}>
                {favTeam ? `Go with ${favTeam} →` : "Skip →"}
              </button>
            </div>
          </div>
        )}

        {/* STEP 3 — Ready */}
        {step === 3 && (
          <div style={{ display: "flex", flexDirection: "column", gap: 24, alignItems: "center", textAlign: "center" }}>
            <div style={{ width: 80, height: 80, borderRadius: "50%", background: "linear-gradient(135deg,var(--accent),#c9562e)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 32, boxShadow: "0 0 40px var(--accent-border)" }}><svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 13l4 4L19 7" /></svg></div>
            <div>
              <div style={{ fontSize: 28, fontWeight: 900, letterSpacing: "-0.02em", marginBottom: 8 }}>You're in, @{localStorage.getItem("sledgd_username")}</div>
              <div style={{ fontSize: 13, color: "rgb(var(--fg) / 0.4)", lineHeight: 1.6 }}>Rate players, share your take, see what the community thinks. Let's go.</div>
            </div>
            <button onClick={handleFinish} style={{ width: "100%", padding: "16px", background: "var(--accent)", border: "none", borderRadius: 14, color: "var(--on-accent)", fontSize: 14, fontWeight: 800, cursor: "pointer", boxShadow: "0 8px 32px color-mix(in srgb, var(--accent) 35%, transparent)" }}>
              Enter SLEDGD →
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
