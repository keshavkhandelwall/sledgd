import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ratingColor, TeamBadge } from "../components/cricket";
import { TEAMS, TEAM_MAP } from "../data/teams";
import { triggerThemeUpdate } from "../components/ThemeHandler";
import { BottomNav } from "../components/Navigation";
import { clearSession, isLoggedIn } from "../services/auth";
import { getThemeChoice, setThemeChoice, type ThemeChoice } from "../theme";

const MATCH_NAMES: Record<string, string> = {};

function resolveMatchName(log: any): string {
  if (log.matchName && /\bvs\b/i.test(log.matchName))
    return log.matchName.replace(/\s*[-]\s*\w+\s*$/i, "").trim().toUpperCase();
  if (log.id && MATCH_NAMES[log.id]) return MATCH_NAMES[log.id].toUpperCase();
  return (log.team || "MATCH").toUpperCase();
}

function StarRow({ avg }: { avg: number }) {
  const stars = Math.round((avg / 10) * 5 * 2) / 2;
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 3 }}>
      {[1,2,3,4,5].map(i => {
        const full = i <= Math.floor(stars);
        const half = !full && i - 0.5 <= stars;
        return (
          <svg key={i} width="13" height="13" viewBox="0 0 24 24">
            <defs><linearGradient id={"hg"+i}><stop offset="50%" stopColor="var(--accent)"/><stop offset="50%" stopColor="transparent"/></linearGradient></defs>
            <polygon points="12,2 15.09,8.26 22,9.27 17,14.14 18.18,21.02 12,17.77 5.82,21.02 7,14.14 2,9.27 8.91,8.26"
              fill={full ? "var(--accent)" : half ? `url(#hg${i})` : "transparent"}
              stroke={full || half ? "none" : "rgb(var(--fg) / 0.12)"} strokeWidth="1.5"/>
          </svg>
        );
      })}
      <span style={{ fontSize:9, fontWeight:700, color:"rgb(var(--fg) / 0.3)", marginLeft:3 }}>
        {avg > 0 ? avg.toFixed(1) : "0.0"}
      </span>
    </div>
  );
}

function getMVP(ratings: Record<string, number>): [string, number] | null {
  const entries = Object.entries(ratings).filter(([,v]) => Number(v) > 0);
  if (!entries.length) return null;
  return entries.reduce((a,b) => Number(a[1]) >= Number(b[1]) ? a : b) as [string,number];
}

function getAvg(ratings: Record<string, number>): number {
  const vals = Object.values(ratings).map(Number).filter(v => v > 0);
  return vals.length ? vals.reduce((a,b) => a+b,0)/vals.length : 0;
}

function shortName(full: string): string {
  const parts = full.trim().split(" ");
  return parts[parts.length-1].toUpperCase();
}

function teamCode(team: string): string {
  const map: Record<string,string> = {
    india:"IND",pakistan:"PAK",australia:"AUS",england:"ENG","south africa":"SA",
    "new zealand":"NZ","west indies":"WI",afghanistan:"AFG",bangladesh:"BAN","sri lanka":"SL",
    zimbabwe:"ZIM",nepal:"NEP",netherlands:"NED",ireland:"IRE",usa:"USA",
  };
  return map[team?.toLowerCase()] || team?.slice(0,3).toUpperCase() || "?";
}

function StatBar({ label, value }: { label: string; value: string|number }) {
  return (
    <div style={{ display:"flex", flexDirection:"column", alignItems:"center", gap:3 }}>
      <div style={{ fontSize:22, fontWeight:800, color:"var(--text-primary)", letterSpacing:"-0.5px", lineHeight:1 }}>{value}</div>
      <div style={{ fontSize:8, fontWeight:700, color:"rgb(var(--fg) / 0.3)", textTransform:"uppercase", letterSpacing:"0.14em", textAlign:"center" }}>{label}</div>
    </div>
  );
}

