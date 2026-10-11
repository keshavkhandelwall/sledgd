/**
 * IPL Season Player Pool — Mock Data for "14-0 Unbeaten"
 * 
 * This data will eventually be sourced from MongoDB (ml_predictions + player_stats).
 * For now, representative players from real IPL seasons with approximate stats.
 */

export interface SeasonPlayer {
  name: string;
  team: string;          // IPL franchise
  role: "TOP" | "MIDDLE" | "FINISHER" | "ALL" | "SPINNER" | "PACER" | "WK";
  isOverseas: boolean;
  batting: {
    matches: number;
    innings: number;
    runs: number;
    average: number;
    strikeRate: number;
    fifties: number;
    hundreds: number;
  };
  bowling: {
    wickets: number;
    economy: number;
    average: number;
    overs: number;
  };
  impactScore: number;   // 0–100, from the ML model
}

export interface SeasonData {
  year: number;
  teams: string[];
  players: SeasonPlayer[];
}

// ── Helper ──
function p(
  name: string, team: string, role: SeasonPlayer["role"], isOverseas: boolean,
  bat: [number, number, number, number, number, number, number],
  bowl: [number, number, number, number],
  impact: number
): SeasonPlayer {
  return {
    name, team, role, isOverseas,
    batting: { matches: bat[0], innings: bat[1], runs: bat[2], average: bat[3], strikeRate: bat[4], fifties: bat[5], hundreds: bat[6] },
    bowling: { wickets: bowl[0], economy: bowl[1], average: bowl[2], overs: bowl[3] },
    impactScore: impact,
  };
}

