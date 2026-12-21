import { useState, useEffect, useRef } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { saveSession, clearSession, credentialsError, isLoggedIn } from "../services/auth";

const API = import.meta.env.VITE_API_URL ?? "http://localhost:4000";

const T = {
  base: "#0a0c12", card: "rgba(255,255,255,0.05)", cardHover: "rgba(255,255,255,0.09)", elevated: "#141722", input: "rgba(255,255,255,0.05)",
  accent: "#E36F47", accentDim: "rgba(227,111,71,0.12)", accentBorder: "rgba(227,111,71,0.3)",
  textPrimary: "#ffffff", textSec: "#C5CED3", textMuted: "rgba(197,206,211,0.5)", textFaint: "rgba(197,206,211,0.2)",
  border: "rgba(255,255,255,0.10)", borderStr: "rgba(255,255,255,0.18)", live: "#b6ff3b",
};
const FH = "var(--font-display)";
const FB = "var(--font-main)";
const STADIUMS = [
  "/stadium1.jpg",
  "/stadium2.jpg",
  "/stadium3.jpg",
];

const IPL_TEAMS = [
  { key: "csk", short: "CSK", name: "Chennai Super Kings", color: "#F9CD05", text: "#000" },
  { key: "mi", short: "MI", name: "Mumbai Indians", color: "#004BA0", text: "#fff" },
  { key: "rcb", short: "RCB", name: "Royal Challengers Bengaluru", color: "#EC1C24", text: "#fff" },
  { key: "kkr", short: "KKR", name: "Kolkata Knight Riders", color: "#3A225D", text: "#B3A123" },
  { key: "srh", short: "SRH", name: "Sunrisers Hyderabad", color: "#F26522", text: "#fff" },
  { key: "rr", short: "RR", name: "Rajasthan Royals", color: "#EA1A85", text: "#fff" },
  { key: "pbks", short: "PBKS", name: "Punjab Kings", color: "#ED1B24", text: "#fff" },
  { key: "dc", short: "DC", name: "Delhi Capitals", color: "#0078BC", text: "#fff" },
  { key: "gt", short: "GT", name: "Gujarat Titans", color: "#C8A951", text: "#000" },
  { key: "lsg", short: "LSG", name: "Lucknow Super Giants", color: "#A72056", text: "#FFCD00" },
];

const NAT_TEAMS = [
  { key: "ind", name: "India", flag: "🇮🇳" }, { key: "aus", name: "Australia", flag: "🇦🇺" },
  { key: "eng", name: "England", flag: "🏴󠁧󠁢󠁥󠁮󠁧󠁿" }, { key: "pak", name: "Pakistan", flag: "🇵🇰" },
  { key: "sa", name: "South Africa", flag: "🇿🇦" }, { key: "nz", name: "New Zealand", flag: "🇳🇿" },
  { key: "wi", name: "West Indies", flag: "🏏" }, { key: "sl", name: "Sri Lanka", flag: "🇱🇰" },
  { key: "ban", name: "Bangladesh", flag: "🇧🇩" }, { key: "afg", name: "Afghanistan", flag: "🇦🇫" },
];


function MockMatch() {
  return (
    <div style={{ background: T.card, borderRadius: 16, padding: 16, border: `1px solid ${T.border}`, fontFamily: FB }}>
      <div style={{ fontSize: 9, color: T.textMuted, letterSpacing: "0.2em", textTransform: "uppercase", marginBottom: 12, display: "flex", alignItems: "center", gap: 6 }}>
        <span style={{ width: 6, height: 6, borderRadius: "50%", background: T.live, boxShadow: `0 0 8px ${T.live}`, display: "inline-block" }} />
        IPL 2026 · LIVE
      </div>
      {[["MI", "Mumbai Indians", "186/4 (18.2 ov)", true], ["CSK", "Chennai Super Kings", "Yet to bat", false]].map(([code, full, score, hi]: any, i: number) => (
        <div key={i} style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 10 }}>
          <div style={{ width: 34, height: 34, borderRadius: "50%", background: code === "MI" ? "#004BA0" : "#F9CD05", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 9, fontWeight: 800, color: code === "MI" ? "#fff" : "#000", fontFamily: FH, letterSpacing: "-0.02em", flexShrink: 0 }}>{code}</div>
          <span style={{ flex: 1, fontSize: 13, fontWeight: 600, color: T.textPrimary }}>{full}</span>
          <span style={{ fontSize: 12, fontWeight: 700, color: hi ? T.accent : T.textMuted }}>{score}</span>
        </div>
      ))}
      <div style={{ marginTop: 10, padding: "6px 12px", background: T.accentDim, border: `1px solid ${T.accentBorder}`, borderRadius: 8, fontSize: 10, color: T.accent, fontWeight: 700, textAlign: "center" }}>MI batting · Need 47 off 10 balls</div>
    </div>
  );
}

