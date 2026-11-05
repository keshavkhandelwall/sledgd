# Batter matchup analysis: Vaibhav Suryavanshi

_Generated 2026-11-05T15:14:39+00:00 from IPL.csv + data/ipl2026/deliveries.csv. No external data._

## Read this first

- **Sample:** 449 balls faced in 23 innings (2025, 2026). Splits cut this into pieces of a few dozen balls or fewer; treat anything labelled *anecdotal* or *small* as a story, not a finding.
- **Verdicts** use a 90% interval from resampling whole innings. *Within noise* means the sample cannot separate him from par. The interval is still optimistic with this few innings.
- **Par** = every other batter, seasons 2025, 2026 only. League overall: SR 153.4, avg 29.3, boundary% 21.7.
- **Par includes every batter**, not only openers. Phase and balls-into-innings splits compare like with like. The bowler table does not adjust for batting position; pace vs spin is shown again against other openers below.
- **Spellings merged:** V Suryavanshi, Vaibhav Sooryavanshi (built-in alias list).

- **Bowling style is not in the match data.** Pace/spin and bowling-type splits use `data/bowler_styles.csv`, a hand-assigned lookup that has not been verified against any source. It covers 427 of his 449 balls and 95.4% of league balls; the rest are left out of those splits. 75 of his covered balls come from bowlers labelled medium confidence.

## Overall

1028 runs off 449 balls, SR 229.0, 23 dismissals, avg 44.7, boundary% 39.4. League: SR 153.4, avg 29.3, boundary% 21.7.

### By season

| Split | Balls | Runs | SR | Outs | Avg | Bnd% | League SR | League Avg | League Bnd% | Sample | vs par (SR, 90% interval) |
|---|--:|--:|--:|--:|--:|--:|--:|--:|--:|---|---|
| 2025 | 122 | 252 | 206.6 | 7 | 36.0 | 34.4 | 152.1 | 29.0 | 21.4 | moderate | above par [161-243] |
| 2026 | 327 | 776 | 237.3 | 16 | 48.5 | 41.3 | 154.7 | 29.6 | 22.1 | reasonable | above par [210-265] |

### By phase

| Split | Balls | Runs | SR | Outs | Avg | Bnd% | League SR | League Avg | League Bnd% | Sample | vs par (SR, 90% interval) |
|---|--:|--:|--:|--:|--:|--:|--:|--:|--:|---|---|
| Powerplay (ov 1-6) | 293 | 665 | 227.0 | 11 | 60.5 | 40.6 | 153.2 | 36.2 | 25.4 | reasonable | above par [200-252] |
| Middle (ov 7-15) | 146 | 334 | 228.8 | 11 | 30.4 | 36.3 | 145.5 | 32.1 | 18.3 | moderate | above par [188-267] |
| Death (ov 16-20) | 10 | 29 | 290.0 | 1 | 29.0 | 50.0 | 170.4 | 21.0 | 23.8 | anecdotal | n/a (too few balls) |

### Pace vs spin

Bowler-credited dismissals only. Style labels are hand-assigned (see above).

| Split | Balls | Runs | SR | Outs | Avg | Bnd% | League SR | League Avg | League Bnd% | Sample | vs par (SR, 90% interval) |
|---|--:|--:|--:|--:|--:|--:|--:|--:|--:|---|---|
| Pace | 335 | 789 | 235.5 | 16 | 49.3 | 41.5 | 156.9 | 30.2 | 23.6 | reasonable | above par [211-259] |
| Spin | 92 | 181 | 196.7 | 6 | 30.2 | 29.3 | 145.4 | 31.0 | 18.0 | moderate | above par [158-239] |

### Bowling type

Same caveats as pace vs spin; most rows are small.

| Split | Balls | Runs | SR | Outs | Avg | Bnd% | League SR | League Avg | League Bnd% | Sample | vs par (SR, 90% interval) |
|---|--:|--:|--:|--:|--:|--:|--:|--:|--:|---|---|
| RH pace | 209 | 458 | 219.1 | 10 | 45.8 | 37.8 | 158.0 | 30.3 | 23.7 | reasonable | above par [197-246] |
| LH pace | 55 | 114 | 207.3 | 3 | 38.0 | 38.2 | 156.3 | 31.4 | 23.8 | small | within noise [144-247] |
| RH off-spin | 37 | 61 | 164.9 | 2 | 30.5 | 21.6 | 143.7 | 31.0 | 17.9 | small | within noise [97-255] |
| RH leg-spin | 31 | 52 | 167.7 | 2 | 26.0 | 25.8 | 150.7 | 34.9 | 19.0 | small | within noise [128-217] |
| LH orthodox | 12 | 30 | 250.0 | 2 | 15.0 | 41.7 | 143.9 | 29.0 | 18.0 | anecdotal | n/a (too few balls) |
| LH wrist-spin | 12 | 38 | 316.7 | 0 | - | 50.0 | 134.8 | 24.4 | 15.4 | anecdotal | n/a (too few balls) |

