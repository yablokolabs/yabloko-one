"""Check the public report and the actual relationships in both diagrams."""

import re
import unittest
from itertools import product

from diagrams import render


def report(features, actor="Residents", system="Permit desk"):
    return render({"actor": actor, "system": system, "features": features})


def charts(markdown):
    found = re.findall(r"```mermaid\n(.*?)\n```", markdown, re.DOTALL)
    if len(found) != 2:
        raise AssertionError(f"Expected two Mermaid diagrams, got {len(found)}")
    return found


class DiagramTests(unittest.TestCase):
    def test_minimal_scope_has_no_invented_dependencies(self):
        context, containers = charts(report([]))
        for chart in context, containers:
            self.assertIn("Residents", chart)
            self.assertIn("Permit desk", chart)
            self.assertEqual(chart.count("-->"), 1)
            self.assertNotRegex(chart, r"(?i)database|queue|partner|mobile|browser")
        self.assertNotIn("subgraph", context)
        self.assertIn("subgraph", containers)

    def test_only_requested_interfaces_and_background_work(self):
        context, containers = charts(report(["mobile", "files", "queue", "notifications"]))
        self.assertNotRegex(context, r"(?i)worker|queue|object storage")
        self.assertIn("Notification", context)
        self.assertNotIn("Browser", containers)
        self.assertRegex(containers, r"actor -->\|[^|]+\| mobile")
        self.assertRegex(containers, r"mobile -->\|[^|]*HTTPS[^|]*\| app")
        self.assertRegex(containers, r"app -->\|[^|]+\| queue")
        self.assertRegex(containers, r"queue -->\|[^|]+\| worker")
        self.assertRegex(containers, r"worker -->\|[^|]+\| notify")
        self.assertRegex(containers, r"app -->\|[^|]+\| files")

    def test_all_combinations_have_connected_labelled_graphs(self):
        options = {
            "web": "Browser app",
            "mobile": "Mobile app",
            "api": "Client application",
            "database": "Relational database",
            "files": "Object storage",
            "queue": "Message queue",
            "partner": "Partner",
            "review": "Reviewer",
            "notifications": "Notification provider",
        }
        for enabled in product((False, True), repeat=len(options)):
            choices = [f for f, show in zip(options, enabled, strict=True) if show]
            context, containers = charts(report(choices))
            for feature, label in options.items():
                self.assertEqual(label in containers, feature in choices, choices)
                external = feature in {"api", "partner", "review", "notifications"}
                self.assertEqual(label in context, external and feature in choices, choices)
            self.assertEqual("Worker service" in containers, "queue" in choices, choices)
            if "notifications" in choices:
                sender = "worker" if "queue" in choices else "app"
                self.assertRegex(containers, rf"{sender} -->\|[^|]+\| notify")
            for chart in context, containers:
                nodes = re.findall(r'^\s*(\w+)\["', chart, re.MULTILINE)
                self.assertEqual(len(nodes), len(set(nodes)), choices)
                arcs = re.findall(r"^\s*(\w+) -->\|[^|\n]+\| (\w+)$", chart, re.MULTILINE)
                self.assertGreater(len(arcs), 0)
                self.assertEqual(len(arcs), chart.count("-->"))
                reached = {"actor"}
                while True:
                    adjacent = {b for a, b in arcs if a in reached} | {
                        a for a, b in arcs if b in reached
                    }
                    if adjacent <= reached:
                        break
                    reached.update(adjacent)
                self.assertEqual(reached, set(nodes), choices)

    def test_only_punctuation_cannot_become_an_empty_label(self):
        with self.assertRaises(ValueError):
            report([], "[]{}%%")

    def test_titles_cannot_create_diagram_or_markdown_directives(self):
        text = report(
            ["web"],
            'Pat"]\nevil --> bad\n%%{init: true}%%',
            "Review\n```\n<script>alert(1)</script>\n[link](javascript:x)",
        )
        self.assertEqual(text.count("```"), 4)
        for token in ("%%", "<script", "](javascript", "evil -->", 'Pat"]\n'):
            self.assertNotIn(token, text)
        self.assertIn("Pat", text)
        self.assertIn("Review", text)