function TeamChip({ team, count, avg }: { team:string; count:number; avg:number }) {
  const rc = ratingColor(avg);
  return (
    <div style={{ display:"flex", alignItems:"center", gap:10, background:"var(--bg-surface)", border:"1px solid var(--border)", borderRadius:14, padding:"10px 14px" }}>
      <TeamBadge teamName={team} size={32}/>
      <div style={{ flex:1 }}>
        <div style={{ fontSize:11, fontWeight:800, color:"var(--text-primary)", textTransform:"uppercase" }}>{team}</div>
        <div style={{ fontSize:9, color:"rgb(var(--fg) / 0.3)", marginTop:2 }}>{count} match{count!==1?"es":""}</div>
      </div>
      <div style={{ padding:"4px 10px", borderRadius:8, background:rc.bg, color:rc.text, fontSize:12, fontWeight:800 }}>{avg.toFixed(1)}</div>
    </div>
  );
}

function PlayerStatRow({ name, ratings, rank }: { name:string; ratings:number[]; rank:number }) {
  const avg = ratings.reduce((a,b)=>a+b,0)/ratings.length;
  const rc = ratingColor(avg);
  return (
    <div style={{ display:"flex", alignItems:"center", gap:10, padding:"10px 0", borderBottom:"1px solid rgb(var(--fg) / 0.04)" }}>
      <div style={{ width:20, textAlign:"center", fontSize:11, color:"rgb(var(--fg) / 0.2)", fontWeight:700 }}>#{rank}</div>
      <div style={{ flex:1 }}>
        <div style={{ fontSize:11, fontWeight:700, color:"var(--text-primary)" }}>{name}</div>
        <div style={{ fontSize:9, color:"rgb(var(--fg) / 0.3)", marginTop:1 }}>rated {ratings.length}x &middot; avg {avg.toFixed(1)}</div>
      </div>
      <div style={{ display:"flex", gap:3 }}>
        {ratings.slice(-5).map((r,i) => (
          <div key={i} style={{ width:4, height:20, borderRadius:2, background:ratingColor(r).bg, opacity:0.8 }}/>
        ))}
      </div>
      <div style={{ padding:"3px 8px", borderRadius:6, background:rc.bg, color:rc.text, fontSize:11, fontWeight:800, minWidth:32, textAlign:"center" }}>
        {avg.toFixed(1)}
      </div>
    </div>
  );
}

function MatchCard({ log, onViewBoard, onShowDetail }: { log:any; onViewBoard:()=>void; onShowDetail:()=>void }) {
  const ratings: Record<string,number> = log.ratings
    ? Object.fromEntries(Object.entries(log.ratings).map(([k,v])=>[k,Number(v)]))
    : {};
  const mvp = getMVP(ratings);
  const avg = getAvg(ratings);
  const ratedCount = Object.values(ratings).filter(v=>Number(v)>0).length;
  const matchName = resolveMatchName(log);
  const code = teamCode(log.team);
  const dateStr = log.date
    ? new Date(log.date).toLocaleDateString("en-US",{weekday:"short",month:"short",day:"numeric"})
    : "";
  return (
    <div style={{ background:"var(--bg-card-grad)", border:"1px solid var(--border)", borderRadius:24, padding:"20px", display:"flex", flexDirection:"row", alignItems:"center", gap:16, transition:"border-color 0.2s", boxShadow: "var(--shadow-card)", cursor:"pointer" }}
      onMouseEnter={e=>(e.currentTarget.style.borderColor="var(--accent-border)")}
      onMouseLeave={e=>(e.currentTarget.style.borderColor="var(--border)")}
      onClick={onShowDetail}
    >
      <TeamBadge teamName={log.team} size={48}/>
      <div style={{ flex:1 }}>
        <div style={{ fontSize:10, fontWeight:700, color:"var(--text-muted)", letterSpacing:"0.1em", textTransform:"uppercase", marginBottom:4 }}>{dateStr}</div>
        <div style={{ fontSize:18, fontWeight:800, color:"var(--text-primary)", letterSpacing:"-0.3px", lineHeight:1.1 }}>{matchName}</div>
        <div style={{ display:"flex", alignItems:"center", gap:10, marginTop:8 }}>
          <StarRow avg={avg}/>
          <span style={{ fontSize:9, color:"rgb(var(--fg) / 0.2)" }}>{ratedCount} players rated</span>
        </div>
      </div>
      <div style={{ padding:"10px 14px", borderRadius:14, background:"rgb(var(--fg) / 0.03)", border:"1px solid var(--border)", textAlign:"center", minWidth: 50 }}>
        <div style={{ fontSize:16, fontWeight:800, color:ratingColor(avg).bg }}>{avg.toFixed(1)}</div>
        <div style={{ fontSize:8, fontWeight:700, color:"rgb(var(--fg) / 0.2)", textTransform:"uppercase", marginTop:2 }}>Avg</div>
      </div>
    </div>
  );
}

