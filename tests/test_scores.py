import unittest

from verify import score


class AuditTests(unittest.TestCase):
    def test_real_predictions_are_rescored_and_missing_rows_fail(self):
        import json

        from sales import evaluation

        rows = [dict(input=x, expected=y, generated=json.dumps(y)) for x, y in evaluation()]
        rows[0]["generated"] = "incomplete"
        self.assertEqual(score("sales", rows)["exact"], len(rows) - 1)
        for corrupt in (rows[:-1], rows[::-1], [rows[0] | dict(expected={}), *rows[1:]]):
            with self.assertRaises(ValueError):
                score("sales", corrupt)
