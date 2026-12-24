import type { Bonus, FieldName, Goal, Length, Line, Scenario, Style } from "./engine.ts";

/** Every situation here is invented: no real matches and no real players. */
export const PACKS = [
  { id: "rivals", name: "Old Rivals", blurb: "England, Australia and a very old grudge" },
  { id: "sos", name: "SOS Rescue", blurb: "Everything has gone wrong. Fix it" },
  { id: "over", name: "Last Over", blurb: "Six balls or fewer. No second chances" },
  { id: "hold", name: "Hold Your Nerve", blurb: "You have the ball. Don't blink" },
  { id: "strange", name: "Strange But Possible", blurb: "Village greens, monsoons and a borrowed bat" },
];

// The batters still to come, one letter each: set batter, batter, all-rounder, tailender, rabbit
const MEN: Record<string, [string, number]> = { s: ["Set batter", 0.95], b: ["Batter", 0.75], a: ["All-rounder", 0.6], t: ["Tailender", 0.35], r: ["Last man", 0.12] };
const order = (code: string) => [...code].map(c => ({ name: MEN[c][0], skill: MEN[c][1] }));

const ballsLeft = (n: number): Bonus => ({ kind: "ballsLeft", n });
const maxWkts = (n: number): Bonus => ({ kind: "maxWkts", n });
const minWkts = (n: number): Bonus => ({ kind: "minWkts", n });
const maxRuns = (n: number): Bonus => ({ kind: "maxRuns", n });
const minRuns = (n: number): Bonus => ({ kind: "minRuns", n });

function make(pack: string, id: string, title: string, goal: Goal, level: 1 | 2 | 3, you: string, them: string,
  sit: { balls: number; runs?: number; order: string }, style: Style, fields: FieldName[],
  bonus: [Bonus, Bonus], story: string, weak?: { line?: Line; length?: Length }): Scenario {
  return { pack, id, title, goal, level, you, them, balls: sit.balls, runs: sit.runs, wickets: sit.order.length - 1, batters: order(sit.order), style, fields, bonus, story, weak };
}

