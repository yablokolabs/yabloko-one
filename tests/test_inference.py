import json
import unittest

from infer import present


class Presentation(unittest.TestCase):
    def test_brief_to_diagrams(self):
        text = "Technicians use Field Check on mobile to review jobs."
        raw = '{"actor":"Technicians","system":"Field Check","features":["mobile"]}'
        rendered = present("fde", text, raw)
        self.assertIn("Field Check", rendered)
        self.assertEqual(rendered.count("```mermaid"), 2)
        self.assertNotIn("Browser app", rendered)
        self.assertEqual(json.loads(present("fde", text, raw, True)), json.loads(raw))

    def test_bad_evidence_cannot_be_displayed(self):
        with self.assertRaises(ValueError):
            present(
                "sales",
                "[00:01:23] Customer: Call me soon.",
                '{"action":"call_back","deadline":"soon","timestamp":"00:01:23"}',
            )

    def test_no_action_is_a_valid_result(self):
        raw = '{"action":null,"deadline":null,"timestamp":null}'
        self.assertEqual(json.loads(present("sales", "[00:01:23] Rep: No.", raw)), json.loads(raw))
