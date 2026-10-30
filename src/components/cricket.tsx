import { useState, useEffect } from "react";
import { getPlayerImg, type Player } from "../data/squads";

export function ratingColor(score: number) {
  if (score === 0)   return { bg: "var(--bg-pill)", text: "rgb(var(--fg) / 0.3)" };
  if (score < 4.0)   return { bg: "var(--rating-low)", text: "#fff" };
  if (score < 7.0)   return { bg: "var(--rating-mid)", text: "#fff" };
  if (score < 9.0)   return { bg: "var(--rating-good)", text: "#fff" };
  return                    { bg: "var(--rating-great)", text: "#fff" };
}

export function getTeamLogo(teamName: string): { code: string; flag: string } {
  const teamMap: Record<string, { code: string; flag: string }> = {
    "india":         { code: "IND", flag: "https://flagcdn.com/w80/in.png" },
    "ind":           { code: "IND", flag: "https://flagcdn.com/w80/in.png" },
    "pakistan":      { code: "PAK", flag: "https://flagcdn.com/w80/pk.png" },
    "pak":           { code: "PAK", flag: "https://flagcdn.com/w80/pk.png" },
    "australia":     { code: "AUS", flag: "https://flagcdn.com/w80/au.png" },
    "aus":           { code: "AUS", flag: "https://flagcdn.com/w80/au.png" },
    "england":       { code: "ENG", flag: "https://flagcdn.com/w80/gb-eng.png" },
    "eng":           { code: "ENG", flag: "https://flagcdn.com/w80/gb-eng.png" },
    "south africa":  { code: "SA",  flag: "https://flagcdn.com/w80/za.png" },
    "sa":            { code: "SA",  flag: "https://flagcdn.com/w80/za.png" },
    "new zealand":   { code: "NZ",  flag: "https://flagcdn.com/w80/nz.png" },
    "nz":            { code: "NZ",  flag: "https://flagcdn.com/w80/nz.png" },
    "sri lanka":     { code: "SL",  flag: "https://flagcdn.com/w80/lk.png" },
    "sl":            { code: "SL",  flag: "https://flagcdn.com/w80/lk.png" },
    "west indies":   { code: "WI",  flag: "https://flagcdn.com/w80/bb.png" },
    "wi":            { code: "WI",  flag: "https://flagcdn.com/w80/bb.png" },
    "bangladesh":    { code: "BAN", flag: "https://flagcdn.com/w80/bd.png" },
    "ban":           { code: "BAN", flag: "https://flagcdn.com/w80/bd.png" },
    "afghanistan":   { code: "AFG", flag: "https://flagcdn.com/w80/af.png" },
    "afg":           { code: "AFG", flag: "https://flagcdn.com/w80/af.png" },
    "usa":           { code: "USA", flag: "https://flagcdn.com/w80/us.png" },
    "nepal":         { code: "NEP", flag: "https://flagcdn.com/w80/np.png" },
    "nep":           { code: "NEP", flag: "https://flagcdn.com/w80/np.png" },
    "zimbabwe":      { code: "ZIM", flag: "https://flagcdn.com/w80/zw.png" },
    "zim":           { code: "ZIM", flag: "https://flagcdn.com/w80/zw.png" },
    "netherlands":   { code: "NED", flag: "https://flagcdn.com/w80/nl.png" },
    "ned":           { code: "NED", flag: "https://flagcdn.com/w80/nl.png" },
    "ireland":       { code: "IRE", flag: "https://flagcdn.com/w80/ie.png" },
    "ire":           { code: "IRE", flag: "https://flagcdn.com/w80/ie.png" },
    "scotland":      { code: "SCO", flag: "https://flagcdn.com/w80/gb-sct.png" },
    "sco":           { code: "SCO", flag: "https://flagcdn.com/w80/gb-sct.png" },
    "oman":          { code: "OMA", flag: "https://flagcdn.com/w80/om.png" },
    "oma":           { code: "OMA", flag: "https://flagcdn.com/w80/om.png" },
    "italy":         { code: "ITA", flag: "https://flagcdn.com/w80/it.png" },
    "ita":           { code: "ITA", flag: "https://flagcdn.com/w80/it.png" },
    "canada":        { code: "CAN", flag: "https://flagcdn.com/w80/ca.png" },
    "can":           { code: "CAN", flag: "https://flagcdn.com/w80/ca.png" },
    "namibia":       { code: "NAM", flag: "https://flagcdn.com/w80/na.png" },
    "nam":           { code: "NAM", flag: "https://flagcdn.com/w80/na.png" },
    "united arab emirates": { code: "UAE", flag: "https://flagcdn.com/w80/ae.png" },
    "uae":                  { code: "UAE", flag: "https://flagcdn.com/w80/ae.png" },

    // ── IPL teams ──
    "mi":                          { code: "MI",   flag: "https://scores.iplt20.com/ipl/teamlogos/MI.png" },
    "mumbai":                      { code: "MI",   flag: "https://scores.iplt20.com/ipl/teamlogos/MI.png" },
    "mumbai indians":              { code: "MI",   flag: "https://scores.iplt20.com/ipl/teamlogos/MI.png" },
    "csk":                         { code: "CSK",  flag: "https://scores.iplt20.com/ipl/teamlogos/CSK.png" },
    "chennai":                     { code: "CSK",  flag: "https://scores.iplt20.com/ipl/teamlogos/CSK.png" },
    "chennai super kings":         { code: "CSK",  flag: "https://scores.iplt20.com/ipl/teamlogos/CSK.png" },
    "rcb":                         { code: "RCB",  flag: "https://scores.iplt20.com/ipl/teamlogos/RCB.png" },
    "bengaluru":                   { code: "RCB",  flag: "https://scores.iplt20.com/ipl/teamlogos/RCB.png" },
    "royal challengers bengaluru": { code: "RCB",  flag: "https://scores.iplt20.com/ipl/teamlogos/RCB.png" },
    "royal challengers bangalore": { code: "RCB",  flag: "https://scores.iplt20.com/ipl/teamlogos/RCB.png" },
    "kkr":                         { code: "KKR",  flag: "https://scores.iplt20.com/ipl/teamlogos/KKR.png" },
    "kolkata":                     { code: "KKR",  flag: "https://scores.iplt20.com/ipl/teamlogos/KKR.png" },
    "kolkata knight riders":       { code: "KKR",  flag: "https://scores.iplt20.com/ipl/teamlogos/KKR.png" },
    "dc":                          { code: "DC",   flag: "https://scores.iplt20.com/ipl/teamlogos/DC.png" },
    "delhi":                       { code: "DC",   flag: "https://scores.iplt20.com/ipl/teamlogos/DC.png" },
    "delhi capitals":              { code: "DC",   flag: "https://scores.iplt20.com/ipl/teamlogos/DC.png" },
    "pbk":                         { code: "PBKS", flag: "https://scores.iplt20.com/ipl/teamlogos/PBKS.png" },
    "pbks":                        { code: "PBKS", flag: "https://scores.iplt20.com/ipl/teamlogos/PBKS.png" },
    "punjab":                      { code: "PBKS", flag: "https://scores.iplt20.com/ipl/teamlogos/PBKS.png" },
    "punjab kings":                { code: "PBKS", flag: "https://scores.iplt20.com/ipl/teamlogos/PBKS.png" },
    "rr":                          { code: "RR",   flag: "https://scores.iplt20.com/ipl/teamlogos/RR.png" },
    "rajasthan":                   { code: "RR",   flag: "https://scores.iplt20.com/ipl/teamlogos/RR.png" },
    "rajasthan royals":            { code: "RR",   flag: "https://scores.iplt20.com/ipl/teamlogos/RR.png" },
    "srh":                         { code: "SRH",  flag: "https://scores.iplt20.com/ipl/teamlogos/SRH.png" },
    "hyderabad":                   { code: "SRH",  flag: "https://scores.iplt20.com/ipl/teamlogos/SRH.png" },
    "sunrisers hyderabad":         { code: "SRH",  flag: "https://scores.iplt20.com/ipl/teamlogos/SRH.png" },
    "gt":                          { code: "GT",   flag: "https://scores.iplt20.com/ipl/teamlogos/GT.png" },
    "gujarat":                     { code: "GT",   flag: "https://scores.iplt20.com/ipl/teamlogos/GT.png" },
    "gujarat titans":              { code: "GT",   flag: "https://scores.iplt20.com/ipl/teamlogos/GT.png" },
    "lsg":                         { code: "LSG",  flag: "https://scores.iplt20.com/ipl/teamlogos/LSG.png" },
    "lucknow":                     { code: "LSG",  flag: "https://scores.iplt20.com/ipl/teamlogos/LSG.png" },
    "lucknow super giants":        { code: "LSG",  flag: "https://scores.iplt20.com/ipl/teamlogos/LSG.png" },
  };
  const key = teamName.toLowerCase().trim();
  const byCode = Object.values(teamMap).find(v => v.code === teamName.toUpperCase());
  return teamMap[key] || byCode || { code: teamName.substring(0, 3).toUpperCase(), flag: "" };
}