### Phase x pace/spin

Smallest cuts in the report. Read as anecdotes.

| Split | Balls | Runs | SR | Outs | Avg | Bnd% | League SR | League Avg | League Bnd% | Sample | vs par (SR, 90% interval) |
|---|--:|--:|--:|--:|--:|--:|--:|--:|--:|---|---|
| Powerplay (ov 1-6) vs pace | 258 | 584 | 226.4 | 10 | 58.4 | 40.3 | 153.0 | 35.9 | 25.6 | reasonable | above par [201-251] |
| Powerplay (ov 1-6) vs spin | 24 | 48 | 200.0 | 1 | 48.0 | 33.3 | 150.1 | 40.1 | 23.4 | anecdotal | n/a (too few balls) |
| Middle (ov 7-15) vs pace | 70 | 189 | 270.0 | 5 | 37.8 | 45.7 | 148.4 | 32.5 | 20.0 | moderate | above par [200-339] |
| Middle (ov 7-15) vs spin | 65 | 120 | 184.6 | 5 | 24.0 | 26.2 | 142.4 | 32.6 | 16.7 | moderate | above par [155-209] |
| Death (ov 16-20) vs pace | 7 | 16 | 228.6 | 1 | 16.0 | 42.9 | 173.0 | 23.4 | 24.6 | anecdotal | n/a (too few balls) |
| Death (ov 16-20) vs spin | 3 | 13 | 433.3 | 0 | - | 66.7 | 158.3 | 20.8 | 20.5 | anecdotal | n/a (too few balls) |

### Pace vs spin against other openers

Same numbers as above, but League columns are other openers only (11,130 balls), because openers face a different mix of bowlers and fields. An opener here is one of the first two different strikers of an innings; on that rule this batter opened 22 of 23 innings.

| Split | Balls | Runs | SR | Outs | Avg | Bnd% | League SR | League Avg | League Bnd% | Sample | vs par (SR, 90% interval) |
|---|--:|--:|--:|--:|--:|--:|--:|--:|--:|---|---|
| Pace | 335 | 789 | 235.5 | 16 | 49.3 | 41.5 | 162.8 | 35.6 | 26.3 | reasonable | above par [210-259] |
| Spin | 92 | 181 | 196.7 | 6 | 30.2 | 29.3 | 157.9 | 37.6 | 20.5 | moderate | within noise [158-237] |

### Bowling type against other openers

Same caveats; most rows are small.

| Split | Balls | Runs | SR | Outs | Avg | Bnd% | League SR | League Avg | League Bnd% | Sample | vs par (SR, 90% interval) |
|---|--:|--:|--:|--:|--:|--:|--:|--:|--:|---|---|
| RH pace | 209 | 458 | 219.1 | 10 | 45.8 | 37.8 | 162.1 | 33.0 | 26.1 | reasonable | above par [197-247] |
| LH pace | 55 | 114 | 207.3 | 3 | 38.0 | 38.2 | 165.7 | 45.9 | 27.3 | small | within noise [146-247] |
| RH off-spin | 37 | 61 | 164.9 | 2 | 30.5 | 21.6 | 157.1 | 40.5 | 20.4 | small | within noise [97-255] |
| RH leg-spin | 31 | 52 | 167.7 | 2 | 26.0 | 25.8 | 162.9 | 42.7 | 21.1 | small | within noise [128-212] |
| LH orthodox | 12 | 30 | 250.0 | 2 | 15.0 | 41.7 | 153.6 | 33.7 | 20.8 | anecdotal | n/a (too few balls) |
| LH wrist-spin | 12 | 38 | 316.7 | 0 | - | 50.0 | 156.9 | 30.0 | 17.8 | anecdotal | n/a (too few balls) |

### Setting vs chasing

| Split | Balls | Runs | SR | Outs | Avg | Bnd% | League SR | League Avg | League Bnd% | Sample | vs par (SR, 90% interval) |
|---|--:|--:|--:|--:|--:|--:|--:|--:|--:|---|---|
| Setting (1st innings) | 213 | 474 | 222.5 | 10 | 47.4 | 37.6 | 153.6 | 29.1 | 21.6 | reasonable | above par [183-260] |
| Chasing (2nd innings) | 236 | 554 | 234.7 | 13 | 42.6 | 41.1 | 153.2 | 29.6 | 21.9 | reasonable | above par [205-259] |

