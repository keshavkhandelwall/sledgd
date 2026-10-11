# Data inventory (matchup analysis, step 1)

_Generated 2026-10-11 from files already in the repo. Nothing was fetched._

## Answer to the key question

**Ball-by-ball (per-delivery) data exists.** Two files carry batter, bowler, over, runs and dismissal for every delivery:
- `ml-pipeline/IPL.csv` (identical copy: `stumpd-backend/ipl_data.csv`): 278,205 deliveries, IPL 2008-2025, 64 columns.
- `ml-pipeline/data/ipl2026/deliveries.csv`: 17,477 deliveries, all 74 matches of IPL 2026 (28 Mar to 31 May 2026).

**Not in any file: bowling style / bowling arm / pace-or-spin.** No column or table in the repo says whether a bowler is pace or spin, or left- or right-arm. (Header search across every CSV and the SQLite tables: the only hits are `match_type`, `extra_type`, `wicket_type`.) Pace-vs-spin and bowling-type splits therefore need an outside lookup; see `data/bowler_styles.csv` (hand-assigned, unverified).

Also absent: batter handedness, shot type, line and length, fielding positions, and batting position in the 2026 file.

## Vaibhav Suryavanshi in the data

| Spelling | Where | Notes |
|---|---|---|
| `V Suryavanshi` | IPL.csv, stumpd-backend/ipl_data.csv, data/raw/ipl_ball_by_ball_2008_2026.csv, data/raw/player_stats.csv | 2025 only, Rajasthan Royals |
| `Vaibhav Sooryavanshi` | data/ipl2026/deliveries.csv, squads.csv, batting_stats.csv, data/raw/player_stats.csv | 2026 only, RR (note the *Soo* spelling) |
| `Vaibhav Arora` | both | a different player (a bowler); not merged |

| | Innings | Deliveries bowled to him | Balls faced | Runs | Dismissals |
|---|--:|--:|--:|--:|--:|
| 2025 | 7 | 129 (7 wides) | 122 | 252 | 7 |
| 2026 | 16 | 342 (15 wides) | 327 | 776 | 16 |
| **Total** | **23** | **471** | **449** | **1,028** | **23** |

**Small sample.** 449 balls in 23 innings is enough for season and phase totals, but every further cut is thin: 10 balls in the death overs, 12 balls each against left-arm orthodox and left-arm wrist-spin, 24 balls against spin in the powerplay.

## Every data file

### `ml-pipeline/IPL.csv`  (107.54 MB)

278,205 rows, 64 columns.

Columns: `Unnamed: 0, match_id, date, match_type, event_name, innings, batting_team, bowling_team, over, ball, ball_no, batter, bat_pos, runs_batter, balls_faced, bowler, valid_ball, runs_extras, runs_total, runs_bowler, runs_not_boundary, extra_type, non_striker, non_striker_pos, wicket_kind, player_out, fielders, runs_target, review_batter, team_reviewed, review_decision, umpire, umpires_call, player_of_match, match_won_by, win_outcome, toss_winner, toss_decision, venue, city, day, month, year, season, gender, team_type, superover_winner, result_type, method, balls_per_over, overs, event_match_no, stage, match_number, team_runs, team_balls, team_wicket, new_batter, batter_runs, batter_balls, bowler_wicket, batting_partners, next_batter, striker_out`

Sample (first 2 rows, selected columns):

```
 match_id       date  innings  over  ball      batter  bowler  balls_faced  runs_batter wicket_kind player_out  bowler_wicket
   335982 2008-04-18        1     0     1  SC Ganguly P Kumar            1            0         NaN        NaN              0
   335982 2008-04-18        1     0     2 BB McCullum P Kumar            1            0         NaN        NaN              0
```

Dismissal columns: `wicket_kind`, `player_out`, `bowler_wicket`. Over is 0-19 (0 = first over). `balls_faced` is 0 on wides. No bowling-style column.

### `ml-pipeline/data/ipl2026/deliveries.csv`  (2.34 MB)

17,477 rows, 19 columns.

Columns: `match_no, date, stage, venue, batting_team, bowling_team, innings, over, striker, bowler, runs_of_bat, extras, wide, legbyes, byes, noballs, wicket_type, player_dismissed, fielder`

