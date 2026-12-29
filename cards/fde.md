---
license: apache-2.0
language:
- en
base_model: Qwen/Qwen3-4B-Instruct-2507
base_model_relation: adapter
library_name: peft
pipeline_tag: text-generation
tags:
- lora
- qwen3
- software-architecture
- mermaid
- structured-output
---

# Yabloko-FDE-4B

Turn an English business brief into a first architecture draft. This experimental **LoRA adapter** from [Yabloko Labs](https://yablokolabs.com/) extracts the main user group, product name and requested capabilities. The included Python renderer turns the validated plan into editable Mermaid system context and container diagrams, design assumptions and questions for review.

## Example

> Garage owners need Workshop Flow to approve repair quotes. Staff submit quotes in a browser portal. Keep a searchable history of each quote and store attached photos. A supervisor must approve the estimate before we send an email to the customer. We do not need a mobile app.

![Styled rendering of Workshop Flow showing the owner, reviewer, web application, storage and email provider](examples/workshop-flow.png)

[Read the generated Markdown and edit both diagrams](examples/fde.md). The renderer follows the [C4 container](https://c4model.com/diagrams/container) and [notation](https://c4model.com/diagrams/notation) guidance. It uses fixed patterns for protocols, storage and connections. Confirm them with an engineer. The model does not check live standards or certify a design.

## Run locally

Use Python 3.12 and a BF16-capable CUDA GPU. Review the source before running it. The base weights are downloaded separately on first use.

```sh
python -m venv .venv
. .venv/bin/activate
python -m pip install huggingface-hub==2.8.0
hf download yablokolabs/Yabloko-FDE-4B --local-dir yabloko-fde
cd yabloko-fde
python -m pip install -r requirements.txt
python infer.py fde < examples/fde.txt > architecture.md
python infer.py fde --json < examples/fde.txt
```

Replace the input file with your brief. Include the exact system name and primary user group. The plan supports web, mobile, public API, database, files, background jobs, external integration, approval and notifications. The reference CLI checks names against the input and rejects unknown or repeated features. It limits the prompt to 4,096 tokens and generation to 128 tokens.

## Evaluation

We trained on 216 synthetic examples and tested on 20 separately written briefs with unseen product names. Both runs used the same task instruction, greedy decoding and no in-context examples. Exact match requires every field, including feature order. A failed validation counts as an error for all fields.

| Check | Unmodified Qwen | With adapter |
| --- | ---: | ---: |
| Passed validation | 9/20 | 20/20 |
| Exact JSON object | 0/20 | 12/20 |
| Actor | 9/20 | 20/20 |
| System name | 8/20 | 20/20 |
| Ordered features | 0/20 | 12/20 |

One further result had the correct feature set in a different order. Common errors included missing storage or partner integrations. This small test measures extraction under one prompt. It does not establish that a proposed architecture is correct, scalable, secure or suitable for production. The reference renderer assumes one main service. Review data flows, capacity, trust boundaries, failure modes and deployment separately. Use synthetic or approved inputs.

Run `python verify.py fde` to rescore the included predictions without a GPU. Inspect [base outputs](base.json), [adapter outputs](adapter.json) and [training results](results.json).

## Training and licence

We trained 4,866,048 adapter parameters against [Qwen3-4B-Instruct-2507](https://huggingface.co/Qwen/Qwen3-4B-Instruct-2507/tree/cdbee75f17c01a7cc42f958dc650907174af0554) on one NVIDIA L40S. We used BF16 base weights and rank-8 LoRA on the query, value and output projections. The training run used three epochs, batch size 8, peak learning rate 0.00015 and seed 410. Only answer tokens and the end token contributed to the loss. Run `python train.py fde` to reproduce the procedure. The [data generator](fde.py) contains the task instruction, fictional training cases and evaluation labels. No customer records were used.

The adapter, examples and reference code use [Apache 2.0](LICENSE). See [NOTICE](NOTICE) for attribution. Load this adapter with the pinned base model. The repository contains the adapter weights only.
