import { useParams, useNavigate } from "react-router-dom";

function TeamSelect() {
  const { id } = useParams(); // Match ID URL se
  const navigate = useNavigate();

  const handleTeamClick = (teamId: string) => {
    // Ye user ko aapke Tactical Lineup Grid par le jayega
    navigate(`/players/${id}/${teamId}`);
  };

  return (
    <div className="min-h-screen bg-[#0B0B0C] text-white flex flex-col items-center justify-center p-6">
      <h1 className="text-4xl font-extrabold uppercase tracking-tight mb-2" style={{ letterSpacing: '-0.02em', fontWeight: 800 }}>Select Team</h1>
      <p className="text-zinc-500 text-[11px] tracking-[0.4em] uppercase mb-12 font-semibold" style={{ fontWeight: 600 }}>Who's performance are you rating?</p>

      <div className="flex flex-col md:flex-row gap-8 w-full max-w-2xl">
        {/* NEW ZEALAND CARD */}
        <button
          onClick={() => handleTeamClick("nz")}
          className="flex-1 bg-gradient-to-br from-[#111111] to-[#0f0f0f] border border-white/[0.06] p-12 rounded-2xl hover:border-[#E36F47]/50 hover:scale-[1.02] transition-all group shadow-lg hover:shadow-xl"
        >
          <div className="text-4xl mb-4 group-hover:scale-110 transition-transform">🇳🇿</div>
          <h2 className="text-2xl font-extrabold uppercase group-hover:text-[#E36F47] transition-colors tracking-tight" style={{ fontWeight: 800, letterSpacing: '-0.01em' }}>New Zealand</h2>
        </button>

        {/* INDIA CARD */}
        <button
          onClick={() => handleTeamClick("india")}
          className="flex-1 bg-gradient-to-br from-[#111111] to-[#0f0f0f] border border-white/[0.06] p-12 rounded-2xl hover:border-[#E36F47]/50 hover:scale-[1.02] transition-all group shadow-lg hover:shadow-xl"
        >
          <div className="text-4xl mb-4 group-hover:scale-110 transition-transform">🇮🇳</div>
          <h2 className="text-2xl font-extrabold uppercase group-hover:text-[#E36F47] transition-colors tracking-tight" style={{ fontWeight: 800, letterSpacing: '-0.01em' }}>India</h2>
        </button>
      </div>

      <button 
        onClick={() => navigate(-1)} 
        className="mt-12 text-zinc-600 text-[10px] font-extrabold tracking-wider uppercase hover:text-white transition-colors"
        style={{ fontWeight: 800, letterSpacing: '0.1em' }}
      >
        ← Back to Scorecard
      </button>
    </div>
  );
}

export default TeamSelect;