import { useState } from "react";
import { getPlayerImg, type Player } from "../data/squads";

export function ratingColor(score: number) {
  if (score === 0)  return { bg: "#2a2a2a", text: "rgb(var(--fg) / 0.3)" };
  if (score <= 5.0) return { bg: "#E53935", text: "#fff" };
  if (score <= 5.5) return { bg: "#FF9800", text: "#fff" };
  if (score <= 7.5) return { bg: "#43A047", text: "#fff" };
  return                   { bg: "#1E88E5", text: "#fff" };
}

export function getTeamLogo(teamName: string): { code: string; flag: string } {
  const teamMap: Record<string, { code: string; flag: string }> = {
    "india":         { code: "IND", flag: "https://flagcdn.com/w80/in.png" },
    "pakistan":      { code: "PAK", flag: "https://flagcdn.com/w80/pk.png" },
    "australia":     { code: "AUS", flag: "https://flagcdn.com/w80/au.png" },
    "england":       { code: "ENG", flag: "https://flagcdn.com/w80/gb-eng.png" },
    "south africa":  { code: "SA",  flag: "https://flagcdn.com/w80/za.png" },
    "new zealand":   { code: "NZ",  flag: "https://flagcdn.com/w80/nz.png" },
    "sri lanka":     { code: "SL",  flag: "https://flagcdn.com/w80/lk.png" },
    "west indies":   { code: "WI",  flag: "https://flagcdn.com/w80/bb.png" },
    "bangladesh":    { code: "BAN", flag: "https://flagcdn.com/w80/bd.png" },
    "afghanistan":   { code: "AFG", flag: "https://flagcdn.com/w80/af.png" },
    "usa":           { code: "USA", flag: "https://flagcdn.com/w80/us.png" },
    "nepal":         { code: "NEP", flag: "https://flagcdn.com/w80/np.png" },
    "zimbabwe":      { code: "ZIM", flag: "https://flagcdn.com/w80/zw.png" },
    "netherlands":   { code: "NED", flag: "https://flagcdn.com/w80/nl.png" },
    "ireland":       { code: "IRE", flag: "https://flagcdn.com/w80/ie.png" },
    "scotland":      { code: "SCO", flag: "https://flagcdn.com/w80/gb-sct.png" },
    "oman":          { code: "OMA", flag: "https://flagcdn.com/w80/om.png" },
    "italy":         { code: "ITA", flag: "https://flagcdn.com/w80/it.png" },
    "canada":        { code: "CAN", flag: "https://flagcdn.com/w80/ca.png" },
    "namibia":       { code: "NAM", flag: "https://flagcdn.com/w80/na.png" },
    "united arab emirates": { code: "UAE", flag: "https://flagcdn.com/w80/ae.png" },

    // ── IPL teams ──
    "mumbai indians":              { code: "MI",   flag: "https://scores.iplt20.com/ipl/teamlogos/MI.png" },
    "chennai super kings":         { code: "CSK",  flag: "https://scores.iplt20.com/ipl/teamlogos/CSK.png" },
    "royal challengers bengaluru": { code: "RCB",  flag: "https://scores.iplt20.com/ipl/teamlogos/RCB.png" },
    "royal challengers bangalore": { code: "RCB",  flag: "https://scores.iplt20.com/ipl/teamlogos/RCB.png" },
    "kolkata knight riders":       { code: "KKR",  flag: "https://scores.iplt20.com/ipl/teamlogos/KKR.png" },
    "delhi capitals":              { code: "DC",   flag: "https://scores.iplt20.com/ipl/teamlogos/DC.png" },
    "punjab kings":                { code: "PBKS", flag: "https://scores.iplt20.com/ipl/teamlogos/PBKS.png" },
    "rajasthan royals":            { code: "RR",   flag: "https://scores.iplt20.com/ipl/teamlogos/RR.png" },
    "sunrisers hyderabad":         { code: "SRH",  flag: "https://scores.iplt20.com/ipl/teamlogos/SRH.png" },
    "gujarat titans":              { code: "GT",   flag: "https://scores.iplt20.com/ipl/teamlogos/GT.png" },
    "lucknow super giants":        { code: "LSG",  flag: "https://scores.iplt20.com/ipl/teamlogos/LSG.png" },
  };
  const key = teamName.toLowerCase().trim();
  const byCode = Object.values(teamMap).find(v => v.code === teamName.toUpperCase());
  return teamMap[key] || byCode || { code: teamName.substring(0, 3).toUpperCase(), flag: "" };
}

