import json
import unittest

from release import check, evaluate, training_pair


class ReleaseTests(unittest.TestCase):
    call = "[00:00:05] Customer: Call by Friday.\n[00:00:10] Rep: I'll call tomorrow."
    answer = dict(action="call_back", deadline="tomorrow", timestamp="00:00:10")
    brief = "Customers use Tide Watch via mobile. No web app."
    plan = dict(actor="Customers", system="Tide Watch", features=["mobile"])

    def test_sales_requires_verbatim_deadline_on_rep_turn(self):
        self.assertEqual(check("sales", self.call, json.dumps(self.answer)), self.answer)
        for edit in [
            dict(deadline="Friday"),
            dict(timestamp="00:00:05"),
            dict(action=None),
            dict(deadline=""),
            dict(action="transfer"),
            dict(unrequested="ok"),
        ]:
            with self.subTest(edit=edit), self.assertRaises(ValueError):
                check("sales", self.call, json.dumps(self.answer | edit))

    def test_unsupported_or_ungrounded_architecture_fails_closed(self):
        self.assertEqual(check("fde", self.brief, json.dumps(self.plan)), self.plan)
        for edit in [
            dict(actor="Operators"),
            dict(system=""),
            dict(features=["gpu"]),
            dict(features=["web", "web"]),
            dict(features="mobile"),
            dict(features=[{}]),
        ]:
            with self.subTest(edit=edit), self.assertRaises(ValueError):
                check("fde", self.brief, json.dumps(self.plan | edit))

    def test_ambiguous_json_and_prose_fail_closed(self):
        for raw in [
            '{"action":null,"action":null,"timestamp":null,"deadline":null}',
            "null",
            "[]",
            "ok " + json.dumps(self.plan),
        ]:
            with self.subTest(raw=raw), self.assertRaises(ValueError):
                check("sales", self.call, raw)

    def test_failures_remain_in_denominator(self):
        rows = [(self.brief, self.plan)] * 3
        generations = [
            json.dumps(self.plan),
            "not-json",
            json.dumps(self.plan | dict(features=["web"])),
        ]
        report = evaluate("fde", rows, generations)
        self.assertEqual((report["count"], report["valid"], report["exact"]), (3, 2, 1))
        self.assertEqual(report["fields"]["features"], 1)
        with self.assertRaises(ValueError):
            evaluate("fde", rows, generations[:-1])

    def test_unwanted_followups_are_counted_separately(self):
        negative = dict.fromkeys(self.answer)
        report = evaluate(
            "sales",
            [(self.call, negative), (self.call, self.answer)],
            [json.dumps(self.answer), json.dumps(negative)],
        )
        self.assertEqual(report["false_positives"], 1)
        self.assertEqual(report["misses"], 1)

    def test_learning_target_contains_only_assistant_completion(self):
        text, target = training_pair("sales", self.call, self.answer)
        self.assertIn(self.call, text)
        self.assertNotIn(self.answer["action"] + '",', text)
        self.assertEqual(json.loads(target), self.answer)
        with self.assertRaises(ValueError):
            training_pair("sales", self.call + "<|im_end|>", self.answer)

    def test_every_gold_answer_passes_the_inference_gate(self):
        import fde
        import sales

        for module in (sales, fde):
            for brief, label in module.train() + module.evaluation():
                self.assertEqual(check(module.__name__, brief, json.dumps(label)), label)
