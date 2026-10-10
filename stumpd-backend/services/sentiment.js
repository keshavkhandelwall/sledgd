/**
 * Review sentiment and a match's "community mood".
 *
 * Comments are classified by the cricket-adapted VADER analyzer running in the
 * ML worker (ml-pipeline/src/nlp/sentiment.py, task "sentiment"). On held-out
 * hand-labelled cricket comments it scores 66.7% accuracy vs 57.6% for stock
 * VADER (ml-pipeline/outputs/results/sentiment_results.json).
 *
 * Sentiment is optional everywhere: if the worker is unavailable, reviews are
 * still saved and shown, just without a mood.
 */
import { mlRequest } from "./mlWorker.js";

/** [{label, compound, pos, neu, neg}] for each text, or null if scoring failed. */
export async function scoreTexts(texts) {
    if (!texts.length) return [];
    try {
        const { results, model } = await mlRequest({ task: "sentiment", texts });
        return results.map(r => ({ ...r, model }));
    } catch (err) {
        console.warn("Sentiment scoring failed:", err.message);
        return null;
    }
}

const MOODS = [
    [0.35, "Buzzing", "🔥"],
    [0.05, "Positive", "😊"],
    [-0.05, "Mixed", "😐"],
    [-0.35, "Frustrated", "😤"],
    [-Infinity, "Fuming", "😡"],
];

/** Aggregate the scored comments of one match into its community mood. */
export function communityMood(reviews) {
    const scored = reviews.filter(r => r.comment?.trim() && r.sentiment?.label);
    if (!scored.length) return null;
    const count = label => scored.filter(r => r.sentiment.label === label).length;
    const pct = n => Math.round((n / scored.length) * 100);
    const avg = scored.reduce((s, r) => s + r.sentiment.compound, 0) / scored.length;
    const [, label, emoji] = MOODS.find(([min]) => avg >= min);
    return {
        label, emoji,
        score: +avg.toFixed(3),
        comments: scored.length,
        positive: pct(count("positive")),
        neutral: pct(count("neutral")),
        negative: pct(count("negative")),
    };
}
