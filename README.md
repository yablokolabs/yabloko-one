# Yabloko Labs · 4B task adapters

Two independent English LoRA adapters use [Qwen3-4B-Instruct-2507](https://huggingface.co/Qwen/Qwen3-4B-Instruct-2507). Each release contains weights, source, synthetic data, examples and raw evaluation outputs.

| Release | Input | Output | Qwen exact | Adapter exact |
| --- | --- | --- | ---: | ---: |
| [Yabloko-FDE-4B](https://huggingface.co/yablokolabs/Yabloko-FDE-4B) | A product name, user group and business requirements | A scope plan and two editable Mermaid diagrams | 0/20 | 12/20 |
| [Yabloko-Sales-4B](https://huggingface.co/yablokolabs/Yabloko-Sales-4B) | A timestamped call transcript | One sales commitment or an all-null result | 8/24 | 19/24 |

These are small synthetic tests of exact JSON output under a single zero-shot prompt per task. Both models use that same prompt. Invalid outputs count as errors. These scores do not measure customer outcomes or deployment readiness.

## FDE playground

[Open the live diagram editor](https://fde.yablokolabs.com/) or [run it locally](playground/README.md). Try the [healthcare example](https://fde.yablokolabs.com/?example=healthcare) and switch from staff assistance to document processing. The browser suggests workflows from the task in the brief. The model weights are unchanged.

Use fictional data. Briefs of 2–9 characters stay in the browser. Generation sends longer briefs to a [public Space](https://huggingface.co/spaces/yablokolabs/Yabloko-FDE) and labels local drafts if inference fails. Review the assumptions before implementation.

## Try the examples

Use Python 3.12 and a CUDA GPU that supports BF16. The training environment used a single L40S and a CUDA 12.8 build of PyTorch. Review the downloaded source before running it. Each adapter is about 19 MB. The shared base download is about 8 GB.

```sh
python -m venv .venv
. .venv/bin/activate
python -m pip install -r requirements.txt
hf download yablokolabs/Yabloko-FDE-4B --local-dir artifacts/fde
hf download yablokolabs/Yabloko-Sales-4B --local-dir artifacts/sales
python infer.py fde --adapter artifacts/fde < examples/fde.txt > architecture.md
python infer.py sales --adapter artifacts/sales < examples/sales.txt
```

View [the diagram example](examples/fde.md) in a Markdown viewer that supports Mermaid. Use `--json` to return the FDE plan. The Sales [example](examples/sales.json) uses a literal deadline and timestamp. A validation error exits with a nonzero status. Review every result before acting on it.

## Verify or train

The first three commands use only Python's standard library and previously downloaded files. The integration tests use the ML packages and the Qwen tokenizer. Training requires a GPU and a fresh output directory for each task.

```sh
python -m unittest discover -s tests
python verify.py fde artifacts/fde
python verify.py sales artifacts/sales
python -m unittest integration
python train.py sales fde --output artifacts/reproduction
```

The synthetic training sets contain 200 Sales transcripts and 216 FDE briefs. The two tasks use separate adapters, independently authored evaluation sets and a pinned base checkpoint. The training run used three epochs of BF16 LoRA at rank 8. See [architecture notes](docs.md) for how the data and validation fit together.

FDE selects from nine capabilities and can omit required data stores or integrations. A deterministic renderer maps validated values into C4-style context and container views. Review these drafts against your requirements. Sales handles at most one explicit representative commitment. Calls with several actions, third-party promises and later cancellations need human review. Checking fulfilment requires separate activity records.

The reference code, synthetic examples and adapters use the Apache 2.0 licence. See [LICENSE](LICENSE) and [NOTICE](NOTICE).
