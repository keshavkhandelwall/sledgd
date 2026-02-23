import { useState } from "react";
import { useNavigate } from "react-router-dom";

// Floating cricket SVG objects
function CricketObjects() {
  const objs = [
    // Bat - top left
    { top: "8%", left: "5%", rotate: "-15deg", anim: "floatA", delay: "0s",
      svg: <svg width="50" height="160" viewBox="0 0 50 160" fill="none"><rect x="18" y="0" width="14" height="65" rx="4" stroke="#E36F47" strokeWidth="1.2" strokeOpacity="0.3"/><rect x="6" y="60" width="38" height="100" rx="8" stroke="#E36F47" strokeWidth="1.2" strokeOpacity="0.3"/></svg>
    },
    // Ball - top right
    { top: "12%", right: "6%", rotate: "0deg", anim: "floatB", delay: "1s",
      svg: <svg width="80" height="80" viewBox="0 0 80 80" fill="none"><circle cx="40" cy="40" r="34" stroke="#E36F47" strokeWidth="1.2" strokeOpacity="0.28"/><path d="M40 6 Q54 22 54 40 Q54 58 40 74" stroke="#E36F47" strokeWidth="0.8" strokeOpacity="0.18"/><path d="M40 6 Q26 22 26 40 Q26 58 40 74" stroke="#E36F47" strokeWidth="0.8" strokeOpacity="0.18"/><path d="M12 26 Q26 30 40 30 Q54 30 68 26" stroke="#E36F47" strokeWidth="0.7" strokeOpacity="0.15"/><path d="M10 52 Q26 48 40 48 Q54 48 70 52" stroke="#E36F47" strokeWidth="0.7" strokeOpacity="0.15"/></svg>
    },
    // Stumps - bottom left
    { bottom: "10%", left: "7%", rotate: "0deg", anim: "floatC", delay: "2s",
      svg: <svg width="70" height="120" viewBox="0 0 70 120" fill="none"><rect x="8" y="18" width="6" height="102" rx="3" stroke="#E36F47" strokeWidth="1.2" strokeOpacity="0.3"/><rect x="32" y="18" width="6" height="102" rx="3" stroke="#E36F47" strokeWidth="1.2" strokeOpacity="0.3"/><rect x="56" y="18" width="6" height="102" rx="3" stroke="#E36F47" strokeWidth="1.2" strokeOpacity="0.3"/><rect x="6" y="10" width="20" height="10" rx="5" stroke="#E36F47" strokeWidth="1" strokeOpacity="0.3"/><rect x="44" y="10" width="20" height="10" rx="5" stroke="#E36F47" strokeWidth="1" strokeOpacity="0.3"/></svg>
    },
    // Helmet - bottom right
    { bottom: "14%", right: "5%", rotate: "8deg", anim: "floatA", delay: "0.5s",
      svg: <svg width="100" height="80" viewBox="0 0 100 80" fill="none"><path d="M10 58 Q10 10 50 10 Q90 10 90 58" stroke="#E36F47" strokeWidth="1.2" strokeOpacity="0.28"/><line x1="5" y1="60" x2="95" y2="60" stroke="#E36F47" strokeWidth="1" strokeOpacity="0.25"/><path d="M5 60 L5 70 Q5 74 9 74 L32 74" stroke="#E36F47" strokeWidth="1" strokeOpacity="0.22"/><line x1="8" y1="50" x2="38" y2="66" stroke="#E36F47" strokeWidth="0.7" strokeOpacity="0.18"/><line x1="14" y1="42" x2="44" y2="62" stroke="#E36F47" strokeWidth="0.7" strokeOpacity="0.18"/><line x1="8" y1="50" x2="8" y2="68" stroke="#E36F47" strokeWidth="0.7" strokeOpacity="0.14"/><line x1="20" y1="46" x2="20" y2="68" stroke="#E36F47" strokeWidth="0.7" strokeOpacity="0.14"/><line x1="32" y1="44" x2="32" y2="68" stroke="#E36F47" strokeWidth="0.7" strokeOpacity="0.14"/></svg>
    },
    // Glove - mid left
    { top: "48%", left: "2%", rotate: "15deg", anim: "floatB", delay: "1.5s",
      svg: <svg width="65" height="105" viewBox="0 0 65 105" fill="none"><path d="M18 95 Q13 75 13 55 Q13 28 28 18 Q43 8 52 22 Q62 36 57 55 Q52 75 47 95 Z" stroke="#E36F47" strokeWidth="1.2" strokeOpacity="0.26"/><path d="M28 18 Q30 4 38 4 Q46 4 48 18" stroke="#E36F47" strokeWidth="1" strokeOpacity="0.22"/></svg>
    },
  ];

  return (
    <>
      <style>{`
        @keyframes floatA { 0%,100%{transform:translateY(0) rotate(var(--r))} 50%{transform:translateY(-18px) rotate(var(--r))} }
        @keyframes floatB { 0%,100%{transform:translateY(0) rotate(var(--r))} 50%{transform:translateY(-22px) rotate(var(--r))} }
        @keyframes floatC { 0%,100%{transform:translateY(0) rotate(var(--r))} 50%{transform:translateY(14px) rotate(var(--r))} }
      `}</style>
      {objs.map((o, i) => (
        <div key={i} style={{
          position: "absolute",
          top: o.top, bottom: (o as any).bottom,
          left: (o as any).left, right: (o as any).right,
          // @ts-ignore
          "--r": o.rotate,
          animation: `${o.anim} ${8 + i}s ease-in-out infinite`,
          animationDelay: o.delay,
          pointerEvents: "none",
          opacity: 1,
        } as any}>
          {o.svg}
        </div>
      ))}
    </>
  );
}

