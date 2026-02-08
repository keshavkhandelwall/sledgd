import { useState } from "react";
import { useParams, useNavigate } from "react-router-dom";

function PlayerRate() {
  const { id, teamId } = useParams<{ id: string; teamId: string }>();
  const navigate = useNavigate();
  const [ratings, setRatings] = useState<any>({});
  const [activePlayer, setActivePlayer] = useState<string | null>(null);

  if (!id || !teamId) return null;

  const lineup: any = {
    openers: [
      { name: "A. Sharma", folder: "abhishek_sharma" }, 
      { name: "I.Kishan", folder: "ishan_kishann" }
    ],
    middle: [
      { name: "S.Dubey", folder: "shivam_dubey" }, 
      { name: "S.Yadav", folder: "suryakumar_yadav" }, 
      { name: "T.Verma", folder: "tilak_verma" }
    ],
    allrounders: [
      { name: "H. Pandya", folder: "hardik_pandya" }, 
      { name: "R.Singh", folder: "rinku_singh" }
    ],
    bowlers: [
      { name: "K. Yadav", folder: "kuldeeep_yadav" }, 
      { name: "V.Chakaravarthy", folder: "varun_chakaravarthy"}, 
      { name: "M. Siraj", folder: "mohammed_siraj"}, 
      { name: "Arshdeep", folder: "arshdeep_singh"}
    ]
  };

  const handleFinalize = () => {
    if (Object.keys(ratings).length === 0) {
      alert("Please rate at least one player before finalizing!");
      return;
    }

    const matchLog = {
      id: id,
      team: teamId,
      ratings: ratings,
      date: new Date().toISOString(),
      matchName: `IND vs NZ - ${teamId.toUpperCase()}`
    };

    const existingLogs = JSON.parse(localStorage.getItem("loggedMatches") || "[]");
    const updatedLogs = [matchLog, ...existingLogs.filter((m: any) => m.id !== id)];
    localStorage.setItem("loggedMatches", JSON.stringify(updatedLogs));
    navigate(`/share/${id}`);
  };

  const getRatingColor = (score: number) => {
    if (score === 0) return "bg-zinc-800";
    if (score >= 9.0) return "bg-[#003FD1]";
    if (score >= 7.0) return "bg-[#81B622]";
    if (score >= 5.0) return "bg-[#F5C518] text-black";
    return "bg-[#FF3B30]";
  };

  return (
    <div className="min-h-screen bg-[#0B0B0C] text-white p-4 flex flex-col items-center overflow-hidden">
      <header className="w-full max-w-xl py-10 border-b border-white/[0.03] mb-12 text-center">
        <h1 className="text-4xl font-extrabold uppercase tracking-[-0.02em] mb-2" style={{ letterSpacing: '-0.03em', fontWeight: 800 }}>
          Tactical Board
        </h1>
        <p className="text-[11px] text-[#E36F47] font-semibold tracking-[0.4em] uppercase mt-3 opacity-90">{teamId} Performance</p>
      </header>

      <div className="relative w-full max-w-xl aspect-[2/3] rounded-[56px] border-2 border-white/[0.08] p-1">
        <div className="relative w-full h-full bg-gradient-to-b from-[#0e0e0f] to-[#0a0a0b] rounded-[52px] border border-white/[0.06] overflow-hidden shadow-[0_0_60px_rgba(0,0,0,0.8)] backdrop-blur-sm">
          <div className="absolute inset-x-14 top-[12%] bottom-[12%] pointer-events-none">
            <div className="absolute inset-x-8 top-0 bottom-0 border-l border-r border-white/[0.08]"></div>
          </div>

          <div className="relative h-full z-10 flex flex-col justify-around py-16 px-6">
            {Object.keys(lineup).map((row) => (
              <div key={row} className="flex justify-around px-3">
                {lineup[row].map((p: any) => (
                  <PlayerNode 
                    key={p.name} 
                    p={p} 
                    rating={ratings[p.name] || 0} 
                    badgeColor={getRatingColor(Number(ratings[p.name] || 0))}
                    isActive={activePlayer === p.name}
                    onClick={() => setActivePlayer(p.name)} 
                  />
                ))}
              </div>
            ))}
          </div>
        </div>
      </div>

      {activePlayer && (
        <div className="fixed bottom-0 left-0 right-0 bg-gradient-to-t from-[#111111] to-[#0f0f0f] border-t border-white/[0.08] p-8 z-[100] rounded-t-[44px] shadow-[0_-25px_60px_rgba(0,0,0,0.7)] backdrop-blur-xl">
          <div className="max-w-xl mx-auto">
            <div className="flex justify-between items-center mb-8">
              <h3 className="text-2xl font-extrabold uppercase tracking-tight" style={{ fontWeight: 800 }}>{activePlayer}</h3>
              <span className={`text-3xl font-extrabold px-5 py-2 rounded-xl ${getRatingColor(Number(ratings[activePlayer] || 0))} shadow-lg`} style={{ fontWeight: 800 }}>
                {ratings[activePlayer] || "0.0"}
              </span>
            </div>
            <input 
              type="range" min="0" max="10" step="0.1" 
              value={ratings[activePlayer] || 0}
              onChange={(e) => setRatings({ ...ratings, [activePlayer]: e.target.value })}
              className="w-full h-2.5 bg-zinc-900 rounded-full appearance-none cursor-pointer mb-10 accent-[#E36F47]"
            />
            <button 
              onClick={() => setActivePlayer(null)} 
              className="w-full bg-white text-black py-5 rounded-2xl font-extrabold uppercase tracking-wider text-sm hover:bg-gray-100 transition-all shadow-lg"
              style={{ fontWeight: 800, letterSpacing: '0.1em' }}
            >
              Confirm Rating
            </button>
          </div>
        </div>
      )}

      <footer className="w-full max-w-xl mt-10 mb-6">
        <button 
          onClick={handleFinalize} 
          className="w-full bg-gradient-to-r from-[#E36F47] to-[#D85A35] py-6 rounded-2xl font-extrabold uppercase tracking-wider text-white shadow-lg"
          style={{ fontWeight: 800, letterSpacing: '0.1em' }}
        >
          Finalize & Share
        </button>
      </footer>
    </div>
  );
}