### Settling in (balls into his innings)

Dismissals counted only when he was out on a ball he faced.

| Split | Balls | Runs | SR | Outs | Avg | Bnd% | League SR | League Avg | League Bnd% | Sample | vs par (SR, 90% interval) |
|---|--:|--:|--:|--:|--:|--:|--:|--:|--:|---|---|
| Balls 1-10 | 193 | 401 | 207.8 | 5 | 80.2 | 36.8 | 138.6 | 28.9 | 19.9 | reasonable | above par [174-240] |
| Balls 11-20 | 139 | 337 | 242.4 | 9 | 37.4 | 42.4 | 165.0 | 33.5 | 23.5 | moderate | above par [214-272] |
| Ball 21+ | 117 | 290 | 247.9 | 9 | 32.2 | 40.2 | 172.9 | 28.5 | 23.8 | moderate | above par [211-286] |

## Individual bowlers (minimum 12 balls faced)

14 of 56 bowlers qualify; the rest faced fewer than 12 balls and are excluded from best/worst. Par = that bowler's overall SR conceded to every other batter in the baseline seasons. Bowler-credited dismissals only; spellings of the same bowler are merged.

Ranked by strike rate against the bowler's usual SR conceded (so a spinner who normally concedes 128 is not judged against a death bowler who concedes 166). The Outs column matters: a high SR with dismissals is a mixed result, not a clean win.