function MockPlayerRate() {
  const pl = [{ name: "Rohit Sharma", role: "BAT", r: 8.5 }, { name: "Jasprit Bumrah", role: "BOWL", r: 9.2 }, { name: "Hardik Pandya", role: "ALL", r: 0 }];
  return (
    <div style={{ background: T.card, borderRadius: 16, border: `1px solid ${T.border}`, overflow: "hidden", fontFamily: FB }}>
      <div style={{ padding: "10px 16px", background: T.elevated, borderBottom: `1px solid ${T.border}`, fontSize: 10, fontWeight: 700, color: T.textMuted, letterSpacing: "0.15em", textTransform: "uppercase" }}>BATTERS</div>
      {pl.map((p, i) => (
        <div key={i} style={{ display: "flex", alignItems: "center", gap: 12, padding: "12px 16px", borderBottom: i < pl.length - 1 ? `1px solid ${T.border}` : "none" }}>
          <div style={{ width: 40, height: 40, borderRadius: "50%", background: T.elevated, border: `1px solid ${T.borderStr}`, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 11, fontWeight: 700, color: T.textMuted, flexShrink: 0 }}>{p.name.split(" ").map((w: string) => w[0]).join("").slice(0, 2)}</div>
          <div style={{ flex: 1 }}>
            <div style={{ fontSize: 14, fontWeight: 600, color: T.textPrimary }}>{p.name}</div>
            <div style={{ fontSize: 10, color: T.textMuted, textTransform: "uppercase", letterSpacing: "0.1em" }}>{p.role}</div>
          </div>
          <span style={{ fontFamily: FH, fontSize: 24, letterSpacing: "-0.02em", color: p.r === 0 ? T.textFaint : p.r >= 8 ? "#43A047" : "#FF9800" }}>{p.r === 0 ? "0.0" : p.r.toFixed(1)}</span>
        </div>
      ))}
    </div>
  );
}

function MockReview() {
  return (
    <div style={{ background: T.card, borderRadius: 16, padding: 16, border: `1px solid ${T.border}`, fontFamily: FB }}>
      <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 12 }}>
        <div style={{ width: 36, height: 36, borderRadius: "50%", background: `linear-gradient(135deg,${T.accent},#f59e6b)`, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 13, fontWeight: 800, color: "#fff", fontFamily: FH, flexShrink: 0 }}>K</div>
        <div style={{ flex: 1 }}>
          <div style={{ fontSize: 13, fontWeight: 700, color: T.textPrimary }}>@keshav_cricket</div>
          <div style={{ fontSize: 10, color: T.textMuted }}>MI fan · 2 min ago</div>
        </div>
        <div style={{ fontFamily: FH, fontSize: 28, color: "#43A047" }}>8.5</div>
      </div>
      <p style={{ margin: 0, fontSize: 13, color: T.textSec, lineHeight: 1.6 }}>Bumrah was absolutely unplayable tonight. That last over was pure class 🔥</p>
      <div style={{ display: "flex", gap: 16, marginTop: 12 }}>
        <span style={{ fontSize: 11, color: T.textMuted }}>👍 24</span>
        <span style={{ fontSize: 11, color: T.textMuted }}>💬 6</span>
      </div>
    </div>
  );
}

function MockShare() {
  return (
    <div style={{ background: `linear-gradient(135deg,#0D0E13,#1a1b22)`, borderRadius: 16, padding: 20, border: `1px solid ${T.accentBorder}`, fontFamily: FB, textAlign: "center" }}>
      <div style={{ fontFamily: FH, fontSize: 26, fontWeight: 800, color: T.textPrimary, letterSpacing: "-0.04em", marginBottom: 4 }}>sledgd<span style={{ color: T.accent }}>.</span></div>
      <div style={{ fontSize: 9, color: T.textMuted, letterSpacing: "0.2em", textTransform: "uppercase", marginBottom: 16 }}>MI vs CSK · IPL 2026</div>
      <div style={{ display: "flex", justifyContent: "center", gap: 16, marginBottom: 14 }}>
        {[["BUMRAH", "9.2"], ["ROHIT", "7.8"], ["CHAHAR", "8.1"]].map(([n, s]) => (
          <div key={n} style={{ textAlign: "center" }}>
            <div style={{ width: 44, height: 44, borderRadius: "50%", background: T.elevated, border: `2px solid ${T.accent}`, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 9, fontWeight: 700, color: T.textMuted, margin: "0 auto 6px" }}>{n.slice(0, 2)}</div>
            <div style={{ fontFamily: FH, fontSize: 18, color: "#43A047" }}>{s}</div>
            <div style={{ fontSize: 8, color: T.textMuted }}>{n}</div>
          </div>
        ))}
      </div>
      <div style={{ fontSize: 9, color: T.textFaint, letterSpacing: "0.12em" }}>sledgd.com · share your ratings</div>
    </div>
  );
}