function PlayerNode({ p, rating, onClick, isActive, badgeColor }: any) {
  const [imgAttempt, setImgAttempt] = useState(0);
  const [useApiFallback, setUseApiFallback] = useState(false);

  // Saare paths .avif mein convert kar diye hain
  const paths = p.folder ? [
    `/images/${p.folder}.avif`, 
    `/images/${p.folder}/${p.folder}.avif`
  ] : [];
  
  const getAvatarUrl = (name: string) => {
    const cleanName = name.replace(/\./g, '').replace(/\s+/g, '+');
    return `https://ui-avatars.com/api/?name=${cleanName}&size=128&background=1a1a1a&color=fff&bold=true&format=png`;
  };

  const handleImageError = (e: any) => {
    if (imgAttempt < paths.length - 1) {
      setImgAttempt(prev => prev + 1);
      e.currentTarget.src = paths[imgAttempt + 1];
    } else if (!useApiFallback) {
      setUseApiFallback(true);
      e.currentTarget.src = getAvatarUrl(p.name);
    }
  };

  return (
    <div className="flex flex-col items-center group cursor-pointer" onClick={onClick}>
      <div className={`relative transition-all duration-500 ease-out ${isActive ? 'scale-[1.3]' : 'scale-100'}`}>
        <div 
          className={`relative w-20 h-20 md:w-24 md:h-24 rounded-full bg-zinc-950 flex items-center justify-center shadow-2xl transition-all duration-500 overflow-hidden ${
            isActive ? 'border-2 border-[#E36F47] ring-4 ring-[#E36F47]/20' : 'border border-white/[0.08]'
          }`}
        >
          <img 
            src={useApiFallback ? getAvatarUrl(p.name) : (paths[imgAttempt] || getAvatarUrl(p.name))} 
            alt={p.name} 
            className={`w-full h-full object-cover transition-all duration-500 ${isActive ? 'brightness-125 scale-110' : 'brightness-110'}`}
            onError={handleImageError}
          />
        </div>
        
        <div className={`absolute -top-2 -right-2 ${badgeColor} text-white text-xs font-extrabold px-2.5 py-1 rounded-lg border border-black/20 z-20`}>
          {rating || "0.0"}
        </div>
      </div>
      <p className={`text-[11px] font-bold uppercase mt-4 ${isActive ? 'text-[#E36F47]' : 'text-zinc-400'}`}>
        {p.name}
      </p>
    </div>
  );
}

export default PlayerRate;