export function TeamBadge({ teamName, size = 32 }: { teamName: string; size?: number }) {
  const [imgErr, setImgErr] = useState(false);
  const { code, flag } = getTeamLogo(teamName);
  return (
    <div style={{
      display: "flex", alignItems: "center", justifyContent: "center",
      width: size, height: size, borderRadius: "50%",
      background: "var(--bg-input)", border: "1.5px solid rgb(var(--fg) / 0.12)",
      overflow: "hidden", flexShrink: 0,
      boxShadow: "0 2px 8px rgba(0,0,0,0.4)",
    }}>
      {flag && !imgErr ? (
        <img
          src={flag}
          alt={code}
          onError={() => setImgErr(true)}
          style={{ width: "100%", height: "100%", objectFit: "cover" }}
        />
      ) : (
        <span style={{ fontSize: size * 0.28, fontWeight: 800, color: "rgb(var(--fg) / 0.7)", letterSpacing: "0.02em" }}>
          {code.substring(0, 3)}
        </span>
      )}
    </div>
  );
}

export function RatingBadge({ rating, size = "md" }: { rating: number; size?: "sm" | "md" | "lg" }) {
  const rc = ratingColor(rating);
  const sizes = {
    sm: { fontSize: 9,  padding: "1px 4px",  borderRadius: 4, minWidth: 24 },
    md: { fontSize: 11, padding: "2px 6px",  borderRadius: 6, minWidth: 30 },
    lg: { fontSize: 14, padding: "4px 10px", borderRadius: 8, minWidth: 40 },
  };
  const s = sizes[size];
  return (
    <div style={{
      background: rc.bg, color: rc.text,
      fontSize: s.fontSize, fontWeight: 800,
      padding: s.padding, borderRadius: s.borderRadius,
      minWidth: s.minWidth, textAlign: "center",
      display: "inline-flex", alignItems: "center", justifyContent: "center",
      lineHeight: 1, letterSpacing: "-0.2px",
      boxShadow: "0 2px 6px rgba(0,0,0,0.5)",
    }}>
      {rating > 0 ? rating.toFixed(1) : "\u2014"}
    </div>
  );
}

export function PlayerPhoto({
  player, size, onErr, isErr, objectPosition = "top center",
}: {
  player: Player; size: number; onErr: () => void; isErr: boolean; objectPosition?: string;
}) {
  const initials = player.name.split(" ").map((w: string) => w[0]).join("").slice(0, 2).toUpperCase();
  if (isErr) {
    return (
      <div style={{
        width: "100%", height: "100%", display: "flex",
        alignItems: "center", justifyContent: "center",
        fontSize: size * 0.28, fontWeight: 700,
        color: "rgb(var(--fg) / 0.5)", background: "#222",
      }}>{initials}</div>
    );
  }
  return (
    <img
      src={`${player.localImg}.webp`}
      alt={player.name} loading="eager" decoding="async" crossOrigin="anonymous"
      onError={(e) => {
        const t = e.target as HTMLImageElement;
        const espnUrl = getPlayerImg(player);
        if (t.src !== espnUrl && espnUrl) { t.src = espnUrl; }
        else { onErr(); }
      }}
      style={{ width: "100%", height: "100%", objectFit: "cover", objectPosition }}
    />
  );
}

