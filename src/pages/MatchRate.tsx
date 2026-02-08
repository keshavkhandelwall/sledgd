import { useParams, useNavigate } from "react-router-dom"
import { useState } from "react"

function MatchRate() {
  const { id } = useParams()
  const navigate = useNavigate()

  const [rating, setRating] = useState<number | null>(null)
  const [review, setReview] = useState("")

  function handleContinue() {
    if (!rating) {
      alert("Please rate the match before continuing")
      return
    }

    navigate(`/team/${id}`)
  }

  return (
    <div className="min-h-screen bg-[#0B0B0C] text-white p-6">
      <div className="max-w-2xl mx-auto">
        <h1 className="text-4xl font-extrabold uppercase tracking-tight mb-2" style={{ letterSpacing: '-0.02em', fontWeight: 800 }}>Rate Match</h1>
        <p className="text-zinc-500 text-sm mb-12 font-medium" style={{ fontWeight: 500 }}>Match ID: {id}</p>

        <div className="bg-gradient-to-br from-[#111111] to-[#0f0f0f] p-10 rounded-2xl border border-white/[0.06] shadow-lg mb-8">
          <h3 className="text-lg font-extrabold mb-8 uppercase tracking-tight" style={{ fontWeight: 800 }}>How was the match?</h3>

          <div className="flex gap-4 mb-8">
            {[1, 2, 3, 4, 5].map(star => (
              <button
                key={star}
                onClick={() => setRating(star)}
                className={`text-5xl transition-all transform hover:scale-110 ${
                  rating && rating >= star ? 'text-[#E36F47]' : 'text-zinc-800 hover:text-zinc-700'
                }`}
              >
                ★
              </button>
            ))}
          </div>

          {rating && (
            <p className="text-zinc-400 font-semibold mb-6" style={{ fontWeight: 600 }}>
              You rated this match: <span className="text-[#E36F47]">{rating}</span> stars
            </p>
          )}
        </div>

        <div className="bg-gradient-to-br from-[#111111] to-[#0f0f0f] p-10 rounded-2xl border border-white/[0.06] shadow-lg mb-8">
          <h4 className="text-sm font-extrabold mb-4 uppercase tracking-tight" style={{ fontWeight: 800 }}>Write a short review (optional)</h4>
          <textarea
            placeholder="What did you think about the match?"
            value={review}
            onChange={e => setReview(e.target.value)}
            className="w-full bg-black/50 border border-white/[0.08] p-6 rounded-xl h-32 focus:border-[#E36F47] outline-none transition-all text-white placeholder-zinc-600 font-medium"
          />
        </div>

        <button
          onClick={handleContinue}
          disabled={!rating}
          className="w-full bg-gradient-to-r from-[#E36F47] to-[#D85A35] py-5 rounded-xl font-extrabold uppercase tracking-wider hover:from-[#F07A53] hover:to-[#E36F47] active:scale-[0.98] transition-all disabled:opacity-50 disabled:cursor-not-allowed shadow-lg text-white"
          style={{ fontWeight: 800, letterSpacing: '0.1em' }}
        >
          Continue
        </button>
      </div>
    </div>
  )
}

export default MatchRate