export const SCENARIOS: Scenario[] = [
  // ── Old Rivals ──
  make("rivals", "last-pair", "One Wicket, Whole Country", "chase", 3, "England", "Australia", { balls: 18, runs: 24, order: "sr" }, "fast", ["balanced", "spread"], [ballsLeft(1), ballsLeft(4)],
    "Final Test, final pair. Your set batter can win this. Your last man cannot. Keep him away from the bowling."),
  make("rivals", "bad-light", "Bat Till the Light Goes", "survive", 2, "England", "Australia", { balls: 18, order: "atr" }, "fast", ["attack"], [maxWkts(1), maxWkts(0)],
    "Two wickets left, three overs until the umpires take the players off. Leave what you can, block what you must."),
  make("rivals", "sydney-heist", "Heist at Sydney", "chase", 2, "Australia", "England", { balls: 12, runs: 21, order: "bat" }, "medium", ["balanced", "spread", "offside"], [ballsLeft(2), maxWkts(0)],
    "The visitors have already booked the victory parade. You have twelve balls to spoil it."),
  make("rivals", "four-before-tea", "Three Before Tea", "bowlout", 3, "Australia", "England", { balls: 24, order: "atrr" }, "fast", ["attack"], [ballsLeft(4), ballsLeft(8)],
    "England are blocking everything for a draw. You need three wickets in four overs, with an old ball and a loud crowd.", { length: "yorker" }),
  make("rivals", "quiet-crowd", "The Quietest Crowd", "bowlout", 2, "England", "Australia", { balls: 24, runs: 26, order: "atr" }, "fast", ["attack"], [maxRuns(16), maxRuns(9)],
    "Australia need 26 more, you need two wickets. Someone in the crowd has stopped breathing.", { length: "yorker" }),
  // ── SOS Rescue ──
  make("sos", "farm-the-strike", "Farm the Strike", "chase", 2, "India", "South Africa", { balls: 18, runs: 20, order: "sr" }, "medium", ["balanced", "offside"], [ballsLeft(3), ballsLeft(6)],
    "Your last man has a career average of two. Turn down the singles and do it yourself."),
  make("sos", "small-chase", "Seven Down, Pads Half On", "chase", 1, "Sri Lanka", "New Zealand", { balls: 24, runs: 27, order: "atr" }, "medium", ["balanced", "legside"], [ballsLeft(4), maxWkts(0)],
    "Five wickets fell while you were putting your pads on. The target is still small. Keep calm."),
  make("sos", "hat-trick-ball", "Facing the Hat-Trick", "survive", 1, "New Zealand", "Pakistan", { balls: 12, order: "btr" }, "fast", ["attack"], [maxWkts(0), minRuns(6)],
    "Two in two balls, and the bowler is on fire. See off two overs and the storm passes."),
  make("sos", "broken-thumb", "The Broken Thumb", "survive", 3, "South Africa", "England", { balls: 24, order: "ttr" }, "fast", ["attack"], [maxWkts(1), minRuns(8)],
    "Your number eleven has a hand in plaster and is still looking for his gloves. Twenty-four balls saves the series."),
  make("sos", "from-nowhere", "Thirty From Nowhere", "chase", 3, "West Indies", "India", { balls: 12, runs: 30, order: "bbt" }, "medium", ["spread", "balanced"], [ballsLeft(1), maxWkts(0)],
    "The commentators have moved on to the presentation. Clear the ropes and make them come back."),
  // ── Last Over ──
  make("over", "nine-off-six", "Nine Off Six", "chase", 1, "India", "Australia", { balls: 6, runs: 9, order: "bat" }, "medium", ["balanced", "spread"], [ballsLeft(1), maxWkts(0)],
    "One boundary and some running does it. The trick is not to panic."),
  make("over", "sixteen-off-six", "Sixteen and a Prayer", "chase", 3, "Pakistan", "India", { balls: 6, runs: 16, order: "bat" }, "fast", ["spread", "legside"], [ballsLeft(1), maxWkts(0)],
    "Full house, one over, sixteen needed. Half the country is watching through its fingers."),
  make("over", "super-over", "Super Over", "chase", 2, "New Zealand", "England", { balls: 6, runs: 12, order: "sbb" }, "fast", ["spread", "balanced"], [ballsLeft(1), maxWkts(0)],
    "A tied final. They made eleven in their over. Beat it and the cup is yours."),
  make("over", "seven-off-two", "Seven Off Two", "chase", 2, "Bangladesh", "Sri Lanka", { balls: 2, runs: 7, order: "sb" }, "medium", ["spread"], [maxWkts(0), minRuns(10)],
    "Two balls. A six and a single will do. Simple, on paper."),
  make("over", "tail-wags", "The Tail Has to Wag", "chase", 2, "Afghanistan", "Pakistan", { balls: 6, runs: 7, order: "ttr" }, "medium", ["balanced", "attack"], [ballsLeft(1), maxWkts(0)],
    "Seven to win and only bowlers left to bat. They have been asking for a promotion up the order all year."),
  // ── Hold Your Nerve ──
  make("hold", "world-final", "Eight to Play With", "defend", 3, "India", "England", { balls: 6, runs: 9, order: "bat" }, "fast", ["balanced"], [maxRuns(6), minWkts(1)],
    "World final, last over, and the captain throws the ball to you. They need nine.", { length: "yorker" }),
  make("hold", "death-overs", "Death Overs", "defend", 2, "Pakistan", "New Zealand", { balls: 12, runs: 19, order: "sbat" }, "fast", ["spread"], [maxRuns(13), minWkts(2)],
    "Two overs, nineteen to win, and a batter who hates anything at his toes.", { length: "yorker", line: "middle" }),
  make("hold", "wet-ball", "Dew on the Ball", "defend", 1, "Sri Lanka", "Bangladesh", { balls: 6, runs: 14, order: "bat" }, "spin", ["spread"], [maxRuns(8), minWkts(1)],
    "The ball is a bar of soap and the spinner has the last over. Keep it simple.", { length: "good" }),
  make("hold", "break-the-stand", "Break the Stand", "bowlout", 2, "South Africa", "West Indies", { balls: 24, runs: 40, order: "sbt" }, "fast", ["attack"], [ballsLeft(4), maxRuns(16)],
    "This pair has batted since lunch. Two wickets in four overs ends the match.", { line: "middle", length: "yorker" }),
  make("hold", "last-man-shaking", "Last Man, Shaking", "bowlout", 1, "Australia", "South Africa", { balls: 12, runs: 12, order: "ar" }, "fast", ["attack"], [ballsLeft(3), maxRuns(5)],
    "One wicket wins it. They need twelve, and their number eleven has put his pads on the wrong legs.", { length: "yorker" }),
  // ── Strange But Possible ──
  make("strange", "monsoon", "Beat the Monsoon", "chase", 2, "Bangladesh", "India", { balls: 9, runs: 17, order: "bat" }, "spin", ["balanced", "offside"], [ballsLeft(1), maxWkts(0)],
    "The rain is already at the far end of the ground. The umpire says nine balls, maybe."),
  make("strange", "village-final", "The Village Cup Final", "chase", 1, "Upper Snoring", "Lower Snoring", { balls: 12, runs: 15, order: "tttr" }, "medium", ["balanced", "legside"], [ballsLeft(3), maxWkts(1)],
    "Two villages, one trophy, and a pitch the sheep only left this morning. Your best batter is the postman."),
  make("strange", "borrowed-bat", "The Borrowed Bat", "chase", 2, "Nepal", "Australia", { balls: 12, runs: 18, order: "arr" }, "medium", ["spread", "balanced"], [ballsLeft(2), maxWkts(0)],
    "The kit bag went to the wrong airport. One good batter, one borrowed bat, and the favourites getting nervous."),
  make("strange", "office-derby", "Accounts v Marketing", "defend", 1, "Accounts", "Marketing", { balls: 6, runs: 12, order: "tttr" }, "medium", ["balanced"], [maxRuns(6), minWkts(2)],
    "Marketing have been talking about this for a month. They need twelve. Cancel their victory slides.", { length: "yorker" }),
  make("strange", "three-balls", "Three Balls, One Bus Home", "defend", 2, "Mumbai Tiffins", "Delhi Dentists", { balls: 3, runs: 7, order: "sb" }, "fast", ["spread"], [maxRuns(3), minWkts(1)],
    "Seven needed off three, and the last bus leaves in four minutes. Don't give them the big one.", { length: "yorker" }),
];

export const scenarioById = (id?: string) => SCENARIOS.find(s => s.id === id);

/** Days counted in Indian time, so "today" changes at midnight IST for everyone. */
export const dayNumber = (now = Date.now()) => Math.floor((now + 5.5 * 3_600_000) / 86_400_000);
/** The same scenario for everyone on a given day; stepping by 7 mixes the packs and repeats nothing until all are used. */
export const scenarioOfTheDay = (day = dayNumber()) => SCENARIOS[(day * 7) % SCENARIOS.length];
