import { BrowserRouter, Routes, Route } from "react-router-dom";
import Landing from "./pages/Landing";
import Home from "./pages/Home";
import MatchDetail from "./pages/MatchDetail";
import TeamSelect from "./pages/TeamSelect";
import PlayerRate from "./pages/PlayerRate";
import Share from "./pages/Share";
import Profile from "./pages/Profile";
import Onboarding from "./pages/Onboarding";  // ← NEW
import PlayerProfile from "./pages/PlayerProfile";
import Rankings from "./pages/Rankings";
import Feed from "./pages/Feed";
import MatchCentre from "./pages/MatchCentre";
import Unbeaten from "./pages/Unbeaten";
import Play from "./pages/Play";
import LongShot from "./pages/LongShot";
import ScenarioGame from "./pages/ScenarioGame";
import Insights from "./pages/Insights";
import { Privacy, Terms } from "./pages/Legal";
import NotFound from "./pages/NotFound";
import ThemeHandler from "./components/ThemeHandler";

function App() {
  return (
    <BrowserRouter>
      <ThemeHandler />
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
        <Route path="/onboarding" element={<Onboarding />} />

        <Route path="/player/:name?" element={<PlayerProfile />} />
        <Route path="/rankings" element={<Rankings />} />
        <Route path="/feed" element={<Feed />} />
        <Route path="/match-centre" element={<MatchCentre />} />
        <Route path="/play" element={<Play />} />
        <Route path="/play/:id" element={<ScenarioGame />} />
        <Route path="/longshot" element={<LongShot />} />
        <Route path="/unbeaten" element={<Unbeaten />} />

        {/* Fan Pulse: aggregated fan data for partners */}
        <Route path="/insights" element={<Insights />} />
        <Route path="/insights/:matchId" element={<Insights />} />

        <Route path="/privacy" element={<Privacy />} />
        <Route path="/terms" element={<Terms />} />

        <Route path="*" element={<NotFound />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
