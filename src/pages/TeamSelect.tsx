import { useState } from "react";
import { useParams, useNavigate, useLocation } from "react-router-dom";

const FLAG_MAP: Record<string, string> = {
  IND: "🇮🇳", PAK: "🇵🇰", AUS: "🇦🇺", ENG: "🏴󠁧󠁢󠁥󠁮󠁧󠁿",
  NZ:  "🇳🇿", SA:  "🇿🇦", SL:  "🇱🇰", WI:  "🏏",
  BAN: "🇧🇩", AFG: "🇦🇫", IRE: "🇮🇪", ZIM: "🇿🇼",
  SCO: "🏴󠁧󠁢󠁳󠁣󠁴󠁿", NED: "🇳🇱", NEP: "🇳🇵", USA: "🇺🇸",
};

// Map team code to squad key used in PlayerRate.tsx
const SQUAD_KEY: Record<string, string> = {
  IND: "ind", PAK: "pak", AUS: "aus", ENG: "eng",
  NZ:  "nz",  SA:  "sa",  SL:  "sl",  WI:  "wi",
  BAN: "ban", AFG: "afg", IRE: "ire", ZIM: "zim",
  SCO: "sco", NED: "ned", NEP: "nep", USA: "usa",
};

// Minimal logo badge (black & white)
function TeamLogoBadge({ code, size = 64 }: { code: string; size?: number }) {
  const initials = code.substring(0, 3).toUpperCase();
  const [logoSrc, setLogoSrc] = useState<string | null>(null);

  if (logoSrc === null) {
    const map: Record<string, string> = {
      IND: "https://p.espncdn.com/i/teamlogos/cricket/500/6.png",
      PAK: "https://p.espncdn.com/i/teamlogos/cricket/500/7.png",
      AUS: "https://p.espncdn.com/i/teamlogos/cricket/500/2.png",
      ENG: "https://p.espncdn.com/i/teamlogos/cricket/500/1.png",
      SA:  "https://p.espncdn.com/i/teamlogos/cricket/500/8.png",
      NZ:  "https://p.espncdn.com/i/teamlogos/cricket/500/5.png",
      SL:  "https://p.espncdn.com/i/teamlogos/cricket/500/9.png",
      WI:  "https://p.espncdn.com/i/teamlogos/cricket/500/4.png",
      BAN: "https://p.espncdn.com/i/teamlogos/cricket/500/25.png",
      AFG: "https://p.espncdn.com/i/teamlogos/cricket/500/40.png",
      IRE: "https://p.espncdn.com/i/teamlogos/cricket/500/29.png",
      ZIM: "https://p.espncdn.com/i/teamlogos/cricket/500/9.png",
      SCO: "https://p.espncdn.com/i/teamlogos/cricket/500/30.png",
      NED: "https://p.espncdn.com/i/teamlogos/cricket/500/15.png",
      NEP: "https://p.espncdn.com/i/teamlogos/cricket/500/32.png",
      USA: "https://p.espncdn.com/i/teamlogos/cricket/500/11.png",
    };
    setLogoSrc(map[code] || "");
  }

  return (
    <div
      style={{
        width: size, height: size, borderRadius: "999px",
        background: "#050506", border: "1px solid rgba(255,255,255,0.18)",
        display: "flex", alignItems: "center", justifyContent: "center",
        boxShadow: "0 8px 26px rgba(0,0,0,0.9), 0 0 0 1px rgba(255,255,255,0.03)",
        overflow: "hidden",
      }}
    >
      {logoSrc ? (
        <img
          src={logoSrc} alt={code} onError={() => setLogoSrc("")}
          style={{ width: size * 0.7, height: size * 0.7, objectFit: "contain", filter: "grayscale(1) contrast(1.05)" }}
        />
      ) : (
        <span style={{ fontSize: size * 0.32, fontWeight: 800, color: "rgba(255,255,255,0.78)", letterSpacing: "0.08em" }}>
          {initials}
        </span>
      )}
    </div>
  );
}

function TeamSelect() {
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const match = location.state?.match;

  const team1Code = match?.team1 || "IND";
  const team2Code = match?.team2 || "PAK";
  const team1Full = match?.team1_full || team1Code;
  const team2Full = match?.team2_full || team2Code;

  const handleTeamClick = (teamCode: string) => {
    const squadKey = SQUAD_KEY[teamCode] || teamCode.toLowerCase();
    // ← ONLY CHANGE: forward t1/t2 so PlayerRate saves the full match name
    navigate(
      `/players/${id}/${squadKey}?t1=${encodeURIComponent(team1Full)}&t2=${encodeURIComponent(team2Full)}`,
      { state: { match } }
    );
  };

  return (
    <div className="min-h-screen bg-[#0B0B0C] text-white flex flex-col items-center justify-center p-6"
      style={{ fontFamily: "'DM Sans', sans-serif" }}>
      <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Bebas+Neue&family=DM+Sans:wght@400;700;800&display=swap" />

      {match && (
        <p className="text-[10px] text-zinc-600 font-bold tracking-[0.3em] uppercase mb-4">
          {match.series || "ICC T20 World Cup 2026"}
        </p>
      )}

      <h1 className="text-4xl font-extrabold uppercase tracking-tight mb-2" style={{ fontWeight: 800, letterSpacing: "-0.02em" }}>
        Select Team
      </h1>
      <p className="text-zinc-500 text-[11px] tracking-[0.4em] uppercase mb-12 font-semibold">
        Whose performance are you rating?
      </p>

      <div className="flex flex-col md:flex-row gap-6 w-full max-w-2xl">
        {/* Team 1 */}
        <button
          onClick={() => handleTeamClick(team1Code)}
          className="flex-1 bg-gradient-to-br from-[#111111] to-[#0f0f0f] border border-white/[0.06] p-12 rounded-2xl hover:border-[#E36F47]/50 hover:scale-[1.02] transition-all group shadow-lg"
        >
          <div className="mb-4 group-hover:scale-110 transition-transform">
            <TeamLogoBadge code={team1Code} size={72} />
          </div>
          <h2 className="text-2xl font-extrabold uppercase group-hover:text-[#E36F47] transition-colors" style={{ fontWeight: 800, letterSpacing: "-0.01em" }}>
            {team1Full}
          </h2>
          <p className="text-zinc-600 text-xs mt-2 font-bold tracking-widest uppercase">{team1Code}</p>
        </button>

        {/* Team 2 */}
        <button
          onClick={() => handleTeamClick(team2Code)}
          className="flex-1 bg-gradient-to-br from-[#111111] to-[#0f0f0f] border border-white/[0.06] p-12 rounded-2xl hover:border-[#E36F47]/50 hover:scale-[1.02] transition-all group shadow-lg"
        >
          <div className="mb-4 group-hover:scale-110 transition-transform">
            <TeamLogoBadge code={team2Code} size={72} />
          </div>
          <h2 className="text-2xl font-extrabold uppercase group-hover:text-[#E36F47] transition-colors" style={{ fontWeight: 800, letterSpacing: "-0.01em" }}>
            {team2Full}
          </h2>
          <p className="text-zinc-600 text-xs mt-2 font-bold tracking-widest uppercase">{team2Code}</p>
        </button>
      </div>

      <button
        onClick={() => navigate(-1)}
        className="mt-12 text-zinc-600 text-[10px] font-extrabold tracking-wider uppercase hover:text-white transition-colors"
        style={{ fontWeight: 800, letterSpacing: "0.1em" }}
      >
        ← Back to Scorecard
      </button>
    </div>
  );
}

export default TeamSelect;