function FeatureSection({ title, sub, mock, reverse }: { title: string; sub: string; mock: React.ReactNode; reverse?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const [vis, setVis] = useState(false);
  useEffect(() => {
    const obs = new IntersectionObserver(([e]) => { if (e.isIntersecting) setVis(true); }, { threshold: 0.15 });
    if (ref.current) obs.observe(ref.current);
    return () => obs.disconnect();
  }, []);
  return (
    <div ref={ref} style={{ display: "flex", flexDirection: reverse ? "row-reverse" : "row", alignItems: "center", gap: 60, opacity: vis ? 1 : 0, transform: vis ? "none" : "translateY(40px)", transition: "opacity 0.7s ease,transform 0.7s ease", flexWrap: "wrap" }}>
      <div style={{ flex: "1 1 280px", minWidth: 0 }}>
        <div style={{ fontFamily: FH, fontSize: "clamp(36px,5vw,52px)", letterSpacing: "-0.02em", color: T.textPrimary, lineHeight: 1, marginBottom: 16, whiteSpace: "pre-line" }}>{title}</div>
        <p style={{ fontFamily: FB, fontSize: 16, color: T.textSec, lineHeight: 1.7, margin: 0 }}>{sub}</p>
      </div>
      <div style={{ flex: "1 1 280px", minWidth: 0 }}>{mock}</div>
    </div>
  );
}

function WaitlistForm() {
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState<"idle" | "loading" | "done" | "error">("idle");

  // ⚠️ PASTE YOUR GOOGLE APPS SCRIPT URL HERE after deploying
  const SHEET_URL = "https://script.google.com/macros/s/AKfycbwzFCWfT7YCpwWuYOLmRTEfcoTWnrCfmMgaHajmeOfsaK6ikAz9nadVhWCw-5Plajps/exec"
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;
    setStatus("loading");
    try {
      await fetch(SHEET_URL, {
        method: "POST",
        mode: "no-cors",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, source: "landing" }),
      });
      setStatus("done");
      setEmail("");
    } catch {
      setStatus("error");
    }
  };

  if (status === "done") return (
    <div style={{ textAlign: "center", padding: "18px 28px", background: "rgba(67,160,71,0.1)", border: "1px solid rgba(67,160,71,0.3)", borderRadius: 14, maxWidth: 420, margin: "0 auto" }}>
      <div style={{ fontSize: 28, marginBottom: 8 }}>🎉</div>
      <div style={{ fontFamily: "var(--font-display)", fontSize: 22, letterSpacing: "-0.02em", color: "#43A047", marginBottom: 4 }}>YOU'RE ON THE LIST!</div>
      <div style={{ fontFamily: "var(--font-main)", fontSize: 13, color: "rgba(197,206,211,0.6)" }}>We'll email you when Sledgd opens up.</div>
    </div>
  );

  return (
    <form onSubmit={handleSubmit} style={{ display: "flex", gap: 10, maxWidth: 440, margin: "0 auto", flexWrap: "wrap", justifyContent: "center" }}>
      <input
        type="email" required
        placeholder="Enter your email address"
        value={email}
        onChange={e => setEmail(e.target.value)}
        style={{
          flex: "1 1 220px", padding: "14px 18px",
          background: "#12131a",
          border: "1px solid rgba(255,255,255,0.1)",
          borderRadius: 10, color: "#fff",
          fontFamily: "var(--font-main)",
          fontSize: 14, outline: "none",
          transition: "border-color 0.2s",
        }}
        onFocus={e => e.target.style.borderColor = "rgba(227,111,71,0.5)"}
        onBlur={e => e.target.style.borderColor = "rgba(255,255,255,0.1)"}
      />
      <button type="submit" disabled={status === "loading"} style={{
        padding: "14px 28px", background: "#E36F47",
        border: "none", borderRadius: 10,
        color: "#fff", fontFamily: "var(--font-main)",
        fontSize: 14, fontWeight: 800, cursor: "pointer",
        whiteSpace: "nowrap", opacity: status === "loading" ? 0.7 : 1,
        boxShadow: "0 8px 32px rgba(227,111,71,0.35)",
      }}>
        {status === "loading" ? "Joining..." : "Join Waitlist →"}
      </button>
      {status === "error" && (
        <p style={{ width: "100%", textAlign: "center", fontSize: 12, color: "#ff4757", margin: "4px 0 0", fontFamily: "var(--font-main)" }}>
          Something went wrong. Try again!
        </p>
      )}
    </form>
  );
}

