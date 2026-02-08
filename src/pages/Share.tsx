import { useRef, useState } from "react";
import html2canvas from "html2canvas";
import { useParams, useNavigate } from "react-router-dom";

function Share() {
  const { id } = useParams();
  const navigate = useNavigate();
  const cardRef = useRef(null);

  const allLogs = JSON.parse(localStorage.getItem("loggedMatches") || "[]");
  const currentMatch = allLogs.find((m: any) => m.id === id) || { ratings: {}, team: "India" };

  const lineup: any = {
    openers: [
      { name: "A. Sharma", folder: "abhishek_sharma" }, 
      { name: "S. Samson", folder: "sanju_samson" }
    ],
    middle: [
      { name: "I.Kishan", folder: "ishan_kishann" }, 
      { name: "S.Yadav", folder: "suryakumar_yadav" }, 
      { name: "T.Verma", folder: "tilak_verma" }
    ],
    allrounders: [
      { name: "H. Pandya", folder: "hardik_pandya" }, 
      { name: "S.Dubey", folder: "shivam_dubey" }
    ],
    bowlers: [
      { name: "K. Yadav", folder: "kuldeeep_yadav" }, 
      { name: "V.Chakaravarthy", folder: "varun_chakaravarthy"}, 
      { name: "M. Siraj", folder: "mohammed_siraj"}, 
      { name: "Arshdeep", folder: "arshdeep_singh"}
    ]
  };

  const getBadgeColor = (score: number) => {
    if (score === 0) return "bg-zinc-800";
    if (score >= 9.0) return "bg-[#003FD1]";
    if (score >= 7.0) return "bg-[#81B622]";
    if (score >= 5.0) return "bg-[#F5C518] text-black";
    return "bg-[#FF3B30]";
  };

  const downloadCard = async () => {
    if (cardRef.current) {
      // 1. Image Generate karo
      const canvas = await html2canvas(cardRef.current, { 
        backgroundColor: "#0B0B0C", 
        scale: 3, // High quality for Insta
        useCORS: true 
      });
      
      const imageData = canvas.toDataURL("image/png");
      const link = document.createElement("a");
      link.download = `stumpd-analysis-${id}.png`;
      link.href = imageData;
      link.click();
  
      // 2. User ko batao aur Instagram open karo
      setTimeout(() => {
        if (window.confirm("Analysis downloaded! Open Instagram to share as Story?")) {
          // Instagram Stories deep link
          window.location.href = "instagram://camera"; 
        }
      }, 1000);
    }
  };

  return (
    <div className="min-h-screen bg-[#0B0B0C] p-4 flex flex-col items-center justify-start overflow-y-auto">
      
      {/* WRAPPER: Scale down for smaller screens */}
      <div className="scale-[0.85] md:scale-100 origin-top mt-4 shadow-2xl">
        {/* Cricket Boundary - Outer Border */}
        <div className="w-[360px] h-[640px] rounded-[44px] border-2 border-white/[0.08] p-1">
          <div 
            ref={cardRef}
            className="w-full h-full bg-[#0B0B0C] relative flex flex-col overflow-hidden rounded-[40px] border border-white/10"
          >
            <div className="absolute top-0 left-0 w-full h-1/2 bg-gradient-to-b from-[#E36F47]/10 to-transparent pointer-events-none"></div>

            {/* HEADER */}
            <div className="pt-10 px-8 z-20">
              <h4 className="text-[9px] font-extrabold text-[#E36F47] tracking-[0.5em] uppercase opacity-90" style={{ fontWeight: 800 }}>Tactical Analysis</h4>
              <h2 className="text-3xl font-extrabold uppercase tracking-tight mt-1 leading-none" style={{ letterSpacing: '-0.02em', fontWeight: 800 }}>INDIA VS NZ</h2>
              <div className="h-1 w-10 bg-[#E36F47] mt-3"></div>
            </div>

            {/* PITCH AREA */}
            <div className="flex-1 mt-4 relative px-4 mb-2">
              <div className="h-full w-full bg-gradient-to-b from-[#0e0e0f] to-[#0a0a0b] rounded-[32px] border border-white/5 relative overflow-hidden">
                <div className="absolute inset-0 bg-gradient-to-br from-white/[0.01] via-transparent to-white/[0.01] pointer-events-none"></div>
                
                {/* Cricket Pitch Markings - Minimalist Design */}
                <div className="absolute inset-x-8 top-[10%] bottom-[10%] pointer-events-none">
                  {/* Main pitch rectangle */}
                  <div className="absolute inset-x-4 top-0 bottom-0 border-l border-r border-white/[0.08]"></div>
                  
                  {/* Top crease (batting crease) */}
                  <div className="absolute top-[8%] inset-x-4">
                    <div className="h-[1px] bg-white/[0.12]"></div>
                    {/* Return crease lines */}
                    <div className="absolute -left-3 top-0 w-3 h-[1px] bg-white/[0.08]"></div>
                    <div className="absolute -right-3 top-0 w-3 h-[1px] bg-white/[0.08]"></div>
                  </div>
                  
                  {/* Bottom crease (batting crease) */}
                  <div className="absolute bottom-[8%] inset-x-4">
                    <div className="h-[1px] bg-white/[0.12]"></div>
                    {/* Return crease lines */}
                    <div className="absolute -left-3 top-0 w-3 h-[1px] bg-white/[0.08]"></div>
                    <div className="absolute -right-3 top-0 w-3 h-[1px] bg-white/[0.08]"></div>
                  </div>
                  
                  {/* Top Wicket Structure */}
                  <div className="absolute top-[8%] left-1/2 -translate-x-1/2 -translate-y-1/2">
                    {/* Bails (horizontal line on top) */}
                    <div className="absolute top-0 left-1/2 -translate-x-1/2 w-6 h-[1px] bg-white/[0.2]"></div>
                    {/* Three stumps (vertical lines) */}
                    <div className="absolute top-[1px] left-1/2 -translate-x-1/2 flex gap-1">
                      <div className="w-[1px] h-3 bg-white/[0.15]"></div>
                      <div className="w-[1px] h-3 bg-white/[0.15]"></div>
                      <div className="w-[1px] h-3 bg-white/[0.15]"></div>
                    </div>
                  </div>
                  
                  {/* Bottom Wicket Structure */}
                  <div className="absolute bottom-[8%] left-1/2 -translate-x-1/2 translate-y-1/2">
                    {/* Bails (horizontal line on top) */}
                    <div className="absolute top-0 left-1/2 -translate-x-1/2 w-6 h-[1px] bg-white/[0.2]"></div>
                    {/* Three stumps (vertical lines) */}
                    <div className="absolute top-[1px] left-1/2 -translate-x-1/2 flex gap-1">
                      <div className="w-[1px] h-3 bg-white/[0.15]"></div>
                      <div className="w-[1px] h-3 bg-white/[0.15]"></div>
                      <div className="w-[1px] h-3 bg-white/[0.15]"></div>
                    </div>
                  </div>
                </div>
              
                <div className="relative h-full z-10 flex flex-col justify-around py-6">
                   {Object.keys(lineup).map((rowKey) => (
                     <div key={rowKey} className="flex justify-around px-2">
                       {lineup[rowKey].map((p: any) => {
                         const score = Number(currentMatch.ratings[p.name] || 0);
                         return (
                           <MiniPlayerNode 
                             key={p.name} 
                             name={p.name.split(' ').pop()} 
                             folder={p.folder}
                             rating={score.toFixed(1)} 
                             color={getBadgeColor(score)} 
                           />
                         );
                       })}
                     </div>
                   ))}
                </div>
              </div>
            </div>

            {/* FOOTER */}
            <div className="h-24 w-full px-10 flex justify-between items-center bg-black/40 z-30">
              <div>
                <p className="text-[8px] text-zinc-600 font-semibold uppercase tracking-widest" style={{ fontWeight: 600 }}>Rated By</p>
                <p className="text-xs font-extrabold uppercase text-white tracking-tight" style={{ fontWeight: 800 }}>@YOURPROFILE</p>
              </div>
              <div className="text-right">
                <p className="text-[10px] text-[#E36F47] font-extrabold tracking-tight" style={{ fontWeight: 800 }}>STUMPD.APP</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* BUTTONS */}
      <div className="mt-[-20px] pb-10 flex gap-3 w-full max-w-[340px] z-50">
        <button 
          onClick={() => navigate('/profile')} 
          className="flex-1 bg-zinc-900 text-white py-4 rounded-xl font-extrabold uppercase text-[10px] tracking-wider border border-white/5 hover:bg-zinc-800 active:scale-[0.98] transition-all"
          style={{ fontWeight: 800, letterSpacing: '0.1em' }}
        >
          Profile
        </button>
        <button 
          onClick={downloadCard} 
          className="flex-[2] bg-gradient-to-r from-[#E36F47] to-[#D85A35] py-4 rounded-xl font-extrabold uppercase tracking-wider shadow-lg hover:from-[#F07A53] hover:to-[#E36F47] active:scale-[0.98] transition-all text-white"
          style={{ fontWeight: 800, letterSpacing: '0.1em' }}
        >
          Download Story ↓
        </button>
      </div>
    </div>
  );
}