Sample (first 2 rows, selected columns):

```
 match_no         date        stage                            venue batting_team bowling_team  innings  over     striker
        1 Mar 28, 2026 League stage M.Chinnaswamy Stadium, Bengaluru          SRH          RCB        1   0.1 Travis Head
        1 Mar 28, 2026 League stage M.Chinnaswamy Stadium, Bengaluru          SRH          RCB        1   0.2 Travis Head
```

`over` is like 0.1 (first ball of the first over; a wide shares the number of the ball before it). No non-striker, no batting position, no overthrow flag.

### `ml-pipeline/data/raw/ipl_ball_by_ball_2008_2026.csv`  (116.57 MB)

287,231 rows, 64 columns.

Columns: `Unnamed: 0, match_id, date, match_type, event_name, innings, batting_team, bowling_team, over, ball, ball_no, batter, bat_pos, runs_batter, balls_faced, bowler, valid_ball, runs_extras, runs_total, runs_bowler, runs_not_boundary, extra_type, non_striker, non_striker_pos, wicket_kind, player_out, fielders, runs_target, review_batter, team_reviewed, review_decision, umpire, umpires_call, player_of_match, match_won_by, win_outcome, toss_winner, toss_decision, venue, city, day, month, year, season, gender, team_type, superover_winner, result_type, method, balls_per_over, overs, event_match_no, stage, match_number, team_runs, team_balls, team_wicket, new_batter, batter_runs, batter_balls, bowler_wicket, batting_partners, next_batter, striker_out`

Sample (first 2 rows, selected columns):

```
 match_id       date  innings  over      batter  bowler  balls_faced  runs_batter
   335982 2008-04-18        1   0.0  SC Ganguly P Kumar            1            0
   335982 2008-04-18        1   0.0 BB McCullum P Kumar            1            0
```

Repo-built merge of the two files above. **Not used for the matchup analysis**: its 2026 rows have no `over` (the merge script drops it), so phase splits are impossible from it.

### `ml-pipeline/data/ipl2026/squads.csv`  (0.01 MB)

257 rows, 6 columns.

Columns: `team_no, team_name, player, nationality, role, designation`

Sample (first 2 rows):

```
 team_no      team_name        player nationality        role designation
       1 Mumbai Indians Hardik Pandya      Indian All Rounder     Captain
       1 Mumbai Indians  Rohit Sharma      Indian      Batter         NaN
```

### `ml-pipeline/data/ipl2026/batting_stats.csv`  (0.00 MB)

15 rows, 17 columns.

Columns: `position, batsman, team, matches, innings, runs, impact, average, strike_rate, not_outs, high_score, balls_faced, hundreds, fifties, ducks, fours, sixes`

Sample (first 2 rows, selected columns):

```
 position         batsman team  matches  innings  runs  impact  average  strike_rate
        1 Abhishek Sharma  SRH        8        8   380   395.6    54.28       212.29
        2        KL Rahul   DC        8        8   358   317.6    51.14       185.49
```

### `ml-pipeline/data/ipl2026/bowling_stats.csv`  (0.00 MB)

15 rows, 17 columns.

Columns: `position, bowler, team, matches, innings, wickets, economy, impact, bbi, overs, balls, dot_balls, maiden_overs, runs, avg, 4wh, 5wh`

Sample (first 2 rows, selected columns):

```
 position            bowler team  matches  innings  wickets  economy  impact   bbi
        1 Bhuvneshwar Kumar  RCB        8        8       14     7.61   351.0  3--5
        2     Anshul Kamboj  CSK        8        8       14     8.56   284.8 3--22
```

### `ml-pipeline/data/ipl2026/fielding_stats.csv`  (0.00 MB)

15 rows, 6 columns.

Columns: `rank, player, team, matches, catches, cpm`

Sample (first 2 rows):

```
 rank           player team  matches  catches   cpm
    1      Rinku Singh  KKR        8        9 1.285
    2 Devdutt Padikkal  RCB        8        9 1.125
```

### `ml-pipeline/data/ipl2026/matches.csv`  (0.01 MB)

39 rows, 23 columns.