export function PlayerBubble({
  player, rating, isActive, onClick, size = 76,
}: {
  player: Player; rating: number; isActive: boolean; onClick: () => void; size?: number;
}) {
  const [imgErr, setImgErr] = useState(false);
  const rc = ratingColor(rating);
  return (
    <div onClick={onClick} style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 6, cursor: "pointer", userSelect: "none" }}>
      <div style={{ position: "relative", width: size, height: size }}>
        {isActive && (
          <div style={{ position: "absolute", inset: -3, borderRadius: "50%", border: "2px solid rgb(var(--fg) / 0.5)", boxShadow: "0 0 18px rgb(var(--fg) / 0.12)", zIndex: 1, pointerEvents: "none" }} />
        )}
        <div style={{ width: size, height: size, borderRadius: "50%", overflow: "hidden", background: "var(--bg-surface)", border: `2px solid ${isActive ? "rgb(var(--fg) / 0.3)" : "rgb(var(--fg) / 0.08)"}`, transition: "border-color 0.2s" }}>
          <PlayerPhoto player={player} size={size} isErr={imgErr} onErr={() => setImgErr(true)} />
        </div>
        <div style={{ position: "absolute", top: 4, left: 4, zIndex: 3, minWidth: 30, padding: "2px 6px", borderRadius: 6, background: rc.bg, color: rc.text, fontSize: 11, fontWeight: 800, display: "flex", alignItems: "center", justifyContent: "center", boxShadow: "0 2px 8px rgba(0,0,0,0.7)", lineHeight: 1 }}>
          {rating.toFixed(1)}
        </div>
        {player.isCaptain && (
          <div style={{ position: "absolute", top: 4, right: 4, zIndex: 3, width: 18, height: 18, borderRadius: "50%", background: "var(--accent)", color: "var(--on-accent)", fontSize: 8, fontWeight: 900, display: "flex", alignItems: "center", justifyContent: "center", boxShadow: "0 2px 6px rgba(0,0,0,0.6)" }}>C</div>
        )}
        {player.role === "WK" && (
          <div style={{ position: "absolute", bottom: 4, right: 4, zIndex: 3, width: 18, height: 18, borderRadius: "50%", background: "var(--accent)", color: "var(--on-accent)", fontSize: 7, fontWeight: 800, display: "flex", alignItems: "center", justifyContent: "center", boxShadow: "0 2px 6px rgba(227,111,71,0.5)" }}>WK</div>
        )}
      </div>
      <span style={{ fontSize: 10, fontWeight: 600, color: isActive ? "var(--text-primary)" : "rgb(var(--fg) / 0.5)", textTransform: "uppercase", letterSpacing: "0.07em", textAlign: "center", lineHeight: 1.2, maxWidth: size + 16 }}>{player.shortName}</span>
    </div>
  );
}

export function CardBubble({ player, rating, size }: { player: Player; rating: number; size: number }) {
  const [imgErr, setImgErr] = useState(false);
  const initials = player.name.split(" ").map((w: string) => w[0]).join("").slice(0, 2).toUpperCase();
  const numRating = Number(rating);
  const rc = ratingColor(numRating);
  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 5 }}>
      <div style={{ position: "relative", width: size, height: size }}>
        <div style={{ width: size, height: size, borderRadius: "50%", overflow: "hidden", background: "var(--bg-surface)", border: "2px solid rgb(var(--fg) / 0.09)" }}>
          {!imgErr ? (
            <img src={`${player.localImg}.webp`} alt={player.name} loading="eager" decoding="async" crossOrigin="anonymous"
              onError={(e) => { const t = e.target as HTMLImageElement; const u = getPlayerImg(player); if (t.src !== u && u) { t.src = u; } else { setImgErr(true); } }}
              style={{ width: "100%", height: "100%", objectFit: "cover", objectPosition: "top center" }}
            />
          ) : (
            <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", fontSize: size * 0.28, fontWeight: 700, color: "rgb(var(--fg) / 0.5)", background: "#222" }}>{initials}</div>
          )}
        </div>
        {numRating > 0 && (
          <div style={{ position: "absolute", top: 4, left: 4, zIndex: 10, minWidth: 28, padding: "2px 5px", borderRadius: 5, background: rc.bg, color: rc.text, fontSize: 10, fontWeight: 800, display: "flex", alignItems: "center", justifyContent: "center", boxShadow: "0 2px 6px rgba(0,0,0,0.8)", lineHeight: 1 }}>{numRating.toFixed(1)}</div>
        )}
        {player.isCaptain && (
          <div style={{ position: "absolute", top: 4, right: 4, zIndex: 10, width: 17, height: 17, borderRadius: "50%", background: "var(--accent)", color: "var(--on-accent)", fontSize: 8, fontWeight: 900, display: "flex", alignItems: "center", justifyContent: "center", boxShadow: "0 2px 6px rgba(0,0,0,0.6)" }}>C</div>
        )}
        {player.role === "WK" && (
          <div style={{ position: "absolute", bottom: 4, right: 4, zIndex: 10, width: 17, height: 17, borderRadius: "50%", background: "var(--accent)", color: "var(--on-accent)", fontSize: 7, fontWeight: 800, display: "flex", alignItems: "center", justifyContent: "center", boxShadow: "0 2px 6px rgba(227,111,71,0.5)" }}>WK</div>
        )}
      </div>
      <span style={{ fontSize: 8.5, fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.06em", textAlign: "center", color: "rgb(var(--fg) / 0.45)", maxWidth: size + 12 }}>{player.shortName}</span>
    </div>
  );
}