export default function Landing() {
  const navigate = useNavigate();
  const [authMode, setAuthMode] = useState<"signup" | "login">("signup");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [username, setUsername] = useState("");
  const [focusedInput, setFocusedInput] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    navigate("/home");
  };

  const inputStyle = (name: string): React.CSSProperties => ({
    width: "100%",
    padding: "13px 16px",
    background: "rgba(255,255,255,0.04)",
    border: `1px solid ${focusedInput === name ? "rgba(227,111,71,0.5)" : "rgba(255,255,255,0.08)"}`,
    borderRadius: "12px",
    color: "#fff",
    fontSize: "14px",
    outline: "none",
    boxSizing: "border-box",
    fontFamily: "'DM Sans', sans-serif",
    boxShadow: focusedInput === name ? "0 0 0 3px rgba(227,111,71,0.08)" : "none",
    transition: "all 0.2s"
  });

  return (
    <div style={{
      minHeight: "100vh",
      background: "#0B0B0C",
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      position: "relative",
      overflow: "hidden",
      fontFamily: "'DM Sans', sans-serif",
      color: "#fff"
    }}>
      {/* Fonts */}
      <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Bebas+Neue&family=DM+Sans:wght@300;400;700;800&display=swap" />

      {/* Radial ambient glow */}
      <div style={{
        position: "absolute", width: "700px", height: "700px",
        borderRadius: "50%",
        background: "radial-gradient(circle, rgba(227,111,71,0.05) 0%, transparent 70%)",
        top: "50%", left: "50%", transform: "translate(-50%,-50%)",
        pointerEvents: "none"
      }} />

      {/* Cricket object silhouettes */}
      <CricketObjects />

      {/* Main content */}
      <div style={{
        position: "relative", zIndex: 10,
        display: "flex", flexDirection: "column", alignItems: "center",
        gap: "36px", width: "100%", maxWidth: "440px",
        padding: "40px 24px"
      }}>
        {/* Brand */}
        <div style={{ textAlign: "center" }}>
          <div style={{ fontSize: "9px", fontWeight: 700, letterSpacing: "0.5em", color: "rgba(227,111,71,0.65)", textTransform: "uppercase", marginBottom: "6px" }}>
            EST. 2026 · CRICKET COMMUNITY
          </div>

          <h1 style={{
            fontFamily: "'Bebas Neue', sans-serif",
            fontSize: "clamp(88px, 20vw, 120px)",
            margin: "0",
            lineHeight: "0.9",
            letterSpacing: "0.04em",
            color: "#fff",
            textShadow: "0 0 80px rgba(227,111,71,0.18)"
          }}>SLEDGD</h1>

          <div style={{ display: "flex", justifyContent: "center", gap: "6px", marginTop: "14px", marginBottom: "14px" }}>
            {["Rate.", "Debate.", "Obsess."].map((w, i) => (
              <span key={i} style={{ fontSize: "12px", fontWeight: 700, color: "#E36F47", letterSpacing: "0.12em", textTransform: "uppercase" }}>
                {w}{i < 2 && <span style={{ color: "rgba(255,255,255,0.15)", marginLeft: "6px" }}>·</span>}
              </span>
            ))}
          </div>

          <p style={{ fontSize: "13px", color: "rgba(255,255,255,0.32)", lineHeight: "1.7", margin: "0 0 20px" }}>
            The community where cricket fans drop honest ratings,<br />
            brutal takes, and opinions that deserve to be heard.
          </p>

          <div style={{ display: "flex", flexWrap: "wrap", gap: "8px", justifyContent: "center" }}>
            {["🏏 Rate Players", "📊 Log Matches", "🔥 Start Debates", "📤 Share Stories"].map(p => (
              <span key={p} style={{
                fontSize: "10px", fontWeight: 700, letterSpacing: "0.05em",
                padding: "5px 13px",
                background: "rgba(255,255,255,0.04)",
                border: "1px solid rgba(255,255,255,0.07)",
                borderRadius: "100px",
                color: "rgba(255,255,255,0.45)",
                textTransform: "uppercase"
              }}>{p}</span>
            ))}
          </div>
        </div>

        {/* Auth box */}
        <div style={{
          width: "100%",
          background: "#111112",
          border: "1px solid rgba(255,255,255,0.07)",
          borderRadius: "28px",
          padding: "28px",
          boxShadow: "0 -1px 0 rgba(227,111,71,0.15) inset, 0 40px 80px rgba(0,0,0,0.5)"
        }}>
          {/* Tabs */}
          <div style={{
            display: "flex", background: "rgba(255,255,255,0.04)",
            borderRadius: "12px", padding: "4px", marginBottom: "24px"
          }}>
            {(["signup", "login"] as const).map(mode => (
              <button key={mode} onClick={() => setAuthMode(mode)} style={{
                flex: 1, padding: "10px",
                background: authMode === mode ? "#E36F47" : "transparent",
                border: "none", borderRadius: "10px",
                color: authMode === mode ? "#fff" : "rgba(255,255,255,0.3)",
                fontFamily: "'DM Sans', sans-serif",
                fontSize: "11px", fontWeight: 800,
                letterSpacing: "0.1em", textTransform: "uppercase",
                cursor: "pointer",
                boxShadow: authMode === mode ? "0 4px 18px rgba(227,111,71,0.35)" : "none",
                transition: "all 0.2s"
              }}>
                {mode === "signup" ? "Sign Up" : "Sign In"}
              </button>
            ))}
          </div>

          {/* Form */}
          <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
            {authMode === "signup" && (
              <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                <label style={{ fontSize: "9px", fontWeight: 800, letterSpacing: "0.18em", textTransform: "uppercase", color: "rgba(255,255,255,0.28)" }}>Username</label>
                <input
                  type="text" placeholder="@yourhandle" value={username}
                  onChange={e => setUsername(e.target.value)}
                  onFocus={() => setFocusedInput("username")}
                  onBlur={() => setFocusedInput(null)}
                  style={inputStyle("username")}
                />
              </div>
            )}
            <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
              <label style={{ fontSize: "9px", fontWeight: 800, letterSpacing: "0.18em", textTransform: "uppercase", color: "rgba(255,255,255,0.28)" }}>Email</label>
              <input
                type="email" placeholder="you@example.com" value={email}
                onChange={e => setEmail(e.target.value)}
                onFocus={() => setFocusedInput("email")}
                onBlur={() => setFocusedInput(null)}
                style={inputStyle("email")}
              />
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
              <label style={{ fontSize: "9px", fontWeight: 800, letterSpacing: "0.18em", textTransform: "uppercase", color: "rgba(255,255,255,0.28)" }}>Password</label>
              <input
                type="password" placeholder="••••••••" value={password}
                onChange={e => setPassword(e.target.value)}
                onFocus={() => setFocusedInput("password")}
                onBlur={() => setFocusedInput(null)}
                style={inputStyle("password")}
              />
            </div>

            <button type="submit" style={{
              marginTop: "6px", width: "100%", padding: "15px",
              background: "#E36F47", border: "none", borderRadius: "14px",
              color: "#fff", fontFamily: "'DM Sans', sans-serif",
              fontSize: "12px", fontWeight: 800, letterSpacing: "0.12em",
              textTransform: "uppercase", cursor: "pointer",
              boxShadow: "0 8px 28px rgba(227,111,71,0.4)"
            }}>
              {authMode === "signup" ? "Create Account →" : "Enter Sledgd →"}
            </button>

            <button type="button" onClick={() => navigate("/home")} style={{
              width: "100%", padding: "10px", background: "transparent",
              border: "none", color: "rgba(255,255,255,0.22)",
              fontFamily: "'DM Sans', sans-serif",
              fontSize: "10px", fontWeight: 700, letterSpacing: "0.12em",
              textTransform: "uppercase", cursor: "pointer"
            }}>
              Continue as Guest
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