Columns: `match_id, date, venue, team1, team2, stage, toss_winner, toss_decision, first_ings_score, first_ings_wkts, second_ings_score, second_ings_wkts, match_result, match_winner, wb_runs, wb_wickets, balls_left, player_of_the_match, top_scorer, highscore, best_bowling, best_bowling_figure, super_over_match`

Sample (first 2 rows, selected columns):

```
 match_id           date                             venue team1 team2  stage toss_winner toss_decision  first_ings_score
        1 March 28, 2026 M. Chinnaswamy Stadium, Bangalore   RCB   SRH League         RCB          Bowl             201.0
        2 March 29, 2026          Wankhede Stadium, Mumbai    MI   KKR League          MI          Bowl             220.0
```

### `ml-pipeline/data/ipl2026/venues.csv`  (0.00 MB)

12 rows, 5 columns.

Columns: `venue_stadium, city, state, capacity, home_team`

Sample (first 2 rows):

```
        venue_stadium      city       state  capacity home_team
Narendra Modi Stadium Ahmedabad      Gujrat    132000        GT
     Wankhede Stadium    Mumbai Maharashtra     33108        MI
```

### `ml-pipeline/data/ipl2026/points_table.csv`  (0.00 MB)

10 rows, 9 columns.

Columns: `position, team, matches, wins, defeats, ties, abandoned, points, nrr`

Sample (first 2 rows):

```
 position                        team  matches  wins  defeats  ties  abandoned  points   nrr
        1                Punjab Kings        7     6        0     0          1      13 1.333
        2 Royal Challengers Bengaluru        8     6        2     0          0      12 1.919
```

### `ml-pipeline/ipl-2026-UTC.csv`  (0.01 MB)

70 rows, 7 columns.

Columns: `Match Number, Round Number, Date, Location, Home Team, Away Team, Result`

Sample (first 2 rows):

```
 Match Number  Round Number             Date              Location                   Home Team             Away Team  Result
            1             1 28/03/2026 14:00 M Chinnaswamy Stadium Royal Challengers Bengaluru   Sunrisers Hyderabad     NaN
            2             1 29/03/2026 14:00      Wankhede Stadium              Mumbai Indians Kolkata Knight Riders     NaN
```

### `ml-pipeline/data/raw/player_stats.csv`  (0.18 MB)

2,408 rows, 10 columns.

Columns: `season, player_name, team, role, batting_avg, batting_sr, runs_scored, wickets, bowling_avg, economy`

Sample (first 2 rows, selected columns):

```
 season player_name team role  batting_avg  batting_sr  runs_scored  wickets  bowling_avg
   2008    A Kumble  RCB Bowl          0.0         0.0          0.0      7.0    42.000000
   2008    A Mishra   DC Bowl          0.0         0.0          0.0     11.0    12.181818
```

### `ml-pipeline/data/raw/matches.csv`  (0.10 MB)

1,184 rows, 12 columns.

Columns: `id, season, team1, team2, toss_winner, toss_decision, winner, win_by_runs, win_by_wickets, venue, city, stage`

Sample (first 2 rows, selected columns):

```
 id  season team1 team2 toss_winner toss_decision winner  win_by_runs  win_by_wickets
  1    2008   KKR   RCB         RCB         field    KKR          140               0
  2    2008   CSK  PBKS         CSK           bat    CSK           33               0
```

### `ml-pipeline/data/processed/matches_processed.csv`  (0.21 MB)

2,340 rows, 15 columns.

Columns: `match_id, season, team1, team2, toss_winner, toss_decision, winner, win_by_runs, win_by_wickets, venue, city, stage, team1_won, toss_won_by_team1, toss_decision_bat`

Sample (first 2 rows, selected columns):

```
 match_id  season team1 team2 toss_winner toss_decision winner  win_by_runs  win_by_wickets
      -58    2008    RR   CSK          RR         field     RR            0               3
      -57    2008   CSK  PBKS        PBKS           bat    CSK            0               9
```

### `ml-pipeline/data/processed/features.csv`  (1.17 MB)

2,340 rows, 42 columns.

