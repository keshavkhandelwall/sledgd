import { BrowserRouter, Routes, Route } from "react-router-dom";
import Landing from "./pages/Landing";
import Home from "./pages/Home";
import MatchDetail from "./pages/MatchDetail";
import TeamSelect from "./pages/TeamSelect";
import PlayerRate from "./pages/PlayerRate";
import Share from "./pages/Share";
import Profile from "./pages/Profile";

function App() {
  return (
    <BrowserRouter>
      <Routes>
        {/* Auth */}
        <Route path="/" element={<Landing />} />

        {/* Main flow */}
        <Route path="/home" element={<Home />} />

        {/* Match detail → star rate + see scorecard */}
        <Route path="/rate/:id" element={<MatchDetail />} />

        {/* Pick which team to rate players for */}
        <Route path="/team/:id" element={<TeamSelect />} />

        {/* Rate individual players — /players/:matchId/:teamId */}
        <Route path="/players/:id/:teamId" element={<PlayerRate />} />

        {/* Share card after finalizing */}
        <Route path="/share/:id" element={<Share />} />

        {/* User profile & activity */}
        <Route path="/profile" element={<Profile />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
