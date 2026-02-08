import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { fetchMatches } from "../services/cricketApi";

function Home() {
  const [finishedMatches, setFinishedMatches] = useState<any[]>([]);
  const [upcomingMatches, setUpcomingMatches] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    async function getMatches() {
      try {
        const data = await fetchMatches();
        const now = new Date();

        // 1. Agar API data bhej rahi hai toh use filter karo, warna fallback dalo
        let allMatches = data.length > 0 ? data : [
          { id: "ind-nz-5th-t20", name: "India vs New Zealand - 5th T20I", date: "2026-02-01", status: "India won by 15 runs", matchEnded: 1 },
          { id: "ind-sa-warmup", name: "India vs South Africa (Warm-up)", date: "2026-02-04", status: "Starts Tomorrow 7 PM", matchEnded: 0 },
          { id: "ind-usa-wc", name: "India vs USA (WC Group A)", date: "2026-02-07", status: "Upcoming", matchEnded: 0 }
        ];

        // 2. Split matches date-wise
        const finished = allMatches.filter((m: any) => new Date(m.date) < now || m.matchEnded === 1);
        const upcoming = allMatches.filter((m: any) => new Date(m.date) >= now && m.matchEnded === 0);

        setFinishedMatches(finished);
        setUpcomingMatches(upcoming);
      } catch (err) {
        console.error("Fetch error:", err);
      } finally {
        setLoading(false);
      }
    }
    getMatches();
  }, []);

  if (loading) return <div className="h-screen bg-[#0B0B0C] flex items-center justify-center text-[#E36F47] font-extrabold" style={{ fontWeight: 800 }}>LOADING FIXTURES...</div>

  return (
    <div className="min-h-screen bg-[#0B0B0C] text-[#EDEDED] p-8">
      <header className="mb-12 border-b border-white/[0.03] pb-6">
        <h1 className="text-4xl font-extrabold uppercase tracking-tight" style={{ letterSpacing: '-0.02em', fontWeight: 800 }}>
          Stumpd <span className="text-xs text-[#E36F47] ml-2 tracking-wider font-semibold" style={{ fontWeight: 600 }}>World Cup 2026</span>
        </h1>
      </header>

      {/* UPCOMING SECTION */}
      <section className="mb-16">
        <h2 className="text-[11px] tracking-[0.4em] text-[#E36F47] font-extrabold mb-8 uppercase" style={{ fontWeight: 800 }}>Road to World Cup</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {upcomingMatches.map((m, i) => (
            <div key={i} className="bg-gradient-to-br from-[#111111] to-[#0f0f0f] p-8 border border-white/[0.06] relative overflow-hidden group rounded-2xl hover:border-[#E36F47]/30 transition-all">
              <div className="absolute top-0 right-0 p-2 bg-zinc-800 text-[8px] font-extrabold uppercase tracking-tighter rounded-bl-lg" style={{ fontWeight: 800 }}>Upcoming</div>
              <p className="text-[9px] text-zinc-500 mb-2 uppercase tracking-wider font-semibold" style={{ fontWeight: 600 }}>{new Date(m.date).toDateString()}</p>
              <h3 className="text-2xl font-extrabold group-hover:text-[#E36F47] transition-colors tracking-tight" style={{ fontWeight: 800, letterSpacing: '-0.01em' }}>{m.name}</h3>
              <p className="text-xs text-zinc-400 mt-4 font-semibold uppercase tracking-wider" style={{ fontWeight: 600 }}>{m.status}</p>
            </div>
          ))}
        </div>
      </section>

      {/* FINISHED SECTION - Clickable for Rating */}
      <section>
        <h2 className="text-[11px] tracking-[0.4em] text-zinc-500 font-extrabold mb-8 uppercase" style={{ fontWeight: 800 }}>Recent Glory</h2>
        <div className="space-y-4">
          {finishedMatches.map((m, i) => (
            <div 
              key={i} 
              onClick={() => navigate(`/rate/${m.id}`)}
              className="flex justify-between items-center p-6 bg-gradient-to-r from-[#111111]/50 to-[#0f0f0f]/50 border-l-2 border-zinc-800 cursor-pointer hover:border-[#E36F47] hover:bg-gradient-to-r hover:from-[#1A1A1A] hover:to-[#151515] transition-all group rounded-r-xl"
            >
              <div>
                <h4 className="font-extrabold text-lg group-hover:text-[#E36F47] transition-colors tracking-tight" style={{ fontWeight: 800, letterSpacing: '-0.01em' }}>{m.name}</h4>
                <p className="text-xs text-zinc-500 font-semibold mt-1" style={{ fontWeight: 600 }}>{m.status}</p>
              </div>
              <span className="text-[10px] font-extrabold text-[#E36F47] uppercase tracking-wider opacity-0 group-hover:opacity-100 transition-opacity" style={{ fontWeight: 800 }}>Rate Match →</span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

export default Home;