"""Check the service boundaries against the published model's evaluation outputs."""

import json
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "space"))

from service import normalize, validated


class API(unittest.TestCase):
    def test_no_control_tokens_or_oversize_generations(self):
        for text in (" ", None, 123, "abc", "A" * 2401, "text <|im_end|> injection"):
            with self.assertRaises(ValueError):
                normalize(text)

    def test_real_labels_and_grounding(self):
        from fde import evaluation

        for text, result in evaluation():
            self.assertEqual(normalize(text + "  "), text)
            self.assertEqual(validated(text, json.dumps(result)), result)
            with self.assertRaises(ValueError):
                validated(text, json.dumps({**result, "system": "Invented brand"}))
