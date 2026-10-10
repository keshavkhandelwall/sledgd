"""
Unit tests for review sentiment (src/nlp).
"""
import os
import sys
import unittest

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
from src.nlp.sentiment import label_for, score


class TestLabels(unittest.TestCase):
    def test_thresholds(self):
        self.assertEqual(label_for(0.05), "positive")
        self.assertEqual(label_for(-0.05), "negative")
        self.assertEqual(label_for(0.0), "neutral")


class TestCricketLexicon(unittest.TestCase):
    def test_cricket_praise_is_positive(self):
        for text in ["What a knock by Kohli!", "Masterclass \U0001F525\U0001F525", "That was a screamer"]:
            self.assertEqual(score(text)["label"], "positive", text)

    def test_cricket_criticism_is_negative(self):
        for text in ["Absolute howler from the umpire", "Chokers as always", "Golden duck again"]:
            self.assertEqual(score(text)["label"], "negative", text)

    def test_hinglish(self):
        self.assertEqual(score("zabardast batting")["label"], "positive")
        self.assertEqual(score("bakwaas umpiring")["label"], "negative")

    def test_stock_vader_misses_cricket_terms(self):
        # The baseline the cricket lexicon improves on
        self.assertEqual(score("What a knock by Kohli!", "vader")["label"], "neutral")
        self.assertEqual(score("Masterclass \U0001F525\U0001F525", "vader")["label"], "negative")

    def test_empty_comment_is_neutral(self):
        self.assertEqual(score("")["label"], "neutral")


if __name__ == "__main__":
    unittest.main(verbosity=2)
