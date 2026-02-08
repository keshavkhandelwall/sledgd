import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { fetchMatches } from "../services/cricketApi";

function MatchDetail() {
  const { id } = useParams(); // URL se ID uthayega (e.g. ind-nz-5th-t20)
  const navigate = useNavigate();
  const [match, setMatch] = useState<any>(null);
  const [watched, setWatched] = useState(false);
  const [rating, setRating] = useState(0);
  const [review, setReview] = useState("");

  useEffect(() => {
    async function getMatchData() {
      const allMatches = await fetchMatches();
      // API data se match dhoondo, nahi toh fallback use karo
      const found = allMatches.find((m: any) => m.id === id) || {
        id: "ind-nz-5th-t20",
        name: "India vs New Zealand - 5th T20I",
        status: "India won by 15 runs",
        score: "IND 185/5 (20) vs NZ 170/9 (20)"
      };
      setMatch(found);
      
      // Check if already watched in LocalStorage
      const activity = JSON.parse(localStorage.getItem("activityBook") || "[]");
      if (activity.some((item: any) => item.id === id)) setWatched(true);
    }
    getMatchData();
  }, [id]);

  const handleMarkAsWatched = () => {
    const activity = JSON.parse(localStorage.getItem("activityBook") || "[]");
    if (!watched) {
      const newEntry = { id: match.id, name: match.name, date: new Date().toISOString() };
      localStorage.setItem("activityBook", JSON.stringify([...activity, newEntry]));
      setWatched(true);
    }
  };

  const proceedToPlayerRating = () => {
    // Rating aur review save karke aage badho
    localStorage.setItem(`review-${id}`, JSON.stringify({ rating, review }));
    navigate(`/team/${id}`); // Team choice page par bhejega
  };

  if (!match) return <div className="h-screen bg-[#0B0B0C] flex items-center justify-center text-white font-extrabold" style={{ fontWeight: 800 }}>LOADING...</div>;

  return (
    <div className="min-h-screen bg-[#0B0B0C] text-white p-6">
      {/* 1. Scorecard Section */}
      <div className="max-w-4xl mx-auto bg-gradient-to-br from-[#111111] to-[#0f0f0f] p-10 border border-white/[0.06] rounded-2xl mb-8 shadow-lg">
        <h1 className="text-4xl font-extrabold uppercase tracking-tight mb-4" style={{ letterSpacing: '-0.02em', fontWeight: 800 }}>{match.name}</h1>
        <p className="text-[#E36F47] font-extrabold text-xl mb-6 uppercase tracking-tight" style={{ fontWeight: 800 }}>{match.status}</p>
        <div className="bg-black/50 p-6 rounded-xl border border-white/[0.06] text-zinc-400 font-medium">
           {match.score || "Scorecard data updating from API..."}
        </div>
      </div>

      <div className="max-w-4xl mx-auto space-y-8">
        {/* 2. Watched Button */}
        <button 
          onClick={handleMarkAsWatched}
          className={`w-full py-5 rounded-xl font-extrabold uppercase tracking-wider transition-all ${
            watched 
              ? 'bg-gradient-to-r from-green-600 to-green-700 border-green-600 shadow-lg' 
              : 'bg-transparent border-2 border-white/[0.08] hover:border-[#E36F47]/50 hover:bg-white/[0.02]'
          }`}
          style={{ fontWeight: 800, letterSpacing: '0.1em' }}
        >
          {watched ? "✓ MATCH WATCHED" : "+ ADD TO ACTIVITY BOOK"}
        </button>

        {/* 3. Rating & Review Box */}
        <div className="bg-gradient-to-br from-[#111111] to-[#0f0f0f] p-10 rounded-2xl border border-white/[0.06] shadow-lg">
          <h3 className="text-sm font-extrabold text-zinc-500 uppercase tracking-[0.3em] mb-8" style={{ fontWeight: 800 }}>Your Verdict</h3>
          <div className="flex gap-4 mb-10">
            {[1, 2, 3, 4, 5].map((star) => (
              <button 
                key={star} 
                onClick={() => setRating(star)} 
                className={`text-5xl transition-all transform hover:scale-110 ${rating >= star ? 'text-[#E36F47]' : 'text-zinc-800 hover:text-zinc-700'}`}
              >
                ★
              </button>
            ))}
          </div>
          <textarea 
            onChange={(e) => setReview(e.target.value)}
            placeholder="What a thriller! Kohli's cover drive was the highlight..."
            className="w-full bg-black/50 border border-white/[0.08] p-6 rounded-xl h-40 focus:border-[#E36F47] outline-none transition-all text-white placeholder-zinc-600 font-medium"
          />
          <button 
            onClick={proceedToPlayerRating}
            disabled={rating === 0}
            className="w-full mt-8 bg-gradient-to-r from-[#E36F47] to-[#D85A35] py-5 font-extrabold uppercase tracking-wider hover:from-[#F07A53] hover:to-[#E36F47] active:scale-[0.98] transition-all disabled:opacity-50 disabled:cursor-not-allowed shadow-lg text-white"
            style={{ fontWeight: 800, letterSpacing: '0.1em' }}
          >
            NEXT: RATE PLAYERS →
          </button>
        </div>
      </div>
    </div>
  );
}

export default MatchDetail;