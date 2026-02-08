import { BrowserRouter, Routes, Route, useNavigate } from "react-router-dom"
import Landing from "./pages/Landing"
import Home from "./pages/Home"
import MatchRate from "./pages/MatchRate"
import TeamSelect from "./pages/TeamSelect"
import PlayerRate from "./pages/PlayerRate"
import Share from "./pages/Share"
import MatchDetail from "./pages/MatchDetail";
import Profile from "./pages/Profile";

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/home" element={<Home />} />
        <Route path="/match/:id" element={<MatchRate />} />
        <Route path="/team/:id" element={<TeamSelect />} />
        <Route path="/players/:id/:teamId" element={<PlayerRate />} />
        <Route path="/share/:id" element={<Share />} />
        <Route path="/rate/:id" element={<MatchDetail/>} />
        <Route path="/profile" element={<Profile />} />
      </Routes>
      <BottomNav />
    </BrowserRouter>
  )
}
function BottomNav() {
  const navigate = useNavigate();
  return (
    <div className="fixed bottom-0 left-0 right-0 bg-[#0B0B0C]/80 backdrop-blur-xl border-t border-white/5 p-4 flex justify-around items-center z-[200]">
      <button onClick={() => navigate('/')} className="flex flex-col items-center gap-1">
        <div className="w-1 h-1 rounded-full bg-[#E36F47]"></div>
        <span className="text-[9px] font-black uppercase tracking-tighter text-white">Matches</span>
      </button>
      <button onClick={() => navigate('/profile')} className="flex flex-col items-center gap-1 opacity-40 hover:opacity-100 transition-opacity">
        <span className="text-[9px] font-black uppercase tracking-tighter text-white">My Dugout</span>
      </button>
    </div>
  )
}

export default App
