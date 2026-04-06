import { useNavigate } from "react-router-dom";

export function BottomNav({ active }: { active: string }) {
  const navigate = useNavigate();
  const items = [
    { id: "home", icon: <HomeIcon />, label: "Matches", path: "/home" },
    { id: "feed", icon: <FeedIcon />, label: "Feed", path: "/feed" },
    { id: "rankings", icon: <RankingsIcon />, label: "Rankings", path: "/rankings" },
    { id: "profile", icon: <ProfileIcon />, label: "Profile", path: "/profile" },
  ];

  return (
    <div style={{ 
      position: "fixed", bottom: 20, left: "50%", transform: "translateX(-50%)", 
      width: "calc(100% - 40px)", maxWidth: 400, 
      background: "rgba(20, 20, 22, 0.8)", backdropFilter: "blur(20px)", 
      border: "1px solid rgba(255,255,255,0.08)", borderRadius: 24, 
      display: "flex", justifyContent: "space-around", padding: "8px",
      boxShadow: "0 12px 40px rgba(0,0,0,0.5)", zIndex: 1000
    }}>
      {items.map(item => (
        <button 
          key={item.id} 
          onClick={() => navigate(item.path)} 
          style={{
            flex: 1, padding: "10px 0", background: "none", border: "none", cursor: "pointer",
            display: "flex", flexDirection: "column", alignItems: "center", gap: 4,
            color: active === item.id ? "var(--accent)" : "rgba(255,255,255,0.4)",
            transition: "all 0.2s cubic-bezier(0.4, 0, 0.2, 1)",
            transform: active === item.id ? "scale(1.1)" : "scale(1)",
          }}
        >
          <div style={{ opacity: active === item.id ? 1 : 0.6 }}>{item.icon}</div>
          <span style={{ 
            fontSize: 9, fontWeight: 900, letterSpacing: "0.08em", 
            textTransform: "uppercase", opacity: active === item.id ? 1 : 0.5 
          }}>{item.label}</span>
          
          {/* Active Indicator Dot */}
          {active === item.id && (
            <div style={{ width: 4, height: 4, borderRadius: "50%", background: "var(--accent)", marginTop: 2, boxShadow: "var(--shadow-accent)" }} />
          )}
        </button>
      ))}
    </div>
  );
}

// Minimalist Icons
const HomeIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
    <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/>
  </svg>
);

const FeedIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
    <path d="M4 11a9 9 0 0 1 9 9"/><path d="M4 4a16 16 0 0 1 16 16"/><circle cx="5" cy="19" r="1"/>
  </svg>
);

const RankingsIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
    <path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6M18 9h1.5a2.5 2.5 0 0 0 0-5H18M4 22h16M10 14.66V17M14 14.66V17M18 22V5.67A2.68 2.68 0 0 0 15.33 3H8.67A2.68 2.68 0 0 0 6 5.67V22"/>
  </svg>
);

const ProfileIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
    <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>
  </svg>
);
