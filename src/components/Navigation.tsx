import { useNavigate } from "react-router-dom";

export function BottomNav({ active }: { active: string }) {
  const navigate = useNavigate();
  const items = [
    { id: "home", icon: <HomeIcon />, label: "Matches", path: "/home" },
    { id: "feed", icon: <FeedIcon />, label: "Feed", path: "/feed" },
    { id: "unbeaten", icon: <UnbeatenIcon />, label: "14-0", path: "/unbeaten" },
    { id: "rankings", icon: <RankingsIcon />, label: "Ranks", path: "/rankings" },
    { id: "profile", icon: <ProfileIcon />, label: "Profile", path: "/profile" },
  ];

  return (
    <div style={{
      position: "fixed", bottom: 18, left: "50%", transform: "translateX(-50%)",
      width: "calc(100% - 32px)", maxWidth: 420,
      background: "rgba(255,255,255,0.07)", backdropFilter: "blur(22px)", WebkitBackdropFilter: "blur(22px)",
      border: "1px solid rgba(255,255,255,0.12)", borderRadius: 26,
      display: "flex", justifyContent: "space-around", padding: "7px",
      boxShadow: "0 18px 44px rgba(0,0,0,0.5)", zIndex: 1000,
    }}>
      {items.map(item => {
        const on = active === item.id;
        return (
          <button
            key={item.id}
            onClick={() => navigate(item.path)}
            style={{
              flex: 1, padding: "9px 0 7px", border: "none", cursor: "pointer",
              display: "flex", flexDirection: "column", alignItems: "center", gap: 4,
              borderRadius: 20,
              background: on ? "var(--accent-dim)" : "none",
              color: on ? "var(--accent)" : "rgba(255,255,255,0.45)",
              transition: "all 0.2s cubic-bezier(0.4, 0, 0.2, 1)",
            }}
          >
            <div style={{ filter: on ? "drop-shadow(0 0 8px var(--accent))" : "none" }}>{item.icon}</div>
            <span style={{
              fontFamily: "var(--font-main)", fontSize: 10, fontWeight: on ? 800 : 600,
              letterSpacing: "0.04em",
            }}>{item.label}</span>
          </button>
        );
      })}
    </div>
  );
}

// Minimalist Icons
const HomeIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round">
    <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/>
  </svg>
);

const FeedIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round">
    <path d="M4 11a9 9 0 0 1 9 9"/><path d="M4 4a16 16 0 0 1 16 16"/><circle cx="5" cy="19" r="1"/>
  </svg>
);

const UnbeatenIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round">
    <path d="M13 2L4 14h7l-1 8 9-12h-7l1-8z"/>
  </svg>
);

const RankingsIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round">
    <path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6M18 9h1.5a2.5 2.5 0 0 0 0-5H18M4 22h16M10 14.66V17M14 14.66V17M18 22V5.67A2.68 2.68 0 0 0 15.33 3H8.67A2.68 2.68 0 0 0 6 5.67V22"/>
  </svg>
);

const ProfileIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round">
    <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>
  </svg>
);