// Sign up is email + password first; the username is chosen on the next step,
// once the user has committed to creating an account.
function AuthModal({ onClose, mode, setMode, initialEmail = "", initialPassword = "" }: { onClose: () => void; mode: "login" | "signup"; setMode: (m: "login" | "signup") => void; initialEmail?: string; initialPassword?: string }) {
  const navigate = useNavigate();
  const prefilled = !!initialEmail.trim() && !!initialPassword.trim();
  const [step, setStep] = useState<"auth" | "username" | "pick">(mode === "signup" && prefilled && !credentialsError(initialEmail, initialPassword) ? "username" : "auth");
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState(initialEmail);
  const [password, setPassword] = useState(initialPassword);
  const [iplTeam, setIplTeam] = useState("");
  const [natTeam, setNatTeam] = useState("");
  const [focused, setFocused] = useState("");
  const [busy, setBusy] = useState(false);
  const [bgIndex, setBgIndex] = useState(0);
  const [fadeIn, setFadeIn] = useState(true);
  // Typed in the hero card but not valid for signup: say why straight away
  const [errorMsg, setErrorMsg] = useState(mode === "signup" && prefilled ? credentialsError(initialEmail, initialPassword) : "");
  const autoLoginDone = useRef(false);

  useEffect(() => {
    const t = setInterval(() => {
      setFadeIn(false);
      setTimeout(() => {
        setBgIndex(i => (i + 1) % STADIUMS.length);
        setFadeIn(false);
      }, 600);
    }, 5000);
    return () => clearInterval(t);
  }, []);



  const inp = (name: string): React.CSSProperties => ({ width: "100%", padding: "13px 16px", background: focused === name ? "rgba(255,255,255,0.07)" : T.input, border: `1px solid ${focused === name ? T.accentBorder : T.border}`, borderRadius: 10, color: T.textPrimary, fontSize: 14, fontFamily: FB, outline: "none", boxSizing: "border-box", transition: "all 0.2s" });

  const login = async () => {
    if (!email.trim() || !password.trim()) { setErrorMsg("Please fill all fields"); return; }
    setBusy(true);
    try {
      const res = await fetch(`${API}/api/auth/login`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ identifier: email.trim(), password })
      });
      const data = await res.json();
      if (data.success) {
        saveSession(data.token, data.user);
        localStorage.setItem("sledgd_onboarded", "true");
        navigate("/home");
      } else setErrorMsg(data.error === "Invalid credentials" ? "Wrong email or password" : data.error || "Login failed");
    } catch { setErrorMsg("Couldn't reach Sledgd. Try again."); }
    setBusy(false);
  };

  // Log In from the hero card: the details are already typed, so go straight in
  useEffect(() => {
    if (autoLoginDone.current) return;   // once only: every attempt counts towards the rate limit
    autoLoginDone.current = true;
    if (mode === "login" && prefilled) login();
  }, []);

  const handleAuth = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");
    if (mode === "login") { login(); return; }
    const problem = credentialsError(email, password);
    if (problem) { setErrorMsg(problem); return; }
    setStep("username");
  };

  const handleSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");
    const u = username.trim().replace(/\s+/g, "_").toLowerCase();
    if (u.length < 3) { setErrorMsg("Username needs at least 3 characters"); return; }
    if (u.length > 20) { setErrorMsg("Username can be at most 20 characters"); return; }
    if (!/^[a-z0-9_]+$/.test(u)) { setErrorMsg("Only letters, numbers and underscores"); return; }
    setBusy(true);
    try {
      const res = await fetch(`${API}/api/auth/signup`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ identifier: email.trim(), username: u, password })
      });
      const data = await res.json();
      if (data.success) {
        saveSession(data.token, data.user);
        localStorage.setItem("sledgd_onboarded", "true");
        setStep("pick");
      } else if (data.error === "Identifier already registered") {
        setStep("auth");
        setMode("login");
        setErrorMsg("That email or phone is already registered. Log in instead.");
      } else setErrorMsg(data.error || "Signup failed");
    } catch { setErrorMsg("Couldn't reach Sledgd. Try again."); }
    setBusy(false);
  };

  const handlePick = () => {
    if (iplTeam) localStorage.setItem("sledgd_ipl_team", iplTeam);
    if (natTeam) localStorage.setItem("sledgd_nat_team", natTeam);
    navigate("/home");
  };

  return (
    <>
      {/* ── Background stadium image ── */}
      <div style={{
        position: "fixed", inset: 0, zIndex: 0,
        backgroundImage: `url(${STADIUMS[bgIndex]})`,
        backgroundSize: "cover", backgroundPosition: "center",
        opacity: fadeIn ? 1 : 0,
        transition: "opacity 0.6s ease",
        filter: "brightness(0.55) saturate(1.1)",
      }} />

      <div onClick={onClose} style={{ position: "fixed", inset: 0, zIndex: 500, background: "rgba(0,0,0,0.8)", backdropFilter: "blur(8px)" }} />
      <div style={{ position: "fixed", top: "50%", left: "50%", zIndex: 501, transform: "translate(-50%,-50%)", width: "min(460px,95vw)", background: T.elevated, borderRadius: 20, border: `1px solid ${T.borderStr}`, padding: "28px 28px 32px", maxHeight: "90vh", overflowY: "auto", fontFamily: FB, animation: "modalIn 0.25s ease" }}>
        <style>{`@keyframes modalIn{from{opacity:0;transform:translate(-50%,-48%)}to{opacity:1;transform:translate(-50%,-50%)}}`}</style>

        {step === "auth" ? (
          <>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 22 }}>
              <span style={{ fontFamily: FH, fontSize: 28, letterSpacing: "-0.02em", color: T.textPrimary }}>{mode === "login" ? "WELCOME BACK" : "JOIN SLEDGD"}</span>
              <button onClick={onClose} style={{ background: "none", border: "none", color: T.textMuted, fontSize: 22, cursor: "pointer" }}>×</button>
            </div>
            <div style={{ display: "flex", background: T.card, borderRadius: 10, padding: 4, marginBottom: 20, border: `1px solid ${T.border}` }}>
              {(["signup", "login"] as const).map(m => (
                <button key={m} type="button" onClick={() => { setMode(m); setErrorMsg(""); }} style={{ flex: 1, padding: "9px", background: mode === m ? T.accent : "transparent", border: "none", borderRadius: 8, color: mode === m ? "#fff" : T.textMuted, fontFamily: FB, fontSize: 13, fontWeight: 700, cursor: "pointer", transition: "all 0.2s" }}>
                  {m === "signup" ? "Sign Up" : "Log In"}
                </button>
              ))}
            </div>
            <form onSubmit={handleAuth} style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              {errorMsg && <div style={{ color: T.live, fontSize: 13, textAlign: "center" }}>{errorMsg}</div>}
              <input placeholder="Email or Phone Number" type="text" value={email} onChange={e => setEmail(e.target.value)} onFocus={() => setFocused("e")} onBlur={() => setFocused("")} style={inp("e")} />
              <input placeholder="Password" type="password" value={password} onChange={e => setPassword(e.target.value)} onFocus={() => setFocused("p")} onBlur={() => setFocused("")} style={inp("p")} />
              <button type="submit" disabled={busy} style={{ width: "100%", padding: 15, background: T.accent, border: "none", borderRadius: 10, color: "#fff", fontFamily: FB, fontSize: 14, fontWeight: 800, cursor: busy ? "wait" : "pointer", opacity: busy ? 0.7 : 1, marginTop: 4 }}>
                {mode === "login" ? (busy ? "Logging in…" : "Log In →") : "Create Account →"}
              </button>
            </form>
            <p onClick={() => { clearSession(); localStorage.setItem("sledgd_username", "Guest"); localStorage.setItem("sledgd_onboarded", "true"); navigate("/home"); }} style={{ textAlign: "center", marginTop: 14, fontSize: 12, color: T.textMuted, cursor: "pointer", textDecoration: "underline" }}>Continue as guest</p>
          </>
        ) : step === "username" ? (
          <>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6 }}>
              <span style={{ fontFamily: FH, fontSize: 28, letterSpacing: "-0.02em", color: T.textPrimary }}>PICK A USERNAME</span>
              <button onClick={onClose} style={{ background: "none", border: "none", color: T.textMuted, fontSize: 22, cursor: "pointer" }}>×</button>
            </div>
            <div style={{ fontSize: 13, color: T.textMuted, marginBottom: 20 }}>This is how other fans will see you on Sledgd.</div>
            <form onSubmit={handleSignup} style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              {errorMsg && <div style={{ color: T.live, fontSize: 13, textAlign: "center" }}>{errorMsg}</div>}
              <input autoFocus placeholder="Username" value={username} onChange={e => setUsername(e.target.value)} onFocus={() => setFocused("u")} onBlur={() => setFocused("")} style={inp("u")} />
              <button type="submit" disabled={busy} style={{ width: "100%", padding: 15, background: T.accent, border: "none", borderRadius: 10, color: "#fff", fontFamily: FB, fontSize: 14, fontWeight: 800, cursor: busy ? "wait" : "pointer", opacity: busy ? 0.7 : 1, marginTop: 4 }}>
                {busy ? "Creating account…" : "Finish Sign Up →"}
              </button>
            </form>
            <p onClick={() => { setErrorMsg(""); setStep("auth"); }} style={{ textAlign: "center", marginTop: 14, fontSize: 12, color: T.textMuted, cursor: "pointer", textDecoration: "underline" }}>← Back</p>
          </>
        ) : (
          <>
            <div style={{ marginBottom: 20 }}>
              <div style={{ fontFamily: FH, fontSize: 28, letterSpacing: "-0.02em", color: T.textPrimary, marginBottom: 4 }}>PICK YOUR TEAMS</div>
              <div style={{ fontSize: 13, color: T.textMuted }}>We'll personalise your experience</div>
            </div>
            <div style={{ marginBottom: 18 }}>
              <div style={{ fontSize: 11, fontWeight: 700, color: T.textMuted, letterSpacing: "0.15em", textTransform: "uppercase", marginBottom: 10 }}>IPL Team</div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
                {IPL_TEAMS.map(t => (
                  <button key={t.key} onClick={() => setIplTeam(t.key)} style={{ padding: "10px 12px", borderRadius: 10, background: iplTeam === t.key ? t.color : T.card, border: `1px solid ${iplTeam === t.key ? t.color : T.border}`, color: iplTeam === t.key ? t.text : T.textMuted, fontFamily: FB, fontSize: 12, fontWeight: 700, cursor: "pointer", transition: "all 0.15s", textAlign: "left" }}>
                    <span style={{ fontFamily: FH, fontSize: 16, display: "block", letterSpacing: "-0.02em" }}>{t.short}</span>
                    <span style={{ fontSize: 10, opacity: 0.8 }}>{t.name.split(" ").slice(-2).join(" ")}</span>
                  </button>
                ))}
              </div>
            </div>
            <div style={{ marginBottom: 20 }}>
              <div style={{ fontSize: 11, fontWeight: 700, color: T.textMuted, letterSpacing: "0.15em", textTransform: "uppercase", marginBottom: 10 }}>National Team</div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
                {NAT_TEAMS.map(t => (
                  <button key={t.key} onClick={() => setNatTeam(t.key)} style={{ padding: "10px 14px", borderRadius: 10, display: "flex", alignItems: "center", gap: 8, background: natTeam === t.key ? "rgba(255,255,255,0.1)" : T.card, border: `1px solid ${natTeam === t.key ? T.borderStr : T.border}`, color: natTeam === t.key ? T.textPrimary : T.textMuted, fontFamily: FB, fontSize: 12, fontWeight: 600, cursor: "pointer", transition: "all 0.15s" }}>
                    <span style={{ fontSize: 18 }}>{t.flag}</span><span>{t.name}</span>
                  </button>
                ))}
              </div>
            </div>
            <button onClick={handlePick} style={{ width: "100%", padding: 15, background: T.accent, border: "none", borderRadius: 10, color: "#fff", fontFamily: FB, fontSize: 14, fontWeight: 800, cursor: "pointer" }}>Let's Go →</button>
            <p onClick={handlePick} style={{ textAlign: "center", marginTop: 12, fontSize: 12, color: T.textMuted, cursor: "pointer", textDecoration: "underline" }}>Skip for now</p>
          </>
        )}
      </div>
    </>
  );
}