export function TeamBadge({ teamName, size = 32 }: { teamName: string; size?: number }) {
  const [imgErr, setImgErr] = useState(false);
  const { code, flag } = getTeamLogo(teamName);

  // Reset error state when team changes
  useEffect(() => {
    setImgErr(false);
  }, [teamName]);

  return (
    <div 
      key={teamName}
      style={{
        display: "flex", alignItems: "center", justifyContent: "center",
        width: size, height: size, borderRadius: "50%",
        background: "var(--bg-elevated)", border: "1.5px solid var(--border-strong)",
        overflow: "hidden", flexShrink: 0,
        position: "relative",
        boxShadow: "0 6px 16px rgba(0,0,0,0.5), inset 0 2px 8px rgb(var(--fg) / 0.02)",
      }}
    >
      {flag && !imgErr ? (
        <img
          src={flag}
          alt={code}
          onLoad={() => setImgErr(false)}
          onError={() => setImgErr(true)}
          style={{ width: "100%", height: "100%", objectFit: "contain" }}
        />
      ) : (
        <span style={{
          fontSize: size * 0.3, fontWeight: 900, color: "var(--text-muted)",
          letterSpacing: "-0.02em", fontFamily: "var(--font-display)"
        }}>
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
        color: "var(--text-faint)", background: "var(--bg-surface)",
      }}>{initials}</div>
    );
  }
  return (
    <img
      src={`${player.localImg}.avif`}
      alt={player.name} loading="eager" decoding="async" crossOrigin="anonymous"
      onError={(e) => {
        const t = e.target as HTMLImageElement;
        const webpUrl = `${player.localImg}.webp`;
        const espnUrl = getPlayerImg(player);
        
        if (t.src.includes(".avif")) {
          t.src = webpUrl;
        } else if (t.src.includes(".webp")) {
          if (espnUrl && t.src !== espnUrl) t.src = espnUrl;
          else onErr();
        } else {
          onErr();
        }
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
        <div style={{ width: size, height: size, borderRadius: "50%", overflow: "hidden", background: "var(--bg-input)", border: `2px solid ${isActive ? "rgb(var(--fg) / 0.3)" : "var(--border)"}`, transition: "border-color 0.2s" }}>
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
  const badgeSize = Math.floor(size * 0.35);
  const badgeFont = Math.floor(size * 0.16);

  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 10 }}>
      <div style={{ position: "relative", width: size, height: size }}>
        <div style={{
          width: size, height: size, borderRadius: "50%", overflow: "hidden",
          background: "var(--bg-surface)", border: "1.5px solid var(--border-strong)",
          boxShadow: "0 8px 24px rgba(0,0,0,0.6)", position: "relative", zIndex: 1
        }}>
          {!imgErr ? (
            <img src={`${player.localImg}.avif`} alt={player.name}
              onError={(e) => { 
                const t = e.target as HTMLImageElement; 
                const webpUrl = `${player.localImg}.webp`;
                const espnUrl = getPlayerImg(player);
                if (t.src.includes(".avif")) {
                  t.src = webpUrl;
                } else if (t.src.includes(".webp")) {
                  if (espnUrl && t.src !== espnUrl) t.src = espnUrl;
                  else setImgErr(true);
                } else {
                  setImgErr(true);
                }
              }}
              // Most photos are head-and-shoulders portraits: zoom towards the face so it
              // fills the small circle instead of being a few pixels wide
              style={{ width: "100%", height: "100%", objectFit: "cover", objectPosition: "top", transform: "scale(1.35)", transformOrigin: "50% 28%" }}
            />
          ) : (
            <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", fontSize: size * 0.3, fontWeight: 700, color: "rgb(var(--fg) / 0.5)", background: "#222" }}>{initials}</div>
          )}
        </div>
        
        {/* Elite Rating Badge (Blue) */}
        {numRating > 0 && (
          <div style={{
            position: "absolute", top: -2, left: -2, zIndex: 10,
            padding: "2px 6px", borderRadius: 10,
            background: rc.bg, color: "#fff",
            fontSize: badgeFont + 1, fontWeight: 900,
            boxShadow: "0 4px 12px rgba(0,0,0,0.6)",
            border: "1.5px solid var(--bg-base)",
            letterSpacing: "-0.02em"
          }}>{numRating.toFixed(1)}</div>
        )}

        {/* Captain Badge */}
        {player.isCaptain && (
          <div style={{
            position: "absolute", top: -2, right: -2, zIndex: 10,
            width: badgeSize, height: badgeSize, borderRadius: "50%",
            background: "#E36F47", color: "#fff",
            fontSize: badgeFont, fontWeight: 900,
            display: "flex", alignItems: "center", justifyContent: "center",
            boxShadow: "0 4px 12px rgba(0,0,0,0.6)",
            border: "1.5px solid var(--bg-base)"
          }}>C</div>
        )}

        {/* WK Badge */}
        {player.isWK || player.role === "WK" ? (
          <div style={{
            position: "absolute", bottom: -2, right: -2, zIndex: 10,
            padding: "2px 4px", borderRadius: 6,
            background: "#E36F47", color: "#fff",
            fontSize: badgeFont - 2, fontWeight: 900,
            display: "flex", alignItems: "center", justifyContent: "center",
            boxShadow: "0 4px 12px rgba(0,0,0,0.6)",
            border: "1.5px solid var(--bg-base)"
          }}>WK</div>
        ) : null}
      </div>
      <span style={{
        fontSize: Math.floor(size * 0.18), fontWeight: 800, color: "var(--text-secondary)",
        textTransform: "uppercase", letterSpacing: "0.05em", textAlign: "center",
        fontFamily: "var(--font-main)"
      }}>{player.shortName}</span>
    </div>
  );
}
