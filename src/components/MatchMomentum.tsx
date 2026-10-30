import { useMemo } from "react";

interface MomentumPoint {
  over: number;
  value: number; // Positive = Batting Advantage, Negative = Bowling Advantage
  type?: "wicket" | "boundary";
}

interface MatchMomentumProps {
  team1: string;
  team2: string;
  color1: string;
  color2: string;
  currentOver?: number; // Total match over (0-40)
  data?: MomentumPoint[];
  isUpcoming?: boolean;
}

export default function MatchMomentum({ team1, team2, color1, color2, currentOver = 40, data: inputData, isUpcoming }: MatchMomentumProps) {
  // Generate mock data for the 40-over match if none provided
  const data = useMemo(() => {
    if (inputData && inputData.length > 0) return inputData;

    if (isUpcoming) {
      return [
        { over: 0, value: 0 },
        { over: 40, value: 0 }
      ];
    }

    const points: MomentumPoint[] = [];
    let currentVal = 10; // Start with slight batting advantage
    const limit = Math.min(40, currentOver);

    for (let i = 0; i <= limit; i++) {
      // Create random but somewhat smooth momentum shifts
      currentVal += (Math.random() - 0.5) * 50;
      currentVal = Math.max(-100, Math.min(100, currentVal));
      
      points.push({
        over: i,
        value: currentVal,
        type: (i > 0 && Math.random() > 0.90) ? "wicket" : undefined
      });
    }
    return points;
  }, [inputData, currentOver]);

  // Without real ball-by-ball data the graph is illustrative only, and says so
  const isConcept = !(inputData && inputData.length > 0);

  const width = 600;
  const height = 140;
  const padding = 20;
  const chartWidth = width - padding * 2;
  const chartHeight = height - padding * 3; // Extra padding for labels
  const centerY = height / 2 - 5;

  // Helper to convert over/value to SVG coordinates
  const getX = (over: number) => padding + (over / 40) * chartWidth;
  const getY = (value: number) => centerY - (value / 100) * (chartHeight / 2);

  const generatePhasePaths = (isPhase1: boolean) => {
    const start = isPhase1 ? 0 : 20;
    const end = isPhase1 ? 20 : 40;
    const phasePoints = data.filter(p => p.over >= start && p.over <= end);
    if (phasePoints.length < 2) return { top: "", bottom: "" };

    const battingColor = isPhase1 ? color1 : color2;
    const bowlingColor = isPhase1 ? color2 : color1;

    let topPath = `M ${getX(start)} ${centerY}`;
    let bottomPath = `M ${getX(start)} ${centerY}`;

    for (let i = 0; i < phasePoints.length - 1; i++) {
      const p1 = phasePoints[i];
      const p2 = phasePoints[i + 1];
      const x1 = getX(p1.over);
      const x2 = getX(p2.over);

      // Top (Batting)
      const y1T = getY(Math.max(0, p1.value));
      const y2T = getY(Math.max(0, p2.value));
      topPath += ` C ${x1 + (x2 - x1) / 2} ${y1T}, ${x1 + (x2 - x1) / 2} ${y2T}, ${x2} ${y2T}`;

      // Bottom (Bowling)
      const y1B = getY(Math.min(0, p1.value));
      const y2B = getY(Math.min(0, p2.value));
      bottomPath += ` C ${x1 + (x2 - x1) / 2} ${y1B}, ${x1 + (x2 - x1) / 2} ${y2B}, ${x2} ${y2B}`;
    }

    topPath += ` L ${getX(phasePoints[phasePoints.length - 1].over)} ${centerY} Z`;
    bottomPath += ` L ${getX(phasePoints[phasePoints.length - 1].over)} ${centerY} Z`;

    return { top: topPath, bottom: bottomPath, battingColor, bowlingColor };
  };

  const phase1 = generatePhasePaths(true);
  const phase2 = generatePhasePaths(false);

  return (
    <div style={{
      background: "var(--bg-surface)", borderRadius: "var(--radius-xl)",
      padding: "24px", marginBottom: "32px", border: "1px solid var(--border)",
      boxShadow: "inset 0 0 40px rgba(0,0,0,0.1)"
    }}>
      <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "20px", alignItems: "center", flexWrap: "wrap", gap: "10px" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
          <div style={{ width: "2px", height: "12px", background: "var(--accent)" }} />
          <h4 style={{ fontSize: "11px", fontWeight: 900, color: "var(--text-primary)", textTransform: "uppercase", letterSpacing: "0.2em", margin: 0 }}>Match Momentum</h4>
          {isConcept && (
            <span style={{ fontSize: "8px", fontWeight: 900, letterSpacing: "0.15em", textTransform: "uppercase", color: "var(--accent)", border: "1px solid var(--accent)", borderRadius: "100px", padding: "2px 7px" }}>Concept</span>
          )}
        </div>
        <div style={{ display: "flex", gap: "16px" }}>
           <div style={{ fontSize: "9px", color: "var(--text-muted)", fontWeight: 800, display: "flex", alignItems: "center", gap: "4px" }}>
             <div style={{ width: 6, height: 6, borderRadius: "50%", background: "rgb(var(--fg) / 0.4)" }} /> BATTING ADV
           </div>
           <div style={{ fontSize: "9px", color: "var(--text-muted)", fontWeight: 800, display: "flex", alignItems: "center", gap: "4px" }}>
             <div style={{ width: 6, height: 6, borderRadius: "50%", background: "rgb(var(--fg) / 0.1)" }} /> BOWLING ADV
           </div>
        </div>
      </div>

      <div style={{ position: "relative", width: "100%", height: `${height}px` }}>
        <svg viewBox={`0 0 ${width} ${height}`} style={{ width: "100%", height: "100%", overflow: "visible" }}>
          <defs>
            <linearGradient id="grad1" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="var(--accent)" stopOpacity="0.3" />
              <stop offset="100%" stopColor="var(--accent)" stopOpacity="0.05" />
            </linearGradient>
          </defs>

          {/* Baseline */}
          <line x1={padding} y1={centerY} x2={width - padding} y2={centerY} stroke="rgb(var(--fg) / 0.1)" strokeWidth="1" strokeDasharray="2 4" />
          
          {/* Mid-Innings Marker */}
          <line x1={width / 2} y1={20} x2={width / 2} y2={height - 30} stroke="rgb(var(--fg) / 0.2)" strokeWidth="1.5" strokeDasharray="6 4" />
          
          {/* Phase 1 (1st Innings) */}
          <path d={phase1.top} fill={phase1.battingColor} fillOpacity="0.3" />
          <path d={phase1.top} fill="none" stroke={phase1.battingColor} strokeWidth="1.5" strokeOpacity="0.8" />
          <path d={phase1.bottom} fill={phase1.bowlingColor} fillOpacity="0.3" />
          <path d={phase1.bottom} fill="none" stroke={phase1.bowlingColor} strokeWidth="1.5" strokeOpacity="0.8" />

          {/* Phase 2 (2nd Innings) */}
          <path d={phase2.top} fill={phase2.battingColor} fillOpacity="0.3" />
          <path d={phase2.top} fill="none" stroke={phase2.battingColor} strokeWidth="1.5" strokeOpacity="0.8" />
          <path d={phase2.bottom} fill={phase2.bowlingColor} fillOpacity="0.3" />
          <path d={phase2.bottom} fill="none" stroke={phase2.bowlingColor} strokeWidth="1.5" strokeOpacity="0.8" />

          {/* Event Markers (Wickets) */}
          {data.map((p, i) => p.type === "wicket" && (
            <g key={i}>
              {/* Position wicket relative to whether it's batting or bowling dominance point */}
              <circle cx={getX(p.over)} cy={getY(p.value)} r="3" fill="rgb(var(--fg) / 0.9)" />
              <circle cx={getX(p.over)} cy={getY(p.value)} r="5" stroke="rgb(var(--fg) / 0.25)" fill="none" />
              <line x1={getX(p.over)} y1={getY(p.value)} x2={getX(p.over)} y2={centerY} stroke="rgb(var(--fg) / 0.2)" strokeWidth="1" />
            </g>
          ))}

          {/* Team Context Labels */}
          <text x={padding + 10} y={15} fontSize="9" fill="rgb(var(--fg) / 0.4)" fontWeight="800">{team1.toUpperCase()} BATTING</text>
          <text x={width - padding - 10} y={15} fontSize="9" fill="rgb(var(--fg) / 0.4)" fontWeight="800" textAnchor="end">{team2.toUpperCase()} BATTING</text>

          {/* Timeline Labels */}
          <text x={padding} y={height - 5} fontSize="8" fill="rgb(var(--fg) / 0.3)" fontWeight="900" letterSpacing="0.1em">OVER 0</text>
          <text x={width / 2} y={height - 5} fontSize="9" fill="rgb(var(--fg) / 0.5)" fontWeight="900" textAnchor="middle" letterSpacing="0.1em">INNINGS BREAK</text>
          <text x={width - padding} y={height - 5} fontSize="8" fill="rgb(var(--fg) / 0.3)" fontWeight="900" textAnchor="end" letterSpacing="0.1em">OVER 20</text>
        </svg>
      </div>

      <div style={{ display: "flex", justifyContent: "space-between", marginTop: "12px", padding: "0 4px" }}>
        <div style={{ fontSize: "9px", color: "var(--text-muted)", fontWeight: 700 }}>1st INNINGS</div>
        <div style={{ fontSize: "9px", color: "var(--text-muted)", fontWeight: 700 }}>2nd INNINGS</div>
      </div>

      {isConcept && (
        <p style={{ fontSize: "10px", color: "var(--text-muted)", margin: "12px 0 0", lineHeight: 1.5 }}>
          Concept preview: this graph shows how momentum tracking will look. It isn't based on this match's ball-by-ball data yet.
        </p>
      )}
    </div>
  );
}
