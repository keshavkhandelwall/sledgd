import express from "express";
import cors from "cors";
import { getMatches, getMatchPlayers } from "./services/cricketApi.js";

const app = express();
app.use(cors());
app.use(express.json());

app.get("/matches", async (req, res) => {
    try {
        const matches = await getMatches();
        res.json(matches);
    } catch (err) {
        res.status(500).json({ error: "Server Error" });
    }
});

const PORT = 4000;
app.listen(PORT, () => console.log(`✅ Server running on http://localhost:${PORT}`));