function SectionTitle({ children }: { children: React.ReactNode }) {
  return <div style={{ fontSize:9, fontWeight:800, color:"rgb(var(--fg) / 0.3)", letterSpacing:"0.2em", textTransform:"uppercase", marginBottom:12, marginTop:28 }}>{children}</div>;
}

export default function Profile() {
  const [logs, setLogs] = useState<any[]>([]);
  const [tab, setTab] = useState<"stats"|"matches"|"players"|"settings">("stats");
  const [themeChoice, setThemeChoiceState] = useState<ThemeChoice>(getThemeChoice());
  const [selectedLog, setSelectedLog] = useState<any | null>(null);
  const [pfp, setPfp] = useState<string | null>(localStorage.getItem("sledgd_pfp"));
  const navigate = useNavigate();

  useEffect(() => {
    const saved: any[] = JSON.parse(localStorage.getItem("loggedMatches") || "[]");
    const fixed = saved.map(log => {
      if (log.matchName && /\bvs\b/i.test(log.matchName))
        return { ...log, matchName: log.matchName.replace(/\s*[-]\s*\S+\s*$/i,"").trim() };
      if (log.id && MATCH_NAMES[log.id]) return { ...log, matchName: MATCH_NAMES[log.id] };
      return log;
    });
    localStorage.setItem("loggedMatches", JSON.stringify(fixed));
    setLogs(fixed);
  }, []);

  const [favTeam, setFavTeam] = useState(localStorage.getItem("sledgd_fav_team") || "");

  const handleSetFavTeam = (code: string) => {
    setFavTeam(code);
    localStorage.setItem("sledgd_fav_team", code);
    triggerThemeUpdate();
  };

  const allRatings = logs.flatMap(log => Object.values(log.ratings||{}).map(Number).filter(v=>v>0));
  const overallAvg = allRatings.length ? allRatings.reduce((a,b)=>a+b,0)/allRatings.length : 0;

  const teamStats: Record<string,{count:number;ratings:number[]}> = {};
  logs.forEach(log => {
    const t = (log.team||"unknown").toLowerCase();
    if (!teamStats[t]) teamStats[t] = {count:0,ratings:[]};
    teamStats[t].count++;
    Object.values(log.ratings||{}).forEach(v=>{const n=Number(v);if(n>0)teamStats[t].ratings.push(n);});
  });
  const teamList = Object.entries(teamStats)
    .map(([team,s])=>({team,count:s.count,avg:s.ratings.length?s.ratings.reduce((a,b)=>a+b,0)/s.ratings.length:0}))
    .sort((a,b)=>b.count-a.count);

  const playerStats: Record<string,number[]> = {};
  logs.forEach(log => {
    Object.entries(log.ratings||{}).forEach(([name,val])=>{
      const n=Number(val);
      if(n>0){if(!playerStats[name])playerStats[name]=[];playerStats[name].push(n);}
    });
  });
  const playerList = Object.entries(playerStats)
    .map(([name,ratings])=>({name,ratings,avg:ratings.reduce((a,b)=>a+b,0)/ratings.length}))
    .sort((a,b)=>b.avg-a.avg);

  const mostWatched = teamList[0];
  const topPlayer = playerList[0];

  const handleViewBoard = (log: any) => {
    const name = resolveMatchName(log);
    const parts = name.split(/\s+VS\s+/i);
    navigate(`/share/${log.id}?team=${encodeURIComponent(log.team)}&t1=${encodeURIComponent(parts[0]?.trim()||"")}&t2=${encodeURIComponent(parts[1]?.trim()||"")}`);
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        const base64String = reader.result as string;
        localStorage.setItem("sledgd_pfp", base64String);
        setPfp(base64String);
      };
      reader.readAsDataURL(file);
    }
  };

  const EmptyState = ({emoji,text,sub}:{emoji:string;text:string;sub?:string}) => (
    <div style={{ textAlign:"center", padding:"60px 0" }}>
      <div style={{ fontSize:40, marginBottom:14 }}>{emoji}</div>
      <div style={{ fontSize:13, fontWeight:600, color:"rgb(var(--fg) / 0.3)" }}>{text}</div>
      {sub && <div style={{ fontSize:11, marginTop:6, color:"rgb(var(--fg) / 0.15)" }}>{sub}</div>}
      <button onClick={()=>navigate("/home")} style={{ marginTop:20, padding:"10px 24px", background:"var(--accent)", border:"none", borderRadius:100, color:"var(--on-accent)", fontSize:11, fontWeight:800, cursor:"pointer", textTransform:"uppercase" }}>Browse Matches</button>
    </div>
  );

  return (
    <div style={{ minHeight:"100vh", background:"var(--page-bg)", color:"var(--text-primary)", fontFamily:"var(--font-main)", paddingBottom:80 }}>
      {/* Header Overhaul */}
      <div style={{ background: "linear-gradient(180deg, var(--bg-surface) 0%, var(--bg-base) 100%)", padding:"60px 20px 32px", textAlign: "center", position: "relative" }}>
        <div style={{ position: "relative", width: 120, height: 120, margin: "0 auto 20px" }}>
          {/* Main Avatar */}
          <div 
            onClick={() => document.getElementById("pfp-input")?.click()}
            style={{ 
              width: 120, height: 120, borderRadius: "50%", 
              background: pfp ? `url(${pfp}) center/cover no-repeat` : "var(--accent)", 
              border: "4px solid var(--bg-base)", boxShadow: "0 0 40px rgba(0,0,0,0.4)",
              display: "flex", alignItems: "center", justifyContent: "center", 
              fontSize: 40, fontWeight: 900, cursor: "pointer", overflow: "hidden"
            }}
          >
            {!pfp && (localStorage.getItem("sledgd_username")?.[0]?.toUpperCase() || "U")}
          </div>

          {/* Hidden File Input */}
          <input id="pfp-input" type="file" accept="image/*" onChange={handleImageUpload} style={{ display: "none" }} />

          {/* Floating Team Badge overlay */}
          {favTeam && (
            <div style={{ 
              position: "absolute", bottom: -5, right: -5, 
              width: 48, height: 48, borderRadius: "50%", 
              background: "var(--bg-base)", border: "3px solid var(--bg-base)",
              display: "flex", alignItems: "center", justifyContent: "center",
              boxShadow: "0 4px 12px rgba(0,0,0,0.5)", overflow: "hidden"
            }}>
              <TeamBadge teamName={favTeam} size={36} />
            </div>
          )}
        </div>

        <h1 style={{ fontSize: 28, fontWeight: 900, margin: "0 0 4px", letterSpacing: "-0.01em" }}>
          {localStorage.getItem("sledgd_username") || "New Fan"}
        </h1>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 10 }}>
          <div style={{ fontSize: 11, fontWeight: 800, color: "var(--accent)", textTransform: "uppercase", letterSpacing: "0.15em" }}>
             {favTeam ? TEAM_MAP[favTeam]?.name : "Independent Fan"}
          </div>
          {favTeam && (
             <div style={{ width: 4, height: 4, borderRadius: "50%", background: "rgb(var(--fg) / 0.2)" }} />
          )}
          <div style={{ fontSize: 11, color: "var(--text-muted)", fontWeight: 700 }}>
             Expert Analyst
          </div>
        </div>
      </div>

      <div style={{ padding:"0 20px" }}>
        {/* Main Statistics dashboard */}
        <div style={{ display:"grid", gridTemplateColumns:"repeat(3,1fr)", background:"var(--bg-card-grad)", borderRadius:24, padding:"24px 12px", border:"1px solid var(--border)", marginBottom:32, gap:8, boxShadow: "var(--shadow-card)" }}>
          <StatBar label="Matches Rated" value={logs.length}/>
          <StatBar label="Average Given" value={overallAvg>0?overallAvg.toFixed(1):"—"}/>
          <StatBar label="Players Seen" value={playerList.length}/>
        </div>

        <div style={{ display:"flex", borderBottom:"1px solid var(--border)", marginBottom: 24 }}>
          {([["stats","Overview"],["matches","Matches"],["players","Players"],["settings","Settings"]] as ["stats"|"matches"|"players"|"settings",string][]).map(([id,label])=>(
            <button key={id} onClick={()=>setTab(id)} style={{
              flex:1, background:"none", border:"none", cursor:"pointer",
              fontSize:11, fontWeight:900, letterSpacing:"0.12em", textTransform:"uppercase",
              color:tab===id?"var(--accent)":"var(--text-muted)",
              padding:"12px 0", borderBottom:tab===id?"2px solid var(--accent)":"2px solid transparent", transition:"color 0.15s",
            }}>{label}</button>
          ))}
        </div>

        {tab==="stats" && (logs.length===0 ? <EmptyState emoji="&#127959;" text="No matches logged yet" sub="Rate players after a match to see stats here"/> : (
          <div>
            {topPlayer && (<>
              <SectionTitle>All-time Favourite Player</SectionTitle>
              <div style={{ background: "var(--bg-card-grad)", border: "1px solid var(--accent-border)", borderRadius: 16, padding: "16px 18px", display: "flex", alignItems: "center", gap: 14, boxShadow: "var(--shadow-card)" }}>
                <div style={{ fontSize: 28 }}>⭐</div>
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: 16, fontWeight: 800, color: "var(--text-primary)" }}>{topPlayer.name}</div>
                  <div style={{ fontSize: 9, color: "var(--text-muted)", marginTop: 3 }}>Rated {topPlayer.ratings.length}x &middot; avg {topPlayer.avg.toFixed(1)}</div>
                </div>
                <div style={{ padding: "6px 14px", borderRadius: 10, background: ratingColor(topPlayer.avg).bg, color: "#fff", fontSize: 18, fontWeight: 800 }}>{topPlayer.avg.toFixed(1)}</div>
              </div>
            </>)}
            {teamList.length>0 && (<>
              <SectionTitle>Teams Most Watched</SectionTitle>
              <div style={{ display:"flex", flexDirection:"column", gap:8 }}>
                {teamList.slice(0,5).map(t=><TeamChip key={t.team} team={t.team} count={t.count} avg={t.avg}/>)}
              </div>
            </>)}
            <SectionTitle>Recent Activity</SectionTitle>
            <div style={{ display:"flex", flexDirection:"column", gap:8 }}>
              {logs.slice(0,3).map((log,i)=>{
                const avg=getAvg(Object.fromEntries(Object.entries(log.ratings||{}).map(([k,v])=>[k,Number(v)])));
                const rc=ratingColor(avg);
                return (
                  <div key={i} onClick={()=>handleViewBoard(log)} style={{ display:"flex", alignItems:"center", gap:12, background:"var(--bg-card-grad)", border:"1px solid var(--border)", borderRadius:14, padding:"12px 14px", cursor:"pointer", boxShadow: "var(--shadow-card)" }}>
                    <TeamBadge teamName={log.team} size={28}/>
                    <div style={{ flex:1 }}>
                      <div style={{ fontSize:11, fontWeight:700, color:"var(--text-primary)" }}>{resolveMatchName(log)}</div>
                      <div style={{ fontSize:9, color:"var(--text-muted)", marginTop:2 }}>{log.date?new Date(log.date).toLocaleDateString("en-US",{month:"short",day:"numeric"}):""}</div>
                    </div>
                    <div style={{ padding:"3px 8px", borderRadius:6, background:rc.bg, color:rc.text, fontSize:11, fontWeight:800 }}>{avg>0?avg.toFixed(1):"-"}</div>
                  </div>
                );
              })}
            </div>
          </div>
        ))}

        {tab==="matches" && (logs.length===0 ? <EmptyState emoji="🥊" text="No matches logged yet"/> : (
          <div style={{ marginTop:20, display:"flex", flexDirection:"column", gap:12 }}>
            {!selectedLog ? (
               logs.map((log,i)=><MatchCard key={log.id+"-"+i} log={log} onViewBoard={()=>handleViewBoard(log)} onShowDetail={() => setSelectedLog(log)} />)
            ) : (
              <div style={{ animation: "fadeIn 0.3s ease-out" }}>
                <button onClick={() => setSelectedLog(null)} style={{ background:"none", border:"none", color:"var(--accent)", fontSize:11, fontWeight:800, textTransform:"uppercase", marginBottom:16, cursor:"pointer", display:"flex", alignItems:"center", gap:6 }}>
                   <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3"><path d="M19 12H5M12 19l-7-7 7-7"/></svg>
                   Back to list
                </button>
                <div style={{ background:"var(--bg-card-grad)", border:"1px solid var(--accent-border)", borderRadius:24, padding:"24px", boxShadow: "var(--shadow-card)" }}>
                   <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:20 }}>
                      <div>
                         <div style={{ fontSize:10, fontWeight:700, color:"var(--accent)", textTransform:"uppercase", letterSpacing:"0.1em" }}>Rating Breakdown</div>
                         <h2 style={{ fontSize:22, fontWeight:900, color:"var(--text-primary)", margin:0 }}>{resolveMatchName(selectedLog)}</h2>
                      </div>
                      <div style={{ textAlign:"right" }}>
                         <div style={{ fontSize:24, fontWeight:900, color:ratingColor(getAvg(Object.fromEntries(Object.entries(selectedLog.ratings||{}).map(([k,v])=>[k,Number(v)])))).bg }}>{getAvg(Object.fromEntries(Object.entries(selectedLog.ratings||{}).map(([k,v])=>[k,Number(v)]))).toFixed(1)}</div>
                         <div style={{ fontSize:10, fontWeight:800, color:"rgb(var(--fg) / 0.2)", textTransform:"uppercase" }}>Match Avg</div>
                      </div>
                   </div>

                   <SectionTitle>Player Ratings</SectionTitle>
                   <div style={{ display:"flex", flexDirection:"column", gap:2 }}>
                      {Object.entries(selectedLog.ratings || {})
                        .filter(([_,v]) => Number(v) > 0)
                        .sort((a,b) => Number(b[1]) - Number(a[1]))
                        .map(([name, rating]) => (
                        <div key={name} style={{ display:"flex", justifyContent:"space-between", alignItems:"center", padding:"12px 0", borderBottom:"1px solid rgb(var(--fg) / 0.04)" }}>
                           <span style={{ fontSize:13, fontWeight:700, color:"var(--text-primary)" }}>{name}</span>
                           <span style={{ fontSize:14, fontWeight:900, color:ratingColor(Number(rating)).bg }}>{Number(rating).toFixed(1)}</span>
                        </div>
                      ))}
                   </div>

                   {selectedLog.review && (
                     <div style={{ marginTop:24 }}>
                        <SectionTitle>Your Expert Review</SectionTitle>
                        <div style={{ fontStyle:"italic", color:"rgb(var(--fg) / 0.7)", fontSize:14, lineHeight:1.6, background:"rgb(var(--fg) / 0.03)", padding:16, borderRadius:16, border:"1px solid var(--border)" }}>
                           "{selectedLog.review}"
                        </div>
                     </div>
                   )}

                   <button onClick={() => handleViewBoard(selectedLog)} style={{ width:"100%", marginTop:32, padding:"16px", background:"var(--accent)", border:"none", borderRadius:14, color:"var(--on-accent)", fontSize:12, fontWeight:900, textTransform:"uppercase", letterSpacing:"0.1em", cursor:"pointer", boxShadow: "var(--shadow-accent)" }}>
                      Share Board →
                   </button>
                </div>
              </div>
            )}
          </div>
        ))}

        {tab==="players" && (playerList.length===0 ? <EmptyState emoji="👤" text="No players rated yet" sub="Rate players in a match to track them here"/> : (
          <div style={{ marginTop:20 }}>
            <div style={{ fontSize:9, color:"rgb(var(--fg) / 0.25)", marginBottom:16 }}>{playerList.length} players rated across {logs.length} matches</div>
            {playerList.map((p,i)=><PlayerStatRow key={p.name} name={p.name} ratings={p.ratings} rank={i+1}/>)}
          </div>
        ))}

        {tab === "settings" && (
          <div style={{ marginTop: 24 }}>
            <SectionTitle>Appearance</SectionTitle>
            <div style={{ fontSize: 11, color: "var(--text-muted)", marginBottom: 12 }}>
              System follows your device. Your team colour works in both.
            </div>
            <div style={{ display: "flex", gap: 8, marginBottom: 28 }}>
              {(["system", "light", "dark"] as ThemeChoice[]).map(c => {
                const on = themeChoice === c;
                return (
                  <button
                    key={c}
                    onClick={() => { setThemeChoice(c); setThemeChoiceState(c); }}
                    style={{
                      flex: 1, padding: "12px 0", borderRadius: 14, cursor: "pointer",
                      fontSize: 12, fontWeight: 700, textTransform: "capitalize",
                      border: on ? "1px solid var(--accent)" : "1px solid var(--border)",
                      background: on ? "var(--accent)" : "var(--bg-card)",
                      color: on ? "var(--on-accent)" : "var(--text-secondary)",
                    }}
                  >{c}</button>
                );
              })}
            </div>
            <SectionTitle>Supported Team (Theme)</SectionTitle>
            <div style={{ fontSize: 11, color: "var(--text-muted)", marginBottom: 16 }}>
              Select your team to personalize SLEDGD with their colors.
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 10 }}>
              {TEAMS.map(t => (
                <button
                  key={t.code}
                  onClick={() => handleSetFavTeam(t.code)}
                  style={{
                    padding: "16px 8px 12px", borderRadius: 16, cursor: "pointer",
                    background: favTeam === t.code ? "var(--accent-dim)" : "var(--bg-surface)",
                    border: `1.5px solid ${favTeam === t.code ? "var(--accent)" : "rgb(var(--fg) / 0.06)"}`,
                    display: "flex", flexDirection: "column", alignItems: "center", gap: 8,
                    transition: "all 0.2s cubic-bezier(0.4, 0, 0.2, 1)",
                    transform: favTeam === t.code ? "scale(1.05)" : "scale(1)",
                    boxShadow: favTeam === t.code ? "var(--shadow-accent)" : "none",
                  }}
                >
                  <TeamBadge teamName={t.code} size={36} />
                  <span style={{ fontSize: 10, fontWeight: 900, color: favTeam === t.code ? "var(--accent)" : "var(--text-muted)", letterSpacing: "0.08em" }}>{t.code}</span>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Account + legal */}
        <div style={{ marginTop: 32, display: "flex", flexDirection: "column", alignItems: "center", gap: 14 }}>
          {isLoggedIn() ? (
            <button onClick={() => { clearSession(); navigate("/"); }} style={{ padding: "10px 28px", background: "transparent", border: "1px solid var(--border-strong)", borderRadius: 100, color: "var(--text-muted)", fontSize: 11, fontWeight: 800, cursor: "pointer", textTransform: "uppercase", letterSpacing: "0.1em" }}>Log out</button>
          ) : (
            <button onClick={() => navigate("/")} style={{ padding: "10px 28px", background: "var(--accent)", border: "none", borderRadius: 100, color: "var(--on-accent)", fontSize: 11, fontWeight: 800, cursor: "pointer", textTransform: "uppercase", letterSpacing: "0.1em" }}>Log in / Sign up</button>
          )}
          <div style={{ display: "flex", gap: 16, fontSize: 11 }}>
            <a href="/privacy" style={{ color: "var(--text-muted)" }}>Privacy</a>
            <a href="/terms" style={{ color: "var(--text-muted)" }}>Terms</a>
            <a href="/insights" style={{ color: "var(--text-muted)" }}>Fan Pulse</a>
          </div>
        </div>

      </div>
      <BottomNav active="profile" />
    </div>
  );
}
