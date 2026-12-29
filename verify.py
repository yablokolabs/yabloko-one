"""Audit published predictions without a GPU, network or ML packages."""

import argparse
import json
from pathlib import Path

from release import BASE, NAMES, REVISION, dataset, evaluate


def score(task, records):
    rows = dataset(task).evaluation()
    for (text, expected), record in zip(rows, records, strict=True):
        if (text, expected) != (record["input"], record["expected"]):
            raise ValueError("Input or label mismatch")
    return evaluate(task, rows, [r["generated"] for r in records])


def audit(task, path):
    results = json.loads((path / "results.json").read_text())
    if (results["base_model"], results["revision"]) != (BASE, REVISION):
        raise ValueError("Base model or revision mismatch")
    for filename, name in (("base.json", "baseline"), ("adapter.json", "adapter")):
        report = score(task, json.loads((path / filename).read_text()))
        if report != results[name]:
            raise ValueError(f"Results differ for {name}")
        print(name, json.dumps(report))


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("task", choices=NAMES)
    parser.add_argument("directory", type=Path, nargs="?", default=Path("."))
    args = parser.parse_args()
    audit(args.task, args.directory)
