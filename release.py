"""Shared prompt, strict output validation and exact-match scoring."""

import importlib
import json
import re

BASE = "Qwen/Qwen3-4B-Instruct-2507"
REVISION = "cdbee75f17c01a7cc42f958dc650907174af0554"
NAMES = {"sales": "Yabloko-Sales-4B", "fde": "Yabloko-FDE-4B"}


def dataset(task):
    if task not in NAMES:
        raise ValueError("Unsupported task")
    return importlib.import_module(task)


def prompt(task, text):
    # Qwen3-4B-Instruct-2507 chat template for an ordinary system/user pair.
    if not text.strip() or "<|" in text:
        raise ValueError("Empty input or reserved chat control token")
    return (
        f"<|im_start|>system\n{dataset(task).SYSTEM}<|im_end|>\n"
        f"<|im_start|>user\n{text}<|im_end|>\n<|im_start|>assistant\n"
    )


def training_pair(task, text, label):
    target = json.dumps(label, ensure_ascii=False, separators=(",", ":"))
    check(task, text, target)
    return prompt(task, text), target


def _unique(pairs):
    if len(dict(pairs)) != len(pairs):
        raise ValueError("Duplicate JSON key")
    return dict(pairs)


def _grounded(value, text):
    return isinstance(value, str) and bool(value.strip()) and value in text


def check(task, text, raw):
    """Check literal evidence and vocabulary. Semantic accuracy requires review."""
    record = json.loads(raw, object_pairs_hook=_unique)
    if not isinstance(record, dict):
        raise ValueError("Expected a single JSON object")
    if task == "fde" and record.keys() == {"actor", "system", "features"}:
        if not all(_grounded(record[k], text) for k in ("actor", "system")):
            raise ValueError("Unverifiable actor or system name")
        selected = record["features"]
        if isinstance(selected, list) and all(x in dataset(task).FEATURES for x in selected):
            if len(selected) == len(set(selected)):
                return record
    if task == "sales" and record.keys() == {"action", "deadline", "timestamp"}:
        if all(value is None for value in record.values()):
            return record
        deadline, stamp = record["deadline"], record["timestamp"]
        if record["action"] in ("send_quote", "call_back", "send_info", "book_visit"):
            if isinstance(stamp, str) and re.fullmatch(r"\d\d:[0-5]\d:[0-5]\d", stamp):
                prefix = f"[{stamp}] Rep: "
                turns = [
                    line[len(prefix) :] for line in text.splitlines() if line.startswith(prefix)
                ]
                if len(turns) == 1 and (deadline is None or _grounded(deadline, turns[0])):
                    return record
    raise ValueError("Unknown field, invalid value or missing evidence")


def evaluate(task, rows, generations):
    counts = dict.fromkeys(rows[0][1], 0)
    result = dict(count=len(rows), valid=0, exact=0, fields=counts)
    if task == "sales":
        result.update(false_positives=0, misses=0)
    for (text, gold), raw in zip(rows, generations, strict=True):
        try:
            prediction = check(task, text, raw)
        except ValueError:
            prediction = {}
        result["valid"] += bool(prediction)
        result["exact"] += prediction == gold
        for name, value in gold.items():
            counts[name] += name in prediction and prediction[name] == value
        if task == "sales":
            result["false_positives"] += bool(prediction.get("action")) and not gold["action"]
            result["misses"] += bool(gold["action"]) and not prediction.get("action")
    return result
