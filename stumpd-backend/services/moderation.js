/**
 * Auto-moderation for review comments.
 *
 * A comment that matches the abuse list is saved but held back (hidden) until an
 * admin looks at it. Banter and strong opinions are fine; slurs and abuse are not.
 * The list covers common English and Hinglish abuse, including the usual spellings
 * with numbers or symbols swapped in.
 */

const ABUSE = [
    // English
    "fuck", "fucker", "fucking", "motherfucker", "shit", "bitch", "bastard", "cunt", "dick", "dickhead",
    "asshole", "slut", "whore", "retard", "faggot", "nigger", "nigga",
    // Hinglish / Hindi (romanised)
    // ("bc"/"mc" are left out: too often "because"; "chakka" means a six in cricket talk)
    "madarchod", "bhenchod", "behenchod", "chutiya", "chutiye", "chutia", "gandu", "gaandu",
    "bhosdike", "bhosdi", "bhosdiwale", "randi", "harami", "haramkhor", "lund", "lauda", "lawda", "loda",
    "jhaatu", "jhatu", "kutta", "kutte", "kamina", "kamine", "suar",
];

const LEET = { "0": "o", "1": "i", "3": "e", "4": "a", "5": "s", "7": "t", "@": "a", "$": "s", "!": "i" };

function normalise(text) {
    return text
        .toLowerCase()
        .replace(/[013457@$!]/g, c => LEET[c])
        .replace(/(.)\1{2,}/g, "$1$1");   // "fuuuuck" → "fuuck"; the patterns below allow the repeats
}

// Each word may have its letters repeated ("chuuutiya") and separated by dots/stars ("f.u.c.k")
const PATTERNS = ABUSE.map(word => new RegExp(
    `(^|[^a-z])${word.split("").map(ch => `${ch}+`).join("[^a-z0-9\\s]*")}($|[^a-z])`
));

/** Returns the reason a comment should be held, or null if it can go live. */
export function moderationFlag(text = "") {
    const t = normalise(text);
    return PATTERNS.some(p => p.test(t)) ? "abusive language" : null;
}

// Reviews hide automatically once this many different users report them
export const REPORTS_TO_HIDE = 3;
