"""
Tests for batter_matchups.py: name merging, the statistics helpers, and the
Vaibhav Suryavanshi totals (which were also checked by hand against
data/ipl2026/batting_stats.csv and the 2026 README).
"""
import os
import sys
import unittest

import numpy as np
import pandas as pd

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
import batter_matchups as bm


class TestNameMerging(unittest.TestCase):
    def setUp(self):
        self.names = ["JJ Bumrah", "Jasprit Bumrah", "DL Chahar", "Deepak Chahar", "RD Chahar",
                      "Rahul Chahar", "M Prasidh Krishna", "Prasidh Krishna",
                      "Sandeep Sharma", "Shivam Sharma", "S Sharma"]
        self.canon, self.ambiguous = bm.build_alias_map(self.names)

    def test_initials_join_full_name(self):
        self.assertEqual(self.canon["JJ Bumrah"], self.canon["Jasprit Bumrah"])
        self.assertEqual(self.canon["M Prasidh Krishna"], self.canon["Prasidh Krishna"])

    def test_middle_initial_does_not_join_the_wrong_chahar(self):
        self.assertEqual(self.canon["DL Chahar"], self.canon["Deepak Chahar"])
        self.assertEqual(self.canon["RD Chahar"], self.canon["Rahul Chahar"])
        self.assertNotEqual(self.canon["Deepak Chahar"], self.canon["Rahul Chahar"])

    def test_ambiguous_names_are_left_alone(self):
        self.assertNotEqual(self.canon["Sandeep Sharma"], self.canon["Shivam Sharma"])
        self.assertNotEqual(self.canon["S Sharma"], self.canon["Sandeep Sharma"])
        self.assertTrue(any("Sandeep Sharma" in members for _, members in self.ambiguous))

    def test_explicit_alias_groups(self):
        canon, _ = bm.build_alias_map(["CV Varun", "Varun Chakaravarthy"], [["Varun Chakaravarthy", "CV Varun"]])
        self.assertEqual(canon["CV Varun"], canon["Varun Chakaravarthy"])


class TestOpenerTag(unittest.TestCase):
    def test_first_two_strikers_of_each_innings(self):
        df = pd.DataFrame({"innings_key": ["a"] * 4 + ["b"] * 2, "batter": ["X", "Y", "X", "Z", "P", "Q"],
                           "order": range(6), "over": [0] * 6, "innings": [1] * 6, "bowler": ["B"] * 6,
                           "faced": [1] * 6, "is_out": [0] * 6, "bowler_wicket": [0] * 6,
                           "player_out": [None] * 6})
        out = bm.add_tags(df, {}, {})
        self.assertEqual(out["is_opener"].tolist(), [True, True, True, False, True, True])


class TestStats(unittest.TestCase):
    def frame(self):
        return pd.DataFrame({"faced": [1, 1, 1, 1], "runs": [4, 0, 6, 1], "boundary": [1, 0, 1, 0],
                             "is_out": [0, 0, 0, 1], "innings_key": ["a", "a", "b", "b"]})

    def test_stats_frame(self):
        s = bm.stats_frame(self.frame(), "is_out")
        self.assertEqual((s["balls"], s["runs"], s["outs"]), (4, 11, 1))
        self.assertAlmostEqual(s["sr"], 275.0)
        self.assertAlmostEqual(s["avg"], 11.0)
        self.assertAlmostEqual(s["bnd"], 50.0)

    def test_no_dismissal_gives_nan_average(self):
        f = self.frame().assign(is_out=0)
        self.assertTrue(np.isnan(bm.stats_frame(f, "is_out")["avg"]))

    def test_sample_labels(self):
        self.assertEqual(bm.sample_label(10), "anecdotal")
        self.assertEqual(bm.sample_label(40), "small")
        self.assertEqual(bm.sample_label(100), "moderate")
        self.assertEqual(bm.sample_label(300), "reasonable")

    def test_verdict_withheld_for_tiny_samples(self):
        self.assertTrue(bm.verdict({"balls": 10}, (100, 300), 150).startswith("n/a"))
        self.assertEqual(bm.verdict({"balls": 100}, (160, 220), 150), "above par")
        self.assertEqual(bm.verdict({"balls": 100}, (100, 140), 150), "below par")
        self.assertEqual(bm.verdict({"balls": 100}, (120, 180), 150), "within noise")

    def test_bootstrap_interval_contains_point_estimate(self):
        f = pd.DataFrame({"faced": [1] * 40, "runs": [6, 0, 1, 4] * 10, "innings_key": [str(i // 4) for i in range(40)]})
        lo, hi = bm.boot_sr_ci(f, np.random.default_rng(0))
        self.assertLessEqual(lo, 275.0)
        self.assertGreaterEqual(hi, 275.0)


@unittest.skipUnless(os.path.exists(bm.IPL_CSV) and os.path.exists(bm.IPL26_CSV), "ball-by-ball data not present")
class TestSuryavanshiTotals(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.res = bm.run("Vaibhav Suryavanshi", 12, "same-seasons", bm.STYLES_CSV, True)

    def test_both_spellings_joined(self):
        self.assertEqual(sorted(self.res["spellings"]), ["V Suryavanshi", "Vaibhav Sooryavanshi"])

    def test_totals(self):
        o = self.res["overall"]
        self.assertEqual((o["balls"], o["runs"], o["outs"]), (449, 1028, 23))
        self.assertEqual(self.res["innings"], 23)

    def test_seasons(self):
        by = {r["split"]: r for r in self.res["tables"]["season"]}
        self.assertEqual((by[2025]["balls"], by[2025]["runs"]), (122, 252))
        self.assertEqual((by[2026]["balls"], by[2026]["runs"]), (327, 776))

    def test_opener_par_uses_other_openers_and_keeps_his_numbers(self):
        t = self.res["tables"]
        for a, b in zip(t["type"], t["opener_type"]):
            self.assertEqual((a["balls"], a["runs"], a["outs"]), (b["balls"], b["runs"], b["outs"]))
            self.assertLess(b["lg_balls"], a["lg_balls"])
        oc = self.res["opener_check"]
        self.assertEqual(oc["innings_batted"], self.res["innings"])
        self.assertLessEqual(oc["innings_opened"], oc["innings_batted"])

    def test_all_internal_checks_pass(self):
        self.assertTrue(all(ok for _, ok in self.res["checks"]), self.res["checks"])


if __name__ == "__main__":
    unittest.main(verbosity=2)