**Best matchups (furthest above the bowler's usual):**

| Bowler | Balls | Runs | SR | Outs | Bnd% | Bowler's usual SR conceded | SR vs usual |
|---|--:|--:|--:|--:|--:|--:|--:|
| Noor Ahmad | 12 | 38 | 316.7 | 0 | 50.0 | 127.9 | +189 |
| Sakib Hussain | 19 | 59 | 310.5 | 1 | 52.6 | 133.3 | +177 |
| Pat Cummins | 12 | 38 | 316.7 | 0 | 50.0 | 143.5 | +173 |
| Praful Hinge | 17 | 57 | 335.3 | 2 | 58.8 | 166.2 | +169 |
| Arshdeep Singh | 13 | 36 | 276.9 | 1 | 53.8 | 147.7 | +129 |

**Worst matchups (furthest below the bowler's usual):**

| Bowler | Balls | Runs | SR | Outs | Bnd% | Bowler's usual SR conceded | SR vs usual |
|---|--:|--:|--:|--:|--:|--:|--:|
| Mohsin Khan | 12 | 2 | 16.7 | 2 | 0.0 | 142.9 | -126 |
| Prasidh Krishna | 14 | 15 | 107.1 | 1 | 14.3 | 150.0 | -43 |
| Rashid Khan | 12 | 20 | 166.7 | 1 | 25.0 | 150.1 | +17 |
| Kagiso Rabada | 23 | 43 | 187.0 | 1 | 30.4 | 162.1 | +25 |
| Eshan Malinga | 13 | 25 | 192.3 | 0 | 30.8 | 145.9 | +46 |

_A positive 'SR vs usual' in the worst list means he still beat that bowler's norm; only the ranking is relative._

**All 14 qualifying bowlers, by balls faced:**

| Bowler | Balls | Runs | SR | Outs | Bnd% | Bowler's usual SR conceded | SR vs usual |
|---|--:|--:|--:|--:|--:|--:|--:|
| Mohammed Siraj | 35 | 68 | 194.3 | 1 | 34.3 | 143.3 | +51 |
| Kagiso Rabada | 23 | 43 | 187.0 | 1 | 30.4 | 162.1 | +25 |
| Bhuvneshwar Kumar | 19 | 39 | 205.3 | 1 | 36.8 | 137.6 | +68 |
| Sakib Hussain | 19 | 59 | 310.5 | 1 | 52.6 | 133.3 | +177 |
| Praful Hinge | 17 | 57 | 335.3 | 2 | 58.8 | 166.2 | +169 |
| Prasidh Krishna | 14 | 15 | 107.1 | 1 | 14.3 | 150.0 | -43 |
| Digvesh Singh Rathi | 13 | 26 | 200.0 | 0 | 30.8 | 146.0 | +54 |
| Eshan Malinga | 13 | 25 | 192.3 | 0 | 30.8 | 145.9 | +46 |
| Arshdeep Singh | 13 | 36 | 276.9 | 1 | 53.8 | 147.7 | +129 |
| Prince Yadav | 13 | 35 | 269.2 | 0 | 53.8 | 143.2 | +126 |
| Pat Cummins | 12 | 38 | 316.7 | 0 | 50.0 | 143.5 | +173 |
| Noor Ahmad | 12 | 38 | 316.7 | 0 | 50.0 | 127.9 | +189 |
| Mohsin Khan | 12 | 2 | 16.7 | 2 | 0.0 | 142.9 | -126 |
| Rashid Khan | 12 | 20 | 166.7 | 1 | 25.0 | 150.1 | +17 |

**Every dismissal:**

| Season | Date | Inns | Over | Bowler | How | Innings score (balls) |
|---|---|--:|--:|---|---|---|
| 2025 | 2025-04-19 | 2 | 9 | Aiden Markram | stumped | 34 (20) |
| 2025 | 2025-04-24 | 2 | 5 | Bhuvneshwar Kumar | bowled | 16 (12) |
| 2025 | 2025-04-28 | 2 | 12 | Prasidh Krishna | bowled | 101 (38) |
| 2025 | 2025-05-01 | 2 | 1 | Deepak Chahar | caught | 0 (2) |
| 2025 | 2025-05-04 | 2 | 1 | Vaibhav Arora | caught | 4 (2) |
| 2025 | 2025-05-18 | 2 | 5 | Harpreet Brar | caught | 40 (15) |
| 2025 | 2025-05-20 | 2 | 14 | R Ashwin | caught | 57 (33) |
| 2026 | 2026-03-30 | 2 | 7 | Anshul Kamboj | caught | 52 (17) |
| 2026 | 2026-04-04 | 1 | 7 | Rashid Khan | caught | 31 (18) |
| 2026 | 2026-04-07 | 1 | 5 | Shardul Thakur | caught | 39 (14) |
| 2026 | 2026-04-10 | 2 | 9 | Krunal Pandya | caught | 78 (26) |
| 2026 | 2026-04-13 | 2 | 1 | Praful Hinge | caught | 0 (1) |
| 2026 | 2026-04-19 | 1 | 9 | Varun Chakaravarthy | caught | 46 (28) |
| 2026 | 2026-04-22 | 1 | 4 | Mohsin Khan | caught | 8 (11) |
| 2026 | 2026-04-25 | 1 | 14 | Sakib Hussain | lbw | 103 (37) |
| 2026 | 2026-04-28 | 2 | 4 | Arshdeep Singh | caught | 43 (16) |
| 2026 | 2026-05-01 | 1 | 2 | Kyle Jamieson | bowled | 4 (2) |
| 2026 | 2026-05-09 | 2 | 3 | Mohammed Siraj | caught | 36 (16) |
| 2026 | 2026-05-17 | 1 | 8 | Madhav Tiwari | caught | 46 (21) |
| 2026 | 2026-05-19 | 2 | 14 | Mohsin Khan | caught | 93 (38) |
| 2026 | 2026-05-24 | 1 | 5 | Deepak Chahar | caught | 4 (6) |
| 2026 | 2026-05-27 | 1 | 8 | Praful Hinge | caught | 97 (29) |
| 2026 | 2026-05-29 | 1 | 18 | Kagiso Rabada | caught | 96 (47) |

_0 run-out(s) are excluded from bowler-based splits._

## Data checks

- PASS: phase splits add up to overall balls (449 vs 449)
- PASS: setting/chasing splits add up to overall balls (449 vs 449)
- PASS: balls-into-innings splits add up to overall balls (449 vs 449)
- PASS: pace + spin + unlabelled bowlers add up to overall balls (449 vs 449)
- PASS: 2026 first 39 matches vs data/ipl2026/batting_stats.csv, exact: runs 357/357, balls 152/152, fours 31/31, sixes 32/32

## Data notes

Bowler spellings that might be the same person but were NOT merged because more than one candidate shares the initial and surname (each stays separate, which can split a bowler's balls across two rows): A Singh, Abhinandan Singh, Akash Singh, Anureet Singh, Arshdeep Singh; Abhishek Sharma, Ankit Sharma, Ashok Sharma; Aman Hakim Khan, Arshad Khan, Avesh Khan; C Green, CJ Green, Cameron Green; M Shahrukh Khan, Mohsin Khan, Musheer Khan; Monu Kumar, Mukesh Kumar; PM Sarvesh Kumar, Shivang Kumar, Sumit Kumar.