function MiniPlayerNode({ name, rating, color, folder }: any) {
  // Stable image selection based on player name
  const getStableImageNum = (playerName: string) => {
    let hash = 0;
    for (let i = 0; i < playerName.length; i++) {
      hash = ((hash << 5) - hash) + playerName.charCodeAt(i);
      hash = hash & hash;
    }
    return (Math.abs(hash) % 5) + 1;
  };
  
  const imageNum = getStableImageNum(name);
  const [imgAttempt, setImgAttempt] = useState(0);
  const paths = folder ? [
    `/images/${folder}.jpg`,
    `/images/${folder}/${folder}.jpg`,
    `/images/${folder}/${imageNum}.jpg`
  ] : [];
  
  // UI Avatars API as fallback
  const getAvatarUrl = (playerName: string) => {
    const cleanName = playerName.replace(/\./g, '').replace(/\s+/g, '+');
    return `https://ui-avatars.com/api/?name=${cleanName}&size=128&background=1a1a1a&color=fff&bold=true&format=png`;
  };
  
  const imgPath = paths[imgAttempt] || null;
  const [useApiFallback, setUseApiFallback] = useState(false);

  const handleImageError = (e: any) => {
    if (imgAttempt < paths.length - 1) {
      const nextAttempt = imgAttempt + 1;
      setImgAttempt(nextAttempt);
      e.currentTarget.src = paths[nextAttempt];
      return;
    }
    if (!useApiFallback) {
      setUseApiFallback(true);
      e.currentTarget.src = getAvatarUrl(name);
      return;
    }
    e.currentTarget.style.display = 'none';
    const parent = e.currentTarget.parentElement;
    if (parent && !parent.querySelector('span')) {
      const initial = name[0] || 'P';
      parent.innerHTML = `<span class="text-[8px] text-zinc-700 font-extrabold opacity-30 uppercase tracking-tighter" style="font-weight: 800">${initial}</span>`;
    }
  };

  return (
    <div className="flex flex-col items-center">
      <div className="relative">
        <div 
          className="w-10 h-10 rounded-full bg-gradient-to-br from-zinc-900 via-zinc-950 to-black border border-white/[0.08] flex items-center justify-center overflow-hidden shadow-[0_4px_16px_rgba(0,0,0,0.4)]"
          style={{
            boxShadow: '0 4px 16px rgba(0, 0, 0, 0.4), inset 0 1px 0 rgba(255, 255, 255, 0.05)'
          }}
        >
          <div className="absolute inset-0 bg-gradient-to-br from-white/[0.02] via-transparent to-black/30 pointer-events-none"></div>
          {(imgPath || useApiFallback) ? (
            <img 
              src={useApiFallback ? getAvatarUrl(name) : (imgPath || '')} 
              alt={name} 
              className="w-full h-full object-cover grayscale brightness-110"
              onError={handleImageError}
            />
          ) : (
            <div className="text-[8px] text-zinc-600 font-extrabold opacity-30 uppercase tracking-tighter" style={{ fontWeight: 800 }}>
              {name[0] || 'P'}
            </div>
          )}
        </div>
        <div 
          className={`absolute -top-1 -right-1 ${color} text-[8px] font-extrabold px-1.5 py-0.5 rounded-lg shadow-[0_2px_8px_rgba(0,0,0,0.3)] border border-black/20`}
          style={{ fontWeight: 800 }}
        >
          {rating}
        </div>
      </div>
      <span 
        className="text-[7px] font-semibold uppercase mt-1.5 text-zinc-400 tracking-tighter"
        style={{ fontWeight: 600, letterSpacing: '0.05em' }}
      >
        {name}
      </span>
    </div>
  );
}

export default Share;