import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";

function Profile() {
  const [logs, setLogs] = useState<any[]>([]);
  const navigate = useNavigate();

  useEffect(() => {
    // LocalStorage se saved matches uthao
    const saved = JSON.parse(localStorage.getItem("loggedMatches") || "[]");
    setLogs(saved);
  }, []);

  // Utility to compute the highest-rated player for a match
  const getMVP = (playerRatings: Record<string, number | string> | undefined): [string, number] | null => {
    if (!playerRatings) return null;
    const entries = Object.entries(playerRatings) as [string, number | string][];
    if (entries.length === 0) return null;

    const best = entries.reduce((prev, current) =>
      Number(prev[1]) > Number(current[1]) ? prev : current
    );

    return [best[0], Number(best[1])];
  };
  
  return (
    <div className="min-h-screen bg-[#0B0B0C] text-white p-6">
      {/* Profile Header */}
      <header className="mb-12 border-b border-white/[0.03] pb-10 flex items-center gap-6">
        <div className="w-20 h-20 rounded-full bg-gradient-to-tr from-[#E36F47] to-orange-300 flex items-center justify-center text-3xl font-extrabold shadow-lg shadow-[#E36F47]/20" style={{ fontWeight: 800 }}>U</div>
        <div>
          <h1 className="text-4xl font-extrabold uppercase tracking-tight" style={{ letterSpacing: '-0.02em', fontWeight: 800 }}>User Profile</h1>
          <p className="text-xs text-zinc-500 font-semibold tracking-[0.3em] uppercase mt-1" style={{ fontWeight: 600 }}>{logs.length} Matches Logged</p>
        </div>
      </header>

      {/* Tabs Menu */}
      <div className="flex gap-8 mb-8 border-b border-white/[0.03] pb-4">
        <button className="text-[#E36F47] font-extrabold tracking-wider text-[10px] uppercase" style={{ fontWeight: 800, letterSpacing: '0.1em' }}>Logged Matches</button>
        <button className="text-zinc-600 font-extrabold tracking-wider text-[10px] uppercase cursor-not-allowed" style={{ fontWeight: 800, letterSpacing: '0.1em' }}>Watchlist</button>
      </div>

      {/* Logged Matches Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {logs.map((log: any) => (
          <div 
            key={log.id}
            onClick={() => navigate(`/players/${log.id}/${log.team}`)}
            className="bg-gradient-to-br from-[#111111] to-[#0f0f0f] p-6 rounded-2xl border border-white/[0.06] hover:border-[#E36F47]/50 transition-all cursor-pointer group shadow-lg hover:shadow-xl"
          >
            {(() => {
              const mvp = getMVP(log.ratings);
              return (
                mvp && (
                  <div className="mt-4 flex items-center gap-2">
                    <span className="text-[8px] font-extrabold text-[#E36F47] uppercase tracking-wider" style={{ fontWeight: 800 }}>
                      Your MVP:
                    </span>
                    <span className="text-[10px] font-semibold text-white uppercase" style={{ fontWeight: 600 }}>{mvp[0]}</span>
                    <span className="text-[10px] font-extrabold text-[#81B622] ml-auto" style={{ fontWeight: 800 }}>{mvp[1]}</span>
                  </div>
                )
              );
            })()}
            <div className="flex justify-between items-start mt-4">
              <div>
                <p className="text-[9px] text-zinc-600 font-semibold uppercase mb-1 tracking-wider" style={{ fontWeight: 600 }}>{new Date(log.date).toDateString()}</p>
                <h3 className="text-lg font-extrabold uppercase group-hover:text-[#E36F47] transition-colors tracking-tight" style={{ fontWeight: 800, letterSpacing: '-0.01em' }}>{log.matchName}</h3>
                <p className="text-[10px] text-zinc-500 mt-2 font-semibold uppercase tracking-wider" style={{ fontWeight: 600 }}>Team: {log.team}</p>
              </div>
              <div className="bg-[#1A1A1A] p-3 rounded-xl border border-white/5 text-[10px] font-extrabold text-[#81B622]" style={{ fontWeight: 800 }}>
                VIEW BOARD
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export default Profile;