export const IPL_SEASONS: SeasonData[] = [
  {
    year: 2023,
    teams: ["CSK", "GT", "MI", "RCB", "KKR", "DC", "PBKS", "RR", "SRH", "LSG"],
    players: [
      // CSK
      p("Ruturaj Gaikwad", "CSK", "TOP", false,    [16, 16, 590, 39.3, 141.0, 5, 1], [0, 0, 0, 0], 78),
      p("Devon Conway", "CSK", "TOP", true,         [16, 16, 672, 44.8, 139.4, 6, 1], [0, 0, 0, 0], 82),
      p("Ajinkya Rahane", "CSK", "MIDDLE", false,    [14, 14, 422, 32.5, 172.2, 3, 0], [0, 0, 0, 0], 70),
      p("Shivam Dube", "CSK", "FINISHER", false,     [16, 14, 418, 34.8, 158.0, 3, 0], [2, 9.5, 48.0, 10], 68),
      p("Moeen Ali", "CSK", "ALL", true,             [10, 9, 206, 25.8, 157.3, 1, 0], [4, 7.8, 29.5, 15], 60),
      p("Ravindra Jadeja", "CSK", "ALL", false,      [16, 12, 272, 34.0, 156.3, 1, 0], [10, 7.2, 28.8, 40], 75),
      p("MS Dhoni", "CSK", "WK", false,              [16, 12, 104, 20.8, 183.0, 0, 0], [0, 0, 0, 0], 58),
      p("Deepak Chahar", "CSK", "PACER", false,      [9, 3, 12, 6.0, 109.0, 0, 0], [10, 8.3, 24.9, 30], 52),
      p("Tushar Deshpande", "CSK", "PACER", false,   [16, 2, 4, 4.0, 100.0, 0, 0], [21, 9.4, 26.3, 59], 62),
      p("Matheesha Pathirana", "CSK", "PACER", true, [13, 1, 2, 2.0, 66.7, 0, 0], [19, 7.8, 17.6, 43], 72),
      p("Maheesh Theekshana", "CSK", "SPINNER", true,[12, 1, 1, 1.0, 50.0, 0, 0], [12, 7.1, 22.1, 37], 64),

      // GT
      p("Shubman Gill", "GT", "TOP", false,          [17, 17, 890, 59.3, 157.2, 4, 3], [0, 0, 0, 0], 92),
      p("Wriddhiman Saha", "GT", "WK", false,        [10, 10, 283, 31.4, 153.0, 2, 0], [0, 0, 0, 0], 55),
      p("Sai Sudharsan", "GT", "MIDDLE", false,      [9, 8, 225, 32.1, 133.1, 1, 0], [0, 0, 0, 0], 48),
      p("Hardik Pandya", "GT", "ALL", false,         [17, 15, 365, 30.4, 148.0, 2, 0], [8, 9.7, 41.6, 34], 70),
      p("Rashid Khan", "GT", "SPINNER", true,        [17, 6, 90, 30.0, 180.0, 0, 0], [15, 6.7, 25.0, 56], 80),
      p("Mohammed Shami", "GT", "PACER", false,      [17, 2, 10, 10.0, 111.0, 0, 0], [28, 8.0, 16.6, 58], 85),
      p("Alzarri Joseph", "GT", "PACER", true,       [8, 2, 6, 6.0, 100.0, 0, 0], [11, 9.1, 19.5, 24], 56),

      // MI
      p("Rohit Sharma", "MI", "TOP", false,          [16, 16, 332, 22.1, 136.6, 2, 0], [0, 0, 0, 0], 60),
      p("Ishan Kishan", "MI", "WK", false,           [14, 14, 454, 34.9, 145.4, 4, 0], [0, 0, 0, 0], 68),
      p("Suryakumar Yadav", "MI", "MIDDLE", false,   [14, 14, 326, 25.1, 168.9, 2, 0], [0, 0, 0, 0], 65),
      p("Cameron Green", "MI", "ALL", true,          [13, 13, 452, 37.7, 150.3, 3, 1], [7, 8.9, 35.0, 28], 72),
      p("Tim David", "MI", "FINISHER", true,         [12, 11, 234, 29.3, 186.7, 1, 0], [0, 0, 0, 0], 62),
      p("Jasprit Bumrah", "MI", "PACER", false,      [16, 2, 4, 4.0, 80.0, 0, 0], [20, 6.4, 19.5, 61], 88),
      p("Piyush Chawla", "MI", "SPINNER", false,     [7, 1, 0, 0, 0, 0, 0], [5, 8.5, 35.0, 21], 38),

      // RCB
      p("Faf du Plessis", "RCB", "TOP", true,        [14, 14, 590, 45.4, 152.8, 5, 1], [0, 0, 0, 0], 80),
      p("Virat Kohli", "RCB", "TOP", false,          [14, 14, 639, 53.3, 139.5, 6, 0], [0, 0, 0, 0], 88),
      p("Glenn Maxwell", "RCB", "ALL", true,         [13, 12, 400, 36.4, 183.5, 2, 1], [8, 7.5, 25.0, 27], 76),
      p("Dinesh Karthik", "RCB", "WK", false,        [14, 11, 180, 30.0, 160.7, 0, 0], [0, 0, 0, 0], 50),
      p("Wanindu Hasaranga", "RCB", "SPINNER", true,  [7, 3, 45, 22.5, 140.6, 0, 0], [9, 7.0, 18.0, 23], 60),
      p("Mohammed Siraj", "RCB", "PACER", false,     [14, 1, 2, 2.0, 100.0, 0, 0], [19, 8.0, 20.4, 48], 72),
      p("Harshal Patel", "RCB", "PACER", false,      [14, 4, 25, 12.5, 138.9, 0, 0], [15, 9.2, 28.9, 47], 58),

      // KKR
      p("Venkatesh Iyer", "KKR", "TOP", false,       [14, 14, 370, 28.5, 132.6, 2, 0], [3, 8.5, 38.0, 13], 55),
      p("Nitish Rana", "KKR", "MIDDLE", false,        [14, 14, 435, 33.5, 141.0, 3, 0], [2, 8.0, 40.0, 10], 62),
      p("Andre Russell", "KKR", "ALL", true,          [14, 13, 340, 28.3, 198.8, 2, 0], [12, 9.6, 26.0, 33], 78),
      p("Sunil Narine", "KKR", "ALL", true,           [14, 8, 180, 25.7, 173.1, 1, 0], [14, 6.8, 22.5, 46], 76),
      p("Rinku Singh", "KKR", "FINISHER", false,      [14, 12, 474, 59.3, 149.1, 4, 0], [0, 0, 0, 0], 82),
      p("Umesh Yadav", "KKR", "PACER", false,         [9, 1, 2, 2.0, 100.0, 0, 0], [9, 9.4, 28.2, 27], 42),

      // DC
      p("David Warner", "DC", "TOP", true,            [14, 14, 516, 39.7, 152.7, 4, 1], [0, 0, 0, 0], 78),
      p("Prithvi Shaw", "DC", "TOP", false,            [5, 5, 110, 22.0, 155.0, 1, 0], [0, 0, 0, 0], 40),
      p("Rishabh Pant", "DC", "WK", false,             [14, 14, 446, 37.2, 155.4, 3, 0], [0, 0, 0, 0], 75),
      p("Axar Patel", "DC", "ALL", false,              [14, 10, 180, 22.5, 148.8, 1, 0], [12, 7.1, 24.0, 41], 68),
      p("Anrich Nortje", "DC", "PACER", true,          [10, 1, 2, 2.0, 66.7, 0, 0], [14, 8.2, 18.4, 31], 65),
      p("Kuldeep Yadav", "DC", "SPINNER", false,       [14, 2, 8, 8.0, 100.0, 0, 0], [17, 7.9, 22.9, 49], 72),

      // PBKS
      p("Shikhar Dhawan", "PBKS", "TOP", false,       [14, 14, 393, 30.2, 125.0, 3, 0], [0, 0, 0, 0], 55),
      p("Liam Livingstone", "PBKS", "ALL", true,       [11, 10, 345, 34.5, 174.7, 2, 0], [5, 8.2, 30.0, 18], 68),
      p("Sam Curran", "PBKS", "ALL", true,             [14, 11, 215, 21.5, 142.4, 1, 0], [14, 8.5, 24.3, 40], 66),
      p("Arshdeep Singh", "PBKS", "PACER", false,      [14, 1, 2, 2.0, 100.0, 0, 0], [17, 8.7, 23.6, 46], 70),
      p("Kagiso Rabada", "PBKS", "PACER", true,        [14, 1, 1, 1.0, 50.0, 0, 0], [19, 8.1, 21.2, 50], 75),

      // RR
      p("Jos Buttler", "RR", "WK", true,              [14, 14, 320, 24.6, 144.1, 2, 0], [0, 0, 0, 0], 60),
      p("Yashasvi Jaiswal", "RR", "TOP", false,        [14, 14, 625, 48.1, 163.6, 3, 2], [1, 7.0, 28.0, 4], 85),
      p("Sanju Samson", "RR", "MIDDLE", false,         [14, 14, 335, 25.8, 140.0, 2, 0], [0, 0, 0, 0], 58),
      p("Shimron Hetmyer", "RR", "FINISHER", true,     [10, 9, 240, 34.3, 175.2, 1, 0], [0, 0, 0, 0], 55),
      p("Ravichandran Ashwin", "RR", "SPINNER", false, [12, 3, 30, 15.0, 120.0, 0, 0], [10, 7.5, 30.0, 40], 56),
      p("Trent Boult", "RR", "PACER", true,            [14, 1, 1, 1.0, 50.0, 0, 0], [16, 8.2, 24.6, 48], 68),
      p("Yuzvendra Chahal", "RR", "SPINNER", false,    [14, 2, 5, 5.0, 83.3, 0, 0], [18, 8.0, 22.6, 51], 72),

      // SRH
      p("Abhishek Sharma", "SRH", "TOP", false,       [14, 14, 395, 30.4, 157.4, 3, 0], [4, 8.0, 34.0, 17], 65),
      p("Rahul Tripathi", "SRH", "MIDDLE", false,      [14, 14, 382, 29.4, 158.5, 3, 0], [0, 0, 0, 0], 60),
      p("Heinrich Klaasen", "SRH", "WK", true,        [13, 12, 452, 41.1, 183.7, 3, 0], [0, 0, 0, 0], 80),
      p("Aiden Markram", "SRH", "ALL", true,           [10, 9, 180, 22.5, 139.5, 1, 0], [4, 7.5, 27.0, 14], 52),
      p("Bhuvneshwar Kumar", "SRH", "PACER", false,    [14, 2, 8, 8.0, 88.9, 0, 0], [16, 8.4, 24.6, 46], 62),
      p("Umran Malik", "SRH", "PACER", false,          [10, 1, 1, 1.0, 50.0, 0, 0], [8, 10.2, 33.0, 26], 45),
      p("T Natarajan", "SRH", "PACER", false,          [12, 1, 2, 2.0, 100.0, 0, 0], [14, 8.7, 25.1, 40], 58),

      // LSG
      p("KL Rahul", "LSG", "TOP", false,               [14, 14, 520, 40.0, 138.3, 5, 0], [0, 0, 0, 0], 72),
      p("Quinton de Kock", "LSG", "WK", true,          [14, 14, 508, 39.1, 151.6, 4, 0], [0, 0, 0, 0], 76),
      p("Marcus Stoinis", "LSG", "ALL", true,           [14, 13, 352, 29.3, 168.4, 2, 0], [10, 8.8, 28.0, 32], 70),
      p("Krunal Pandya", "LSG", "ALL", false,           [12, 9, 160, 22.9, 142.9, 1, 0], [8, 7.0, 24.5, 28], 55),
      p("Mark Wood", "LSG", "PACER", true,              [8, 1, 2, 2.0, 100.0, 0, 0], [11, 7.8, 16.7, 26], 65),
      p("Ravi Bishnoi", "LSG", "SPINNER", false,        [14, 1, 3, 3.0, 75.0, 0, 0], [14, 7.5, 26.0, 49], 64),
      p("Avesh Khan", "LSG", "PACER", false,            [12, 1, 4, 4.0, 100.0, 0, 0], [12, 9.0, 28.5, 38], 52),
    ],
  },
  {
    year: 2022,
    teams: ["GT", "RR", "CSK", "MI", "RCB", "KKR", "DC", "PBKS", "SRH", "LSG"],
    players: [
      // Top performers from 2022
      p("Jos Buttler", "RR", "WK", true,              [17, 17, 863, 57.5, 149.1, 4, 4], [0, 0, 0, 0], 95),
      p("KL Rahul", "LSG", "TOP", false,               [15, 15, 616, 51.3, 135.4, 4, 2], [0, 0, 0, 0], 80),
      p("Quinton de Kock", "LSG", "WK", true,          [15, 15, 508, 36.3, 148.5, 3, 1], [0, 0, 0, 0], 75),
      p("Shubman Gill", "GT", "TOP", false,            [16, 16, 483, 34.5, 132.1, 4, 0], [0, 0, 0, 0], 70),
      p("Hardik Pandya", "GT", "ALL", false,           [15, 13, 487, 44.3, 131.3, 4, 0], [8, 7.3, 33.9, 37], 78),
      p("Sanju Samson", "RR", "MIDDLE", false,         [17, 17, 458, 28.6, 146.8, 2, 1], [0, 0, 0, 0], 65),
      p("Faf du Plessis", "RCB", "TOP", true,          [16, 16, 468, 31.2, 127.2, 3, 1], [0, 0, 0, 0], 68),
      p("Virat Kohli", "RCB", "TOP", false,            [16, 16, 341, 22.7, 115.7, 2, 0], [0, 0, 0, 0], 55),
      p("Liam Livingstone", "PBKS", "ALL", true,       [14, 13, 437, 38.0, 182.1, 2, 1], [4, 8.9, 42.0, 19], 72),
      p("David Warner", "DC", "TOP", true,             [12, 12, 432, 48.0, 151.6, 4, 1], [0, 0, 0, 0], 74),
      p("Rashid Khan", "GT", "SPINNER", true,          [16, 6, 96, 32.0, 192.0, 0, 0], [19, 6.6, 18.8, 54], 82),
      p("Yuzvendra Chahal", "RR", "SPINNER", false,    [17, 2, 8, 8.0, 80.0, 0, 0], [27, 7.8, 17.4, 60], 88),
      p("Kagiso Rabada", "PBKS", "PACER", true,        [13, 1, 2, 2.0, 66.7, 0, 0], [23, 8.0, 15.1, 44], 80),
      p("Jasprit Bumrah", "MI", "PACER", false,        [14, 1, 2, 2.0, 100.0, 0, 0], [15, 7.4, 23.6, 48], 78),
      p("Harshal Patel", "RCB", "PACER", false,        [15, 4, 30, 15.0, 142.9, 0, 0], [19, 7.7, 18.5, 48], 72),
      p("Umran Malik", "SRH", "PACER", false,          [14, 1, 2, 2.0, 66.7, 0, 0], [22, 9.0, 16.4, 39], 70),
      p("Andre Russell", "KKR", "ALL", true,            [9, 9, 335, 41.9, 177.2, 2, 1], [10, 10.1, 27.3, 27], 75),
      p("Sunil Narine", "KKR", "ALL", true,             [14, 6, 85, 21.3, 170.0, 0, 0], [11, 6.8, 24.6, 40], 68),
      p("Rishabh Pant", "DC", "WK", false,              [14, 14, 340, 26.2, 151.8, 2, 0], [0, 0, 0, 0], 62),
      p("MS Dhoni", "CSK", "WK", false,                 [14, 10, 232, 33.1, 123.4, 1, 0], [0, 0, 0, 0], 52),
      p("Rohit Sharma", "MI", "TOP", false,             [14, 14, 268, 19.1, 120.2, 2, 0], [0, 0, 0, 0], 45),
      p("Ravindra Jadeja", "CSK", "ALL", false,         [10, 8, 116, 16.6, 127.5, 0, 0], [5, 7.5, 36.0, 24], 50),
      p("Kuldeep Yadav", "DC", "SPINNER", false,        [14, 2, 10, 10.0, 83.3, 0, 0], [21, 8.2, 20.8, 53], 74),
      p("Wanindu Hasaranga", "RCB", "SPINNER", true,    [16, 4, 25, 8.3, 125.0, 0, 0], [26, 7.5, 16.0, 55], 82),
      p("Avesh Khan", "LSG", "PACER", false,            [13, 1, 4, 4.0, 80.0, 0, 0], [12, 9.2, 31.0, 40], 55),
      p("Mohsin Khan", "LSG", "PACER", false,           [9, 1, 1, 1.0, 50.0, 0, 0], [14, 5.9, 12.3, 29], 68),
      p("Tilak Varma", "MI", "MIDDLE", false,           [14, 14, 397, 36.1, 127.7, 2, 0], [1, 8.0, 32.0, 4], 62),
    ],
  },
  {
    year: 2021,
    teams: ["CSK", "KKR", "DC", "RCB", "MI", "PBKS", "RR", "SRH"],
    players: [
      p("Ruturaj Gaikwad", "CSK", "TOP", false,       [16, 16, 635, 45.4, 136.3, 4, 1], [0, 0, 0, 0], 82),
      p("Faf du Plessis", "CSK", "TOP", true,          [16, 16, 633, 45.2, 138.7, 6, 0], [0, 0, 0, 0], 82),
      p("KL Rahul", "PBKS", "TOP", false,              [13, 13, 626, 62.6, 138.8, 6, 0], [0, 0, 0, 0], 85),
      p("Shikhar Dhawan", "DC", "TOP", false,          [16, 16, 587, 39.1, 124.6, 3, 2], [0, 0, 0, 0], 72),
      p("Glenn Maxwell", "RCB", "ALL", true,           [15, 15, 513, 42.8, 144.1, 1, 1], [3, 8.3, 45.0, 16], 75),
      p("Rishabh Pant", "DC", "WK", false,             [16, 16, 419, 27.9, 128.2, 3, 0], [0, 0, 0, 0], 65),
      p("MS Dhoni", "CSK", "WK", false,                [16, 11, 114, 16.3, 106.5, 0, 0], [0, 0, 0, 0], 48),
      p("Virat Kohli", "RCB", "TOP", false,            [15, 15, 405, 28.9, 119.5, 3, 0], [0, 0, 0, 0], 60),
      p("Suryakumar Yadav", "MI", "MIDDLE", false,     [14, 14, 317, 26.4, 143.4, 2, 0], [0, 0, 0, 0], 58),
      p("Rohit Sharma", "MI", "TOP", false,            [14, 14, 381, 27.2, 127.4, 2, 0], [0, 0, 0, 0], 55),
      p("AB de Villiers", "RCB", "FINISHER", true,     [15, 15, 313, 31.3, 164.4, 2, 0], [0, 0, 0, 0], 68),
      p("Ravindra Jadeja", "CSK", "ALL", false,        [16, 14, 227, 22.7, 145.5, 1, 0], [13, 7.0, 22.9, 43], 72),
      p("Harshal Patel", "RCB", "PACER", false,        [15, 5, 60, 20.0, 171.4, 0, 0], [32, 7.7, 14.3, 60], 90),
      p("Avesh Khan", "DC", "PACER", false,            [16, 2, 12, 12.0, 92.3, 0, 0], [24, 7.4, 17.0, 55], 78),
      p("Jasprit Bumrah", "MI", "PACER", false,        [14, 2, 8, 8.0, 100.0, 0, 0], [21, 7.5, 20.2, 56], 82),
      p("Rashid Khan", "SRH", "SPINNER", true,         [14, 6, 60, 20.0, 150.0, 0, 0], [18, 6.3, 16.7, 48], 80),
      p("Varun Chakravarthy", "KKR", "SPINNER", false, [17, 3, 8, 4.0, 66.7, 0, 0], [18, 6.6, 22.0, 60], 72),
      p("Andre Russell", "KKR", "ALL", true,           [11, 10, 183, 20.3, 150.0, 1, 0], [11, 9.5, 25.2, 29], 65),
      p("Pat Cummins", "KKR", "PACER", true,           [7, 5, 93, 23.3, 150.0, 0, 0], [6, 8.5, 33.2, 24], 55),
      p("Trent Boult", "MI", "PACER", true,            [14, 1, 2, 2.0, 100.0, 0, 0], [13, 8.4, 27.4, 43], 62),
      p("Josh Hazlewood", "CSK", "PACER", true,        [7, 1, 1, 1.0, 50.0, 0, 0], [11, 7.5, 14.5, 21], 65),
      p("Moeen Ali", "CSK", "ALL", true,               [15, 13, 357, 27.5, 137.7, 1, 0], [6, 7.8, 36.3, 28], 62),
      p("Sanju Samson", "RR", "WK", false,             [14, 14, 484, 40.3, 136.6, 2, 1], [0, 0, 0, 0], 70),
    ],
  },
];

/** Pick a random season */
export function getRandomSeason(): SeasonData {
  const idx = Math.floor(Math.random() * IPL_SEASONS.length);
  return IPL_SEASONS[idx];
}

/** Role display labels */
export const ROLE_LABELS: Record<string, string> = {
  TOP: "Top Order",
  MIDDLE: "Middle Order",
  FINISHER: "Finisher",
  ALL: "All-Rounder",
  SPINNER: "Spinner",
  PACER: "Pacer",
  WK: "Wicketkeeper",
};

/** Role color map */
export const ROLE_COLORS: Record<string, string> = {
  TOP: "#4ade80",
  MIDDLE: "#60a5fa",
  FINISHER: "#f97316",
  ALL: "#a78bfa",
  SPINNER: "#f472b6",
  PACER: "#38bdf8",
  WK: "#fbbf24",
};
