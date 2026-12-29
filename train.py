"""Fine-tune separate LoRA adapters and compare them with the same frozen base."""

import argparse
import gc
import json
import math
import random
import time
from pathlib import Path

import torch
from transformers import AutoModelForCausalLM, AutoTokenizer

from release import BASE, NAMES, REVISION, dataset, evaluate, prompt, training_pair

SEED = 410
LR = 0.00015


def encode(tokenizer, task, text, label):
    prefix, target = training_pair(task, text, label)
    source = tokenizer.encode(prefix, add_special_tokens=False)
    completion = tokenizer.encode(target, add_special_tokens=False) + [tokenizer.eos_token_id]
    return source + completion, [-100] * len(source) + completion


def fit(model, tokenizer, task, rows, directory, epochs=3, batch_size=8):
    from peft import LoraConfig, get_peft_model

    torch.manual_seed(SEED)
    rng = random.Random(SEED)
    config = LoraConfig(
        task_type="CAUSAL_LM",
        r=8,
        lora_alpha=16,
        lora_dropout=0.05,
        target_modules=["q_proj", "v_proj", "o_proj"],
        revision=REVISION,
    )
    model = get_peft_model(model, config)
    model.train()
    params = [p for p in model.parameters() if p.requires_grad]
    optimizer = torch.optim.AdamW(params, lr=LR)
    samples = [encode(tokenizer, task, x, y) for x, y in rows]
    steps = math.ceil(len(samples) / batch_size) * epochs
    losses = []
    for epoch in range(epochs):
        rng.shuffle(samples)
        for start in range(0, len(samples), batch_size):
            chunk = samples[start : start + batch_size]
            width = max(len(x) for x, _ in chunk)
            ids = torch.tensor(
                [x + [tokenizer.pad_token_id] * (width - len(x)) for x, _ in chunk],
                device=model.device,
            )
            labels = torch.tensor(
                [y + [-100] * (width - len(y)) for _, y in chunk], device=model.device
            )
            optimizer.zero_grad(set_to_none=True)
            loss = model(
                input_ids=ids,
                attention_mask=ids.ne(tokenizer.pad_token_id).long(),
                labels=labels,
                use_cache=False,
            ).loss
            if not torch.isfinite(loss):
                raise RuntimeError("Non-finite loss")
            loss.backward()
            torch.nn.utils.clip_grad_norm_(params, 1.0, error_if_nonfinite=True)
            step = len(losses) + 1
            optimizer.param_groups[0]["lr"] = LR * min(1, step / 4) * (1 - 0.8 * (step - 1) / steps)
            optimizer.step()
            losses.append(float(loss.detach()))
            if step == 1 or step % 10 == 0 or step == steps:
                print(task, epoch + 1, step, steps, round(losses[-1], 5), flush=True)
    model.save_pretrained(directory, safe_serialization=True, save_embedding_layers=False)
    return model, losses


@torch.inference_mode()
def generate(model, tokenizer, task, texts):
    model.eval()
    batch = tokenizer(
        [prompt(task, x) for x in texts],
        padding=True,
        add_special_tokens=False,
        return_tensors="pt",
    ).to(model.device)
    if batch.input_ids.shape[1] > 4096:
        raise ValueError("Limit input to 4096 tokens including the system prompt")
    output = model.generate(
        **batch,
        max_new_tokens=128,
        do_sample=False,
        top_p=1.0,
        top_k=50,
        temperature=1.0,
        pad_token_id=tokenizer.pad_token_id,
    )
    return tokenizer.batch_decode(output[:, batch.input_ids.shape[1] :], skip_special_tokens=True)


def run_eval(model, tokenizer, task, split, directory):
    rows = dataset(task).evaluation()
    predictions = []
    for start in range(0, len(rows), 8):
        predictions.extend(
            generate(model, tokenizer, task, [x for x, _ in rows[start : start + 8]])
        )
    metrics = evaluate(task, rows, predictions)
    print(task, split, metrics, flush=True)
    (directory / f"{split}.json").write_text(
        json.dumps(
            [
                dict(input=x, expected=y, generated=z)
                for (x, y), z in zip(rows, predictions, strict=True)
            ],
            ensure_ascii=False,
            indent=2,
        )
        + "\n"
    )
    return metrics


def run(tasks, root):
    import peft
    import transformers

    if not torch.cuda.is_available() or not torch.cuda.is_bf16_supported():
        raise RuntimeError("Training requires a CUDA GPU with bfloat16 support")
    tokenizer = AutoTokenizer.from_pretrained(BASE, revision=REVISION, padding_side="left")
    model = AutoModelForCausalLM.from_pretrained(
        BASE,
        revision=REVISION,
        dtype=torch.bfloat16,
        device_map={"": 0},
        attn_implementation="sdpa",
        use_kernels=False,
    )
    for task in tasks:
        start = time.monotonic()
        directory = root / NAMES[task]
        directory.mkdir(parents=True, exist_ok=False)
        rows = dataset(task).train()
        results = dict(
            base_model=BASE,
            revision=REVISION,
            train_rows=len(rows),
            seed=SEED,
            epochs=3,
            batch_size=8,
            lr=LR,
            gpu=torch.cuda.get_device_name(),
            torch=torch.__version__,
            transformers=transformers.__version__,
            peft=peft.__version__,
        )
        results["baseline"] = run_eval(model, tokenizer, task, "base", directory)
        adapter, losses = fit(model, tokenizer, task, rows, directory)
        results["losses"] = losses
        model = adapter.unload()
        del adapter
        gc.collect()
        torch.cuda.empty_cache()
        # Measure the exported adapter, including a full round trip through disk.
        adapter = peft.PeftModel.from_pretrained(model, str(directory))
        results["adapter"] = run_eval(adapter, tokenizer, task, "adapter", directory)
        model = adapter.unload()
        del adapter
        results["elapsed_seconds"] = round(time.monotonic() - start, 1)
        (directory / "results.json").write_text(json.dumps(results, indent=2) + "\n")
        print("Finished", task, results["elapsed_seconds"], flush=True)


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("tasks", nargs="+", choices=NAMES)
    parser.add_argument("--output", type=Path, default=Path("artifacts"))
    args = parser.parse_args()
    run(args.tasks, args.output)
