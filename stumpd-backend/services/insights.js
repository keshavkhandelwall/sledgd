/**
 * Fan Pulse: aggregated, anonymous fan data built from reviews, player ratings
 * and Fan Meter votes. Powers the public /insights dashboard and the
 * API-key-protected partner API. Nothing here returns emails, phones or user ids.
 */
import { communityMood } from "./sentiment.js";

const DAY = 24 * 60 * 60 * 1000;
const dayKey = d => new Date(d).toISOString().slice(0, 10);

export function makeInsights({ User, Review, Rating, FanVote, Match }) {
    const visible = { hidden: { $ne: true } };

    // Average fan rating per player across rating sheets matching `filter`
    async function playerRatings(filter, { minRatings = 1, limit = 100 } = {}) {
        const rows = await Rating.aggregate([
            { $match: filter },
            { $project: { team: 1, pairs: { $objectToArray: "$ratings" } } },
            { $unwind: "$pairs" },
            { $group: { _id: { player: "$pairs.k", team: "$team" }, avg: { $avg: "$pairs.v" }, count: { $sum: 1 } } },
            { $match: { count: { $gte: minRatings } } },
            { $sort: { avg: -1, count: -1 } },
            { $limit: limit },
        ]);
        return rows.map(r => ({ player: r._id.player, team: r._id.team, avgRating: +r.avg.toFixed(2), ratings: r.count }));
    }

    async function fanMeter(matchId) {
        const groups = await FanVote.aggregate([{ $match: { matchId } }, { $group: { _id: "$side", n: { $sum: 1 } } }]);
        const counts = { team1: 0, tourist: 0, team2: 0 };
        groups.forEach(g => { if (g._id in counts) counts[g._id] = g.n; });
        return { ...counts, total: counts.team1 + counts.tourist + counts.team2 };
    }

    async function matchNames(ids) {
        const matches = await Match.find({ matchId: { $in: ids } }, { matchId: 1, name: 1, team1: 1, team2: 1, team1_full: 1, team2_full: 1, date: 1, series: 1, status: 1 }).lean();
        return Object.fromEntries(matches.map(m => [m.matchId, m]));
    }

    async function overview(days = 14) {
        const since = new Date(Date.now() - days * DAY);
        const [users, reviews, sheets, votes] = await Promise.all([
            User.countDocuments(),
            Review.find({ ...visible }, { matchId: 1, username: 1, rating: 1, comment: 1, sentiment: 1, createdAt: 1 }).lean(),
            Rating.find({}, { matchId: 1, username: 1, ratings: 1, createdAt: 1 }).lean(),
            FanVote.find({}, { matchId: 1, voterId: 1, updatedAt: 1 }).lean(),
        ]);

        // Daily activity across the window
        const activity = [];
        for (let i = days - 1; i >= 0; i--) activity.push({ day: dayKey(Date.now() - i * DAY), reviews: 0, playerRatings: 0, votes: 0 });
        const byDay = Object.fromEntries(activity.map(a => [a.day, a]));
        reviews.forEach(r => { const a = byDay[dayKey(r.createdAt)]; if (a) a.reviews++; });
        sheets.forEach(s => { const a = byDay[dayKey(s.createdAt)]; if (a) a.playerRatings += Object.keys(s.ratings || {}).length; });
        votes.forEach(v => { const a = byDay[dayKey(v.updatedAt)]; if (a) a.votes++; });

        // Returning fans: active (review or rating sheet) on two or more different days
        const daysByFan = {};
        [...reviews, ...sheets].forEach(x => {
            if (!x.username) return;
            (daysByFan[x.username] ??= new Set()).add(dayKey(x.createdAt));
        });
        const activeFans = Object.keys(daysByFan).length;
        const returningFans = Object.values(daysByFan).filter(s => s.size >= 2).length;

        // Most-discussed matches
        const perMatch = {};
        reviews.forEach(r => {
            const m = perMatch[r.matchId] ??= { matchId: r.matchId, reviews: 0, ratingSum: 0, list: [] };
            m.reviews++; m.ratingSum += r.rating; m.list.push(r);
        });
        const top = Object.values(perMatch).sort((a, b) => b.reviews - a.reviews).slice(0, 8);
        const names = await matchNames(top.map(m => m.matchId));
        const topMatches = top.map(m => ({
            matchId: m.matchId,
            name: names[m.matchId]?.name || `${names[m.matchId]?.team1 || "?"} vs ${names[m.matchId]?.team2 || "?"}`,
            date: names[m.matchId]?.date,
            reviews: m.reviews,
            avgRating: +(m.ratingSum / m.reviews).toFixed(1),
            mood: communityMood(m.list),
        }));

        const playerRatingsGiven = sheets.reduce((n, s) => n + Object.keys(s.ratings || {}).length, 0);
        return {
            generatedAt: new Date().toISOString(),
            windowDays: days,
            totals: {
                registeredFans: users,
                activeFans,
                returningFans,
                returningRate: activeFans ? Math.round((returningFans / activeFans) * 100) : 0,
                reviews: reviews.length,
                reviewsInWindow: reviews.filter(r => new Date(r.createdAt) >= since).length,
                playerRatings: playerRatingsGiven,
                fanVotes: votes.length,
                matchesCovered: new Set([...reviews, ...sheets, ...votes].map(x => x.matchId)).size,
            },
            mood: communityMood(reviews),
            activity,
            topPlayers: await playerRatings({}, { minRatings: 2, limit: 10 }),
            topMatches,
        };
    }

    async function match(matchId) {
        const [m, reviews, meter, players] = await Promise.all([
            Match.findOne({ matchId }, { _id: 0, __v: 0 }).lean(),
            Review.find({ matchId, ...visible }, { username: 1, rating: 1, comment: 1, sentiment: 1, likes: 1, createdAt: 1 }).sort({ createdAt: 1 }).lean(),
            fanMeter(matchId),
            playerRatings({ matchId }),
        ]);

        const distribution = Array.from({ length: 10 }, (_, i) => ({ rating: i + 1, count: 0 }));
        reviews.forEach(r => { if (r.rating >= 1 && r.rating <= 10) distribution[r.rating - 1].count++; });

        // How fan mood moved as reviews came in: average sentiment per hour
        const buckets = {};
        reviews.filter(r => r.sentiment).forEach(r => {
            const hour = new Date(r.createdAt); hour.setMinutes(0, 0, 0);
            const b = buckets[hour.toISOString()] ??= { at: hour.toISOString(), sum: 0, count: 0 };
            b.sum += r.sentiment.compound; b.count++;
        });
        const moodTimeline = Object.values(buckets).map(b => ({ at: b.at, score: +(b.sum / b.count).toFixed(3), comments: b.count }));

        const topReviews = reviews
            .filter(r => r.comment?.trim())
            .sort((a, b) => (b.likes?.length || 0) - (a.likes?.length || 0))
            .slice(0, 3)
            .map(r => ({ username: r.username, rating: r.rating, comment: r.comment, likes: r.likes?.length || 0, sentiment: r.sentiment?.label }));

        return {
            generatedAt: new Date().toISOString(),
            match: m ? {
                matchId, name: m.name, team1: m.team1_full || m.team1, team2: m.team2_full || m.team2,
                team1Code: m.team1, team2Code: m.team2, series: m.series, date: m.date, status: m.status,
                score1: m.team1_score, score2: m.team2_score,
            } : { matchId },
            reviews: {
                count: reviews.length,
                avgRating: reviews.length ? +(reviews.reduce((s, r) => s + r.rating, 0) / reviews.length).toFixed(1) : null,
                distribution,
            },
            mood: communityMood(reviews),
            moodTimeline,
            fanMeter: meter,
            playerRatings: players,
            topReviews,
        };
    }

    // One row per match with fan activity in the last `days` days: the weekly partner report
    async function report(days = 7) {
        const since = new Date(Date.now() - days * DAY);
        const ids = new Set([
            ...await Review.distinct("matchId", { ...visible, createdAt: { $gte: since } }),
            ...await Rating.distinct("matchId", { createdAt: { $gte: since } }),
            ...await FanVote.distinct("matchId", { updatedAt: { $gte: since } }),
        ]);
        const rows = [];
        for (const id of ids) {
            const m = await match(id);
            rows.push({
                matchId: id,
                match: m.match.name || "",
                date: m.match.date || "",
                reviews: m.reviews.count,
                avgMatchRating: m.reviews.avgRating ?? "",
                moodScore: m.mood?.score ?? "",
                positivePct: m.mood?.positive ?? "",
                negativePct: m.mood?.negative ?? "",
                fanVotes: m.fanMeter.total,
                backingTeam1Pct: m.fanMeter.total ? Math.round((m.fanMeter.team1 / m.fanMeter.total) * 100) : "",
                backingTeam2Pct: m.fanMeter.total ? Math.round((m.fanMeter.team2 / m.fanMeter.total) * 100) : "",
                playersRated: m.playerRatings.length,
                topRatedPlayer: m.playerRatings[0] ? `${m.playerRatings[0].player} (${m.playerRatings[0].avgRating})` : "",
            });
        }
        rows.sort((a, b) => b.reviews - a.reviews);
        return { generatedAt: new Date().toISOString(), windowDays: days, matches: rows, topPlayers: await playerRatings({ createdAt: { $gte: since } }, { minRatings: 2, limit: 20 }) };
    }

    return { overview, match, report };
}

export function toCsv(rows) {
    if (!rows.length) return "";
    const cols = Object.keys(rows[0]);
    const cell = v => {
        const s = String(v ?? "");
        return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };
    return [cols.join(","), ...rows.map(r => cols.map(c => cell(r[c])).join(","))].join("\n");
}