Columns: `match_id, season, team1, team2, toss_won_by_team1, toss_decision_bat, t1_alltime_wr, t2_alltime_wr, wr_diff, t1_last3yr_wr, t2_last3yr_wr, last3yr_wr_diff, t1_recent_form, t2_recent_form, form_diff, t1_season_form, t2_season_form, h2h_t1_wr, t1_venue_wr, t2_venue_wr, venue_wr_diff, t1_is_home, t2_is_home, t1_recent_titles, t2_recent_titles, recent_title_diff, venue_avg_score, venue_toss_impact, venue_size, t1_batting_str, t2_batting_str, batting_str_diff, t1_bowling_str, t2_bowling_str, bowling_str_diff, t1_batting_sr, t2_batting_sr, batting_sr_diff, t1_bowling_sr, t2_bowling_sr, bowling_sr_diff, team1_won`

Sample (first 2 rows, selected columns):

```
 match_id  season team1 team2  toss_won_by_team1  toss_decision_bat  t1_alltime_wr  t2_alltime_wr   wr_diff
      -58    2008    RR   CSK                  1                  0       0.497917       0.554983 -0.057066
      -57    2008   CSK  PBKS                  0                  1       0.554983       0.472015  0.082968
```

### `ml-pipeline/data/processed/batting_positions.csv`  (0.06 MB)

2,954 rows, 3 columns.

Columns: `season, name, pos`

Sample (first 2 rows):

```
 season     name  pos
   2008 A Chopra    2
   2008 A Kumble   10
```

### `ml-pipeline/data/bowler_styles.csv`  (0.01 MB)

134 rows, columns `names, category, confidence`. **Hand-assigned, unverified.** Written for this analysis; not from the match data.

### `ml-pipeline/data/sentiment/cricket_comments_labelled.csv`  (0.01 MB)

146 rows, 3 columns.

Columns: `text, label, split`

Sample (first 2 rows):

```
                                            text    label split
                  What a knock by Kohli tonight! positive   dev
Absolute howler from the umpire cost us the game negative   dev
```

### `public/players.csv`  (0.03 MB)

995 rows, 3 columns.

Columns: `Unnamed: 0, image, player`

Sample (first 2 rows):

```
 Unnamed: 0          image            player
          0 5b7aacbc7c.jpg bhuvneshwar_kumar
          1 97c6d8b7ac.jpg   ravindra_jadeja
```

### `ml-pipeline/data/db/ipl.db`  (0.45 MB)

SQLite, built by the pipeline from the files above. Tables (rows): `teams` (15), `venues` (64), `matches` (1,184), `season_stats` (166), `head_to_head` (638), `player_stats` (2,408). Season-level aggregates only; no per-delivery data.

### `cricket_data.json`

Live/recent international T20I scores. Top-level keys: `live_matches, recent_matches, total_matches, last_updated`. Match-level only; not IPL ball-by-ball.

### `ml-pipeline/outputs/results/*.json`

Model outputs (not match data): `ipl_2027_matchup_probabilities.json`, `model_results.json`, `prediction_2027.json`, `sentiment_results.json`, `shap_global_importance.json`, `squad_model_results.json`, `unbeaten_pools.json`. Aggregated predictions, metrics and draft pools; no per-delivery data.

### `ml-pipeline/outputs/models/*.pkl`

Trained model files. Not data.

### `stumpd-backend/ipl_data.csv`

Byte-for-byte copy of `ml-pipeline/IPL.csv`: confirmed identical (md5).

## Cross-checks done on the 2026 file

- `data/ipl2026/README.md` states 776 runs, 72 sixes and a strike rate of 237.31 for him. The deliveries file gives 776 runs, 72 sixes and 776/327 = 237.31.
- `batting_stats.csv` (a snapshot of the first 39 matches) says 357 runs, 152 balls, 31 fours, 32 sixes. Recomputed from deliveries for the same window: identical.
- 2025: 252 runs off 122 balls from IPL.csv.

## A discrepancy in the repo (not part of this analysis)

`data/ipl2026/deliveries.csv` covers 74 matches, but `matches.csv` lists only 39 and `merge_2026.py` keeps only matches present there (38 completed). The repo's merged training file and the ML pipeline therefore use the first 38 matches of 2026 and ignore matches 40-74. `data/ipl2026/README.md` is also inconsistent with the deliveries file on coverage.