export default function Landing() {
  // Checked once on arrival: signing up here saves the session before the team step
  const [alreadyLoggedIn] = useState(isLoggedIn);
  const [showAuth, setShowAuth] = useState(false);
  const [authMode, setAuthMode] = useState<"login" | "signup">("signup");
  const [heroEmail, setHeroEmail] = useState("");
  const [heroPassword, setHeroPassword] = useState("");
  const [bgIndex, setBgIndex] = useState(0);
  const [bgFade, setBgFade] = useState(true);
  const STADIUMS = ["/stadium1.jpg", "/stadium2.jpg", "/stadium3.jpg"];

  useEffect(() => {
    const t = setInterval(() => {
      setBgFade(false);
      setTimeout(() => { setBgIndex(i => (i + 1) % 3); setBgFade(true); }, 600);
    }, 6000);
    return () => clearInterval(t);
  }, []);

  // Buttons elsewhere on the page open a blank form; only the hero card hands over what was typed
  const openAuth = (m: "login" | "signup") => { setHeroEmail(""); setHeroPassword(""); setAuthMode(m); setShowAuth(true); };
  const submitHeroCard = (e: React.FormEvent) => { e.preventDefault(); setShowAuth(true); };

  if (alreadyLoggedIn) return <Navigate to="/home" replace />;

  return (
    <div style={{ minHeight: "100vh", background: T.base, color: T.textPrimary, fontFamily: FB }}>
      <style>{`
        *,*::before,*::after{box-sizing:border-box;margin:0;}
        ::placeholder{color:rgba(197,206,211,0.3);}
        ::-webkit-scrollbar{width:4px;}
        ::-webkit-scrollbar-thumb{background:rgba(255,255,255,0.08);border-radius:4px;}
        @keyframes fadeUp{from{opacity:0;transform:translateY(32px)}to{opacity:1;transform:translateY(0)}}
        @keyframes pulse{0%,100%{opacity:1}50%{opacity:0.4}}
      `}</style>

      {/* NAVBAR */}
      <nav style={{ position: "fixed", top: 0, left: 0, right: 0, zIndex: 200, height: 56, display: "flex", alignItems: "center", justifyContent: "space-between", padding: "0 clamp(14px, 4vw, 32px)", background: "rgba(13,14,19,0.9)", backdropFilter: "blur(20px)", borderBottom: `1px solid ${T.border}` }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <span style={{ fontFamily: FH, fontSize: 26, fontWeight: 800, letterSpacing: "-0.04em", color: T.textPrimary }}>sledgd<span style={{ color: T.accent }}>.</span></span>
          <span style={{ fontSize: 8, fontWeight: 700, letterSpacing: "0.18em", background: T.accent, color: "#fff", padding: "2px 7px", borderRadius: 4, fontFamily: FH }}>BETA</span>
        </div>
        <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
          <button onClick={() => openAuth("login")} style={{ whiteSpace: "nowrap", padding: "8px clamp(12px, 3vw, 20px)", background: "transparent", border: `1px solid ${T.borderStr}`, borderRadius: 8, color: T.textSec, fontFamily: FB, fontSize: 13, fontWeight: 600, cursor: "pointer" }}>Log In</button>
          <button onClick={() => openAuth("signup")} style={{ whiteSpace: "nowrap", padding: "8px clamp(12px, 3vw, 20px)", background: T.accent, border: "none", borderRadius: 8, color: "#fff", fontFamily: FB, fontSize: 13, fontWeight: 700, cursor: "pointer" }}>Sign Up</button>
        </div>
      </nav>

      {/* HERO */}
      <section style={{ position: "relative", minHeight: "100vh", display: "flex", alignItems: "center", overflow: "hidden" }}>
        <div style={{ position: "absolute", inset: 0, backgroundImage: `url(${STADIUMS[bgIndex]})`, backgroundSize: "cover", backgroundPosition: "center", opacity: bgFade ? 1 : 0.7, transition: "opacity 0.8s ease", filter: "saturate(1.15) brightness(0.75)" }} />
        <div style={{ position: "absolute", inset: 0, background: `linear-gradient(to right, rgba(13,14,19,0.92) 40%, rgba(13,14,19,0.25) 100%)` }} />
        <div style={{ position: "absolute", inset: 0, background: `linear-gradient(to top, ${T.base} 0%, transparent 35%)` }} />

        <div style={{ position: "relative", zIndex: 10, width: "100%", maxWidth: 1200, margin: "0 auto", padding: "100px 32px 80px", display: "flex", alignItems: "center", gap: 60, flexWrap: "wrap" }}>

          {/* LEFT */}
          <div style={{ flex: "1 1 400px", animation: "fadeUp 0.7s ease both" }}>
            <h1 style={{ fontFamily: FH, fontSize: "clamp(58px,9vw,96px)", letterSpacing: "-0.02em", lineHeight: 0.95, marginBottom: 20 }}>
              <span style={{ color: T.textPrimary }}>RATE</span><br />
              <span style={{ color: T.accent }}>MATCHES.</span><br />
              <span style={{ color: T.textPrimary }}>SHARE</span><br />
              <span style={{ color: T.textSec }}>OPINIONS.</span><br />
              <span style={{ color: T.textFaint, fontSize: "0.62em" }}>COLLECT MEMORIES.</span>
            </h1>

            <p style={{ fontFamily: FB, fontSize: 16, color: T.textSec, lineHeight: 1.7, marginBottom: 32, maxWidth: 420 }}>
              The cricket fan's platform. Rate every player, every match. See what fans think. Build your cricket identity.
            </p>

            <div style={{ display: "flex", gap: 12, flexWrap: "wrap", marginBottom: 36 }}>
              <button onClick={() => openAuth("signup")} style={{ padding: "14px 32px", background: T.accent, border: "none", borderRadius: 10, color: "#fff", fontFamily: FB, fontSize: 15, fontWeight: 800, cursor: "pointer", boxShadow: `0 8px 32px rgba(227,111,71,0.35)` }}>Explore Now →</button>
              <button onClick={() => openAuth("login")} style={{ padding: "14px 32px", background: "transparent", border: `1px solid ${T.borderStr}`, borderRadius: 10, color: T.textSec, fontFamily: FB, fontSize: 15, fontWeight: 700, cursor: "pointer" }}>Log In</button>
            </div>

            <div style={{ display: "flex", gap: 32 }}>
              {[["10", "IPL Teams"], ["IPL", "2026"], ["Est.", "2026"]].map(([n, l]) => (
                <div key={l + n}>
                  <div style={{ fontFamily: FH, fontSize: 28, letterSpacing: "-0.02em", color: T.accent }}>{n}</div>
                  <div style={{ fontSize: 11, color: T.textMuted, fontWeight: 600, letterSpacing: "0.1em", textTransform: "uppercase" }}>{l}</div>
                </div>
              ))}
            </div>
          </div>

          {/* RIGHT — auth card */}
          <div style={{ flex: "0 1 380px", animation: "fadeUp 0.7s 0.15s ease both" }}>
            <div style={{ background: T.elevated, borderRadius: 20, border: `1px solid ${T.borderStr}`, padding: "28px 28px 30px" }}>
              <div style={{ textAlign: "center", marginBottom: 20 }}>
                <div style={{ fontFamily: FH, fontSize: 34, fontWeight: 800, letterSpacing: "-0.04em", color: T.textPrimary }}>sledgd<span style={{ color: T.accent }}>.</span></div>
                <div style={{ fontFamily: FB, fontSize: 11, color: T.textMuted, letterSpacing: "0.18em", textTransform: "uppercase" }}>Est. 2026 · Cricket Community</div>
              </div>
              <div style={{ display: "flex", background: T.card, borderRadius: 10, padding: 4, marginBottom: 20, border: `1px solid ${T.border}` }}>
                {(["signup", "login"] as const).map(m => (
                  <button key={m} onClick={() => setAuthMode(m)} style={{ flex: 1, padding: "9px", background: authMode === m ? T.accent : "transparent", border: "none", borderRadius: 8, color: authMode === m ? "#fff" : T.textMuted, fontFamily: FB, fontSize: 13, fontWeight: 700, cursor: "pointer", transition: "all 0.2s" }}>
                    {m === "signup" ? "Sign Up" : "Log In"}
                  </button>
                ))}
              </div>
              <form onSubmit={submitHeroCard} style={{ display: "flex", flexDirection: "column", gap: 11 }}>
                <input placeholder="Email or Phone Number" type="text" value={heroEmail} onChange={e => setHeroEmail(e.target.value)} style={{ width: "100%", padding: "13px 16px", background: T.input, border: `1px solid ${T.border}`, borderRadius: 10, color: T.textPrimary, fontSize: 14, fontFamily: FB, outline: "none" }} />
                <input placeholder="Password" type="password" value={heroPassword} onChange={e => setHeroPassword(e.target.value)} style={{ width: "100%", padding: "13px 16px", background: T.input, border: `1px solid ${T.border}`, borderRadius: 10, color: T.textPrimary, fontSize: 14, fontFamily: FB, outline: "none" }} />
                <button type="submit" style={{ width: "100%", padding: 14, background: T.accent, border: "none", borderRadius: 10, color: "#fff", fontFamily: FB, fontSize: 14, fontWeight: 800, cursor: "pointer", marginTop: 2 }}>
                  {authMode === "signup" ? "Create Account →" : "Log In →"}
                </button>
              </form>
              <p style={{ textAlign: "center", marginTop: 14, fontSize: 12, color: T.textMuted, fontFamily: FB }}>
                {authMode === "signup" ? "Already have an account? " : "New here? "}
                <span onClick={() => setAuthMode(authMode === "signup" ? "login" : "signup")} style={{ color: T.accent, cursor: "pointer", fontWeight: 700 }}>{authMode === "signup" ? "Log In" : "Sign Up"}</span>
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* HOW IT WORKS */}
      <section style={{ maxWidth: 1100, margin: "0 auto", padding: "100px 32px" }}>
        <div style={{ textAlign: "center", marginBottom: 80 }}>
          <div style={{ fontFamily: FH, fontSize: "clamp(40px,6vw,64px)", letterSpacing: "-0.02em", marginBottom: 12 }}>HOW IT WORKS</div>
          <p style={{ fontFamily: FB, fontSize: 16, color: T.textSec, maxWidth: 480, margin: "0 auto" }}>Everything a cricket fan needs — in one place.</p>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 100 }}>
          <FeatureSection title={"RATE MATCHES\nLIVE"} sub="Watch the game and rate it in real time. Every IPL match, every over. Your opinion matters." mock={<MockMatch />} />
          <FeatureSection title={"RATE EVERY\nPLAYER"} sub="Score each player after the match. Batters, bowlers, all-rounders — give them what they deserve." mock={<MockPlayerRate />} reverse />
          <FeatureSection title={"SHARE YOUR\nOPINIONS"} sub="Write reviews, react to others, like and dislike. The ultimate cricket fan community." mock={<MockReview />} />
          <FeatureSection title={"SHARE YOUR\nRATINGS"} sub="Generate a beautiful rating card after every match. Show the world your cricket take." mock={<MockShare />} reverse />
        </div>
      </section>

      {/* JOIN */}
      <section style={{ background: T.card, borderTop: `1px solid ${T.border}`, borderBottom: `1px solid ${T.border}` }}>
        <div style={{ maxWidth: 700, margin: "0 auto", padding: "100px 32px", textAlign: "center" }}>
          <div style={{ fontFamily: FH, fontSize: "clamp(40px,7vw,68px)", letterSpacing: "-0.02em", lineHeight: 1.05, marginBottom: 16 }}>
            <span style={{ color: T.textPrimary }}>JOIN THE </span><span style={{ color: T.accent }}>SLEDGD</span><br />
            <span style={{ color: T.textPrimary }}>COMMUNITY</span>
          </div>
          <p style={{ fontFamily: FB, fontSize: 16, color: T.textSec, lineHeight: 1.7, marginBottom: 36, maxWidth: 440, margin: "0 auto 36px" }}>Be part of the first cricket fan rating platform. Free forever.</p>
          <WaitlistForm />
          <p style={{ fontFamily: FB, fontSize: 12, color: T.textFaint, marginTop: 20 }}>No spam. No credit card. Just cricket. 🏏</p>
        </div>
      </section>

      {/* FOOTER */}
      <footer style={{ padding: "28px 32px", textAlign: "center", borderTop: `1px solid ${T.border}` }}>
        <div style={{ fontFamily: FH, fontSize: 22, fontWeight: 800, letterSpacing: "-0.04em", color: T.textPrimary, marginBottom: 6 }}>sledgd<span style={{ color: T.accent }}>.</span></div>
        <p style={{ fontFamily: FB, fontSize: 12, color: T.textFaint }}>© 2026 Sledgd · Built for cricket fans</p>
        <p style={{ fontFamily: FB, fontSize: 12, marginTop: 10, display: "flex", gap: 18, justifyContent: "center", flexWrap: "wrap" }}>
          <a href="/insights" style={{ color: T.accent, textDecoration: "none", fontWeight: 700 }}>Fan Pulse · for teams &amp; broadcasters</a>
          <a href="/privacy" style={{ color: T.textMuted, textDecoration: "none" }}>Privacy</a>
          <a href="/terms" style={{ color: T.textMuted, textDecoration: "none" }}>Terms</a>
        </p>
      </footer>

      {showAuth && <AuthModal onClose={() => setShowAuth(false)} mode={authMode} setMode={setAuthMode} initialEmail={heroEmail} initialPassword={heroPassword} />}
    </div>
  );
}
