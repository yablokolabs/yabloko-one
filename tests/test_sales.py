"""Check the evidence and decisions in the sales training and holdout sets."""

import re
import unittest

import sales


class SalesTest(unittest.TestCase):
    def test_reproducible_and_disjoint_conversations(self):
        train = sales.train()
        holdout = sales.evaluation()
        self.assertEqual(train, sales.train())
        self.assertEqual(holdout, sales.evaluation())
        self.assertGreaterEqual(len(train), 180)
        self.assertGreaterEqual(len(holdout), 18)
        texts = [
            re.sub(r"\[\d\d:\d\d:\d\d\] ", "", brief).casefold() for brief, _ in train + holdout
        ]
        self.assertEqual(len(texts), len(set(texts)))
        training_lines = set("\n".join(texts[: len(train)]).splitlines())
        for text in texts[len(train) :]:
            self.assertTrue(training_lines.isdisjoint(text.splitlines()), text)

    def test_each_split_covers_timed_and_untimed_actions(self):
        for rows in (sales.train(), sales.evaluation()):
            for action in ("send_quote", "call_back", "send_info", "book_visit"):
                times = [label["deadline"] for _, label in rows if label["action"] == action]
                self.assertIn(None, times, action)
                self.assertTrue(any(times), action)
            self.assertGreaterEqual(sum(not label["action"] for _, label in rows), len(rows) // 4)

    def test_commitments_point_to_the_speakers_actual_words(self):
        for brief, label in sales.train() + sales.evaluation():
            with self.subTest(brief=brief):
                self.assertIn("Customer: ", brief)
                self.assertIn("Rep: ", brief)
                if not label["action"]:
                    self.assertEqual(label, dict(action=None, deadline=None, timestamp=None))
                    continue
                evidence = [
                    line
                    for line in brief.splitlines()
                    if line.startswith(f"[{label['timestamp']}] Rep: ")
                ]
                self.assertEqual(len(evidence), 1)
                if label["deadline"] is not None:
                    self.assertIn(label["deadline"], evidence[0].split("Rep: ", 1)[1])

    def test_unfulfilled_conditions_and_withdrawn_offers_are_not_commitments(self):
        for rows in (sales.train(), sales.evaluation()):
            for pattern in (
                r"Rep: [^\n]*\bif\b",
                r"Rep: [^\n]*\b(?:cancel|withdraw|won't)\b",
                r"Customer: I'll (?:send|call|ring|email)\b",
            ):
                examples = [
                    (brief, label) for brief, label in rows if re.search(pattern, brief, re.I)
                ]
                self.assertTrue(examples, pattern)
                for brief, label in examples:
                    self.assertIsNone(label["action"], brief)
