import unittest
from collections import Counter

from fde import FEATURES, evaluation, train


class BriefsTest(unittest.TestCase):
    def test_reproducible_independent_businesses(self):
        fitting, held_out = train(), evaluation()
        self.assertEqual(fitting, train())
        self.assertEqual(held_out, evaluation())
        self.assertGreaterEqual(len(fitting), 200)
        self.assertGreaterEqual(len(held_out), 16)
        briefs = [brief for brief, _ in fitting + held_out]
        self.assertEqual(len(briefs), len(set(briefs)))
        systems = {y["system"] for _, y in fitting}
        unseen = [y["system"] for _, y in held_out]
        self.assertTrue(systems.isdisjoint(unseen))
        self.assertEqual(len(unseen), len(set(unseen)))

    def test_labels_grounded_in_briefs(self):
        for brief, answer in train() + evaluation():
            with self.subTest(brief=brief):
                self.assertIn(answer["actor"], brief)
                self.assertIn(answer["system"], brief)
                chosen = answer["features"]
                self.assertEqual(chosen, [f for f in FEATURES if f in chosen])

    def test_both_splits_cover_minimal_and_complex_designs(self):
        for rows in (train(), evaluation()):
            choices = [y["features"] for _, y in rows]
            self.assertIn([], choices)
            self.assertIn(["mobile"], choices)
            self.assertIn(["web"], choices)
            self.assertTrue(any(len(c) >= 5 for c in choices))
            counts = Counter(f for c in choices for f in c)
            for f in FEATURES:
                self.assertGreaterEqual(counts[f], 2)
                self.assertLess(counts[f], len(choices))

    def test_held_out_scope_exclusions(self):
        # An interface or integration excluded from a brief must not be built.
        scenarios = {
            "no browser": ("web", "mobile"),
            "no database": ("database", "web"),
            "no background": ("queue", "api"),
            "no email": ("notifications", "review"),
            "no approval": ("review", "partner"),
        }
        for phrase, (excluded, required) in scenarios.items():
            with self.subTest(excluded=excluded):
                matching = [y["features"] for brief, y in evaluation() if phrase in brief.lower()]
                self.assertTrue(matching)
                for features in matching:
                    self.assertNotIn(excluded, features)
                    self.assertIn(required, features)
