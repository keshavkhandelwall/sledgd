import { useNavigate } from "react-router-dom";

export default function NotFound() {
  const navigate = useNavigate();
  return (
    <div style={{ minHeight: "100vh", background: "var(--page-bg)", color: "var(--text-primary)", fontFamily: "var(--font-main)", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 12, padding: 24, textAlign: "center" }}>
      <h1 style={{ fontFamily: "var(--font-display)", fontSize: 28, fontWeight: 800, letterSpacing: "-0.02em", margin: 0 }}>Page not found</h1>
      <p style={{ fontSize: 14, color: "var(--text-secondary)", margin: 0 }}>This link is wrong or the page has moved.</p>
      <button onClick={() => navigate("/home")} style={{ marginTop: 8, padding: "12px 24px", background: "var(--accent)", border: "none", borderRadius: 100, color: "var(--on-accent)", fontFamily: "var(--font-main)", fontSize: 13, fontWeight: 700, cursor: "pointer" }}>Go to matches</button>
    </div>
  );
}
