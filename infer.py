"""Generate a reviewed-format draft from standard input."""

import argparse
import json
import sys
from pathlib import Path

from release import BASE, NAMES, REVISION, check, prompt


def present(task, text, raw, json_only=False):
    record = check(task, text, raw)
    if task == "fde" and not json_only:
        from diagrams import render

        return render(record)
    return json.dumps(record, ensure_ascii=False, indent=2)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("task", choices=NAMES)
    parser.add_argument("--adapter", type=Path, default=Path("."))
    parser.add_argument("--json", action="store_true", help="Return the plan instead of diagrams")
    args = parser.parse_args()
    text = sys.stdin.read().strip()
    try:
        prompt(args.task, text)
    except ValueError as error:
        parser.error(str(error))

    import torch
    from peft import PeftModel
    from transformers import AutoModelForCausalLM, AutoTokenizer

    from train import generate

    if not torch.cuda.is_available() or not torch.cuda.is_bf16_supported():
        parser.error("Use a CUDA GPU with bfloat16 support")
    tokenizer = AutoTokenizer.from_pretrained(BASE, revision=REVISION, padding_side="left")
    base = AutoModelForCausalLM.from_pretrained(
        BASE,
        revision=REVISION,
        device_map={"": 0},
        dtype=torch.bfloat16,
        attn_implementation="sdpa",
        use_kernels=False,
    )
    model = PeftModel.from_pretrained(base, str(args.adapter))
    try:
        raw = generate(model, tokenizer, args.task, [text])[0]
        print(present(args.task, text, raw, args.json))
    except ValueError as error:
        parser.error(f"No validated answer. Review the input or output manually. {error}")


if __name__ == "__main__":
    